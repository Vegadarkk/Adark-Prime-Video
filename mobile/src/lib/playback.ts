import { Platform } from 'react-native';

import type { JellyfinClient } from './jellyfin';
import type { MediaSource, MediaStream } from './types';

// Ce que le lecteur de l'appareil sait lire tel quel. Le reste est converti
// à la volée par le serveur en HLS (transcodage), sans rien demander à l'utilisateur.

function deviceProfile(maxBitrate: number) {
  const isIOS = Platform.OS === 'ios';
  const isWeb = Platform.OS === 'web';

  const videoCodecs = isWeb ? 'h264,vp9,av1' : isIOS ? 'h264,hevc' : 'h264,hevc,vp9,av1';
  const audioCodecs = isWeb ? 'aac,mp3,opus,flac' : isIOS ? 'aac,mp3,ac3,eac3,alac,flac' : 'aac,mp3,opus,flac,vorbis,ac3,eac3';
  const containers = isWeb ? 'mp4,m4v,webm' : isIOS ? 'mp4,m4v,mov' : 'mp4,m4v,mkv,webm,mov';

  return {
    Name: 'Adark Prime Video',
    MaxStreamingBitrate: maxBitrate,
    MaxStaticBitrate: maxBitrate,
    MusicStreamingTranscodingBitrate: 384000,
    DirectPlayProfiles: [{ Type: 'Video', Container: containers, VideoCodec: videoCodecs, AudioCodec: audioCodecs }],
    TranscodingProfiles: [
      {
        Type: 'Video',
        Container: isWeb ? 'ts' : 'mp4',
        Protocol: 'hls',
        VideoCodec: isWeb ? 'h264' : 'hevc,h264',
        AudioCodec: 'aac,mp3',
        Context: 'Streaming',
        MaxAudioChannels: '6',
        MinSegments: 2,
        BreakOnNonKeyFrames: true,
        CopyTimestamps: false,
      },
    ],
    ContainerProfiles: [],
    CodecProfiles: [
      {
        Type: 'Video',
        Codec: 'h264',
        Conditions: [
          { Condition: 'LessThanEqual', Property: 'VideoLevel', Value: '52', IsRequired: false },
          { Condition: 'NotEquals', Property: 'IsAnamorphic', Value: 'true', IsRequired: false },
          { Condition: 'EqualsAny', Property: 'VideoProfile', Value: 'high|main|baseline|constrained baseline', IsRequired: false },
        ],
      },
    ],
    // Sous-titres texte : affichés par l'appli elle-même (sans transcodage).
    // Sous-titres image (PGS, VobSub) : incrustés par le serveur.
    SubtitleProfiles: [
      { Format: 'srt', Method: 'External' },
      { Format: 'subrip', Method: 'External' },
      { Format: 'ass', Method: 'External' },
      { Format: 'ssa', Method: 'External' },
      { Format: 'vtt', Method: 'External' },
      { Format: 'webvtt', Method: 'External' },
      { Format: 'mov_text', Method: 'External' },
      { Format: 'pgssub', Method: 'Encode' },
      { Format: 'dvdsub', Method: 'Encode' },
      { Format: 'dvbsub', Method: 'Encode' },
    ],
    ResponseProfiles: [],
  };
}

export interface StreamPlan {
  url: string;
  isHls: boolean;
  playMethod: 'DirectPlay' | 'DirectStream' | 'Transcode';
  mediaSource: MediaSource;
  playSessionId: string;
  audioStreams: MediaStream[];
  subtitleStreams: MediaStream[];
  audioIndex?: number;
  subtitleIndex?: number;
  /** Sous-titres incrustés dans l'image par le serveur (pas d'affichage côté appli). */
  burnedSubtitle: boolean;
}

export async function resolveStream(
  c: JellyfinClient,
  itemId: string,
  opts: { maxBitrate: number; startTicks?: number; audioIndex?: number; subtitleIndex?: number; mediaSourceId?: string },
): Promise<StreamPlan> {
  // MediaSourceId est indispensable : sans lui Jellyfin ignore les index de pistes audio et sous-titres.
  const ask = (enableDirectPlay: boolean, mediaSourceId = opts.mediaSourceId ?? itemId) => c.playbackInfo(itemId, {
    DeviceProfile: deviceProfile(opts.maxBitrate),
    MaxStreamingBitrate: opts.maxBitrate,
    StartTimeTicks: opts.startTicks ?? 0,
    AudioStreamIndex: opts.audioIndex,
    SubtitleStreamIndex: opts.subtitleIndex,
    MediaSourceId: mediaSourceId,
    EnableDirectPlay: enableDirectPlay,
    EnableDirectStream: true,
    EnableTranscoding: true,
    AllowVideoStreamCopy: true,
    AllowAudioStreamCopy: true,
    AutoOpenLiveStream: true,
  });
  let info = await ask(true);
  if (info.ErrorCode) {
    const reasons: Record<string, string> = {
      NotAllowed: "Ce contenu n'est pas autorisé pour ce profil.",
      NoCompatibleStream: 'Aucun format compatible avec cet appareil.',
      RateLimitExceeded: "Trop d'écrans en même temps sur ce compte.",
    };
    throw new Error(reasons[info.ErrorCode] ?? `Lecture impossible (${info.ErrorCode}).`);
  }
  let source = info.MediaSources[0];
  if (!source) throw new Error('Aucune source vidéo.');
  const firstDefaultAudio =
    source.MediaStreams?.find((s) => s.Type === 'Audio' && s.IsDefault)?.Index ??
    source.MediaStreams?.find((s) => s.Type === 'Audio')?.Index;
  if (opts.audioIndex !== undefined && opts.audioIndex !== firstDefaultAudio && !source.TranscodingUrl) {
    // Autre langue demandée : on passe par le serveur pour sélectionner la piste.
    info = await ask(false, source.Id);
    source = info.MediaSources[0] ?? source;
  }

  const streams = source.MediaStreams ?? [];
  const audioStreams = streams.filter((s) => s.Type === 'Audio');
  const subtitleStreams = streams.filter((s) => s.Type === 'Subtitle');
  const audioIndex = opts.audioIndex ?? source.DefaultAudioStreamIndex ?? audioStreams[0]?.Index;
  const subtitleIndex = opts.subtitleIndex ?? source.DefaultSubtitleStreamIndex ?? -1;
  const chosenSub = subtitleStreams.find((s) => s.Index === subtitleIndex);
  const defaultAudio = audioStreams.find((s) => s.IsDefault)?.Index ?? audioStreams[0]?.Index;

  const token = c.token ?? '';
  // Lecture directe possible seulement si la piste audio voulue est celle par défaut
  // (le lecteur natif ne sait pas toujours changer de piste dans un fichier).
  const directOk = source.SupportsDirectPlay && (audioIndex === undefined || audioIndex === defaultAudio);

  let url: string;
  let isHls = false;
  let playMethod: StreamPlan['playMethod'];
  if (directOk) {
    url =
      `${c.serverUrl}/Videos/${itemId}/stream?static=true&mediaSourceId=${encodeURIComponent(source.Id)}` +
      `&playSessionId=${info.PlaySessionId}&deviceId=${encodeURIComponent(c.opts.deviceId)}&ApiKey=${token}`;
    playMethod = 'DirectPlay';
  } else if (source.TranscodingUrl) {
    url = `${c.serverUrl}${source.TranscodingUrl}`;
    if (!/[?&]ApiKey=|[?&]api_key=/i.test(url)) url += `&ApiKey=${token}`;
    isHls = url.includes('.m3u8');
    playMethod = /(&|\?)(VideoCodec=copy|.*videocodec=copy)/i.test(url) ? 'DirectStream' : 'Transcode';
  } else {
    throw new Error('Aucun format compatible avec cet appareil.');
  }

  return {
    url,
    isHls,
    playMethod,
    mediaSource: source,
    playSessionId: info.PlaySessionId,
    audioStreams,
    subtitleStreams,
    audioIndex,
    subtitleIndex,
    burnedSubtitle: !!chosenSub && !chosenSub.IsTextSubtitleStream,
  };
}
