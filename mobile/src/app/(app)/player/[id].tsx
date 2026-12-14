import Ionicons from '@expo/vector-icons/Ionicons';
import { useEventListener } from 'expo';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as NavigationBar from 'expo-navigation-bar';
import { router, useLocalSearchParams } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView, type VideoSource } from 'expo-video';
import { useEffect, useEffectEvent, useRef, useState, type ComponentProps } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Glass } from '@/components/buttons';
import { PressableScale } from '@/components/pressable-scale';
import { Scrubber } from '@/components/player/scrubber';
import { cleanCue, cueAt, SubtitleView, type Cue } from '@/components/player/subtitles';
import { SmartImage } from '@/components/smart-image';
import { Sheet, SheetOption } from '@/components/ui';
import { episodeCode, secondsToTicks, streamLabel, ticksToSeconds } from '@/lib/format';
import { impact, tap } from '@/lib/haptics';
import { backdropImage, logoImage, thumbImage } from '@/lib/images';
import { resolveStream, type StreamPlan } from '@/lib/playback';
import { useItem, useRefreshAfterPlayback } from '@/lib/queries';
import { useClient } from '@/lib/session';
import { QUALITY_BITRATE, useSettings } from '@/lib/settings';
import type { BaseItem, MediaSegment } from '@/lib/types';
import { seekTo, setRate, togglePlayback } from '@/lib/video-control';
import { brandGradient, colors, fonts, radius } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const HIDE_AFTER_MS = 4000;
const SPEEDS = [0.75, 1, 1.25, 1.5];

export default function PlayerScreen() {
  const { id, start } = useLocalSearchParams<{ id: string; start?: string }>();
  const c = useClient();
  const insets = useSafeAreaInsets();
  const { settings } = useSettings();
  const refreshAfter = useRefreshAfterPlayback();
  const { data: item } = useItem(id);

  const [plan, setPlan] = useState<StreamPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [position, setPosition] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [controls, setControls] = useState(true);
  const [sheet, setSheet] = useState<'tracks' | null>(null);
  const [segments, setSegments] = useState<MediaSegment[]>([]);
  const [next, setNext] = useState<BaseItem | null>(null);
  const [subs, setSubs] = useState<{ key: string; cues: Cue[] } | null>(null);
  const [speed, setSpeed] = useState(1);
  const [nextDismissed, setNextDismissed] = useState(false);
  const [ripple, setRipple] = useState<{ side: 'l' | 'r'; key: number; total: number } | null>(null);

  const videoRef = useRef<VideoView>(null);
  const surfaceW = useRef(800);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const singleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTap = useRef<{ t: number; side: 'l' | 'r' } | null>(null);
  const seeking = useRef(false);
  const started = useRef(false);
  const stopped = useRef(false);
  const autoSkipped = useRef<Set<string>>(new Set());
  const planRef = useRef<StreamPlan | null>(null);
  const posRef = useRef(0);

  const player = useVideoPlayer(null, (p) => {
    p.timeUpdateEventInterval = 0.25;
    p.staysActiveInBackground = false;
    p.showNowPlayingNotification = true;
  });

  const duration = (player.duration > 0 ? player.duration : 0) || ticksToSeconds(item?.RunTimeTicks);

  // ---------- Orientation et barres système ----------
  useEffect(() => {
    if (Platform.OS === 'web') return;
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    if (Platform.OS === 'android') NavigationBar.setVisibilityAsync('hidden').catch(() => {});
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
      if (Platform.OS === 'android') NavigationBar.setVisibilityAsync('visible').catch(() => {});
    };
  }, []);

  // ---------- Suivi de lecture côté serveur ----------
  const report = (p: StreamPlan, extra: Record<string, unknown> = {}) => ({
    ItemId: id,
    MediaSourceId: p.mediaSource.Id,
    PlaySessionId: p.playSessionId,
    PositionTicks: secondsToTicks(posRef.current),
    PlayMethod: p.playMethod,
    AudioStreamIndex: p.audioIndex,
    SubtitleStreamIndex: p.subtitleIndex,
    CanSeek: true,
    IsPaused: !player.playing,
    PlaybackRate: player.playbackRate,
    ...extra,
  });

  const stopReport = () => {
    const p = planRef.current;
    if (!p || stopped.current) return;
    stopped.current = true;
    c.reportStopped(report(p)).catch(() => {});
    if (p.playMethod !== 'DirectPlay') c.stopEncoding(p.playSessionId).catch(() => {});
  };

  // ---------- Chargement du flux ----------
  const load = async (opts: { startAt: number; audioIndex?: number; subtitleIndex?: number }) => {
    if (!item) return;
    try {
      const previous = planRef.current;
      const p = await resolveStream(c, id, {
        maxBitrate: QUALITY_BITRATE[settings.quality],
        startTicks: secondsToTicks(opts.startAt),
        audioIndex: opts.audioIndex,
        subtitleIndex: opts.subtitleIndex,
      });
      if (previous && previous.playSessionId !== p.playSessionId && previous.playMethod !== 'DirectPlay') {
        c.stopEncoding(previous.playSessionId).catch(() => {});
      }
      const source: VideoSource = {
        uri: p.url,
        contentType: p.isHls ? 'hls' : 'progressive',
        metadata: {
          title: item.Type === 'Episode' ? `${episodeCode(item)} · ${item.Name}` : item.Name,
          artist: item.Type === 'Episode' ? item.SeriesName : 'Adark Prime Video',
          artwork: backdropImage(c, item, 600)?.uri,
        },
      };
      await player.replaceAsync(source);
      seekTo(player, opts.startAt);
      setRate(player, speed);
      player.play();
      planRef.current = p;
      posRef.current = opts.startAt;
      setPlan(p);
      setError(null);
      if (!started.current) {
        started.current = true;
        c.reportStart(report(p)).catch(() => {});
      }
    } catch (e) {
      setError((e as Error).message);
      setLoading(false);
    }
  };

  const startPlayback = useEffectEvent(() => {
    if (!item) return;
    const resumeAt = start !== undefined ? Number(start) : ticksToSeconds(item.UserData?.PlaybackPositionTicks);
    // On recule de 3 s à la reprise pour retrouver le fil.
    load({ startAt: resumeAt > 10 ? resumeAt - 3 : 0 });
  });
  const itemId = item?.Id;
  useEffect(() => {
    if (!itemId) return;
    const t = setTimeout(startPlayback, 0);
    return () => clearTimeout(t);
  }, [itemId]);

  // Génériques détectés par le serveur (plugin Intro Skipper / segments Jellyfin).
  useEffect(() => {
    c.mediaSegments(id)
      .then((r) => setSegments(r.Items ?? []))
      .catch(() => setSegments([]));
  }, [c, id]);

  // Épisode suivant
  const seriesId = item?.Type === 'Episode' ? item.SeriesId : undefined;
  useEffect(() => {
    if (!seriesId) return;
    c.adjacentEpisodes(seriesId, id)
      .then((r) => {
        const i = r.Items.findIndex((e) => e.Id === id);
        setNext(i >= 0 ? (r.Items[i + 1] ?? null) : null);
      })
      .catch(() => setNext(null));
  }, [c, id, seriesId]);

  // Sous-titres texte : chargés une fois et dessinés par l'appli.
  const subKey = plan && plan.subtitleIndex !== undefined && plan.subtitleIndex >= 0 && !plan.burnedSubtitle ? `${plan.mediaSource.Id}:${plan.subtitleIndex}` : null;
  useEffect(() => {
    if (!subKey) return;
    const [msId, idx] = subKey.split(':');
    c.subtitleEvents(id, msId, Number(idx))
      .then((r) =>
        setSubs({
          key: subKey,
          cues: (r.TrackEvents ?? [])
            .map((e) => ({ start: ticksToSeconds(e.StartPositionTicks), end: ticksToSeconds(e.EndPositionTicks), text: cleanCue(e.Text) }))
            .filter((e) => e.text)
            .sort((a, b) => a.start - b.start),
        }),
      )
      .catch(() => setSubs(null));
  }, [c, id, subKey]);

  // ---------- Génériques et épisode suivant ----------
  const activeSegment = segments.find((s) => {
    const a = ticksToSeconds(s.StartTicks);
    const b = ticksToSeconds(s.EndTicks);
    return position >= a && position < b - 1 && s.Type !== 'Outro';
  });
  const outro = segments.find((s) => s.Type === 'Outro');
  const creditsStart = outro ? ticksToSeconds(outro.StartTicks) : duration > 0 ? duration - 25 : Infinity;
  const inCredits = duration > 60 && position >= creditsStart && position < duration;
  const showNext = !!next && inCredits && !nextDismissed;
  // Compte à rebours de 8 s de lecture (il se met en pause avec la vidéo).
  const nextAt = creditsStart + 8;
  const countdown = showNext && settings.autoplayNext ? Math.max(0, Math.ceil(nextAt - position)) : null;

  const exit = () => {
    stopReport();
    router.back();
  };

  const goNext = () => {
    if (!next) return;
    stopReport();
    impact();
    router.replace({ pathname: '/player/[id]', params: { id: next.Id, start: '0' } });
  };

  // ---------- Événements du lecteur ----------
  const onTime = useEffectEvent((t: number, buf: number) => {
    posRef.current = t;
    if (!seeking.current) setPosition(t);
    setBuffered(buf);
    // Saut automatique des génériques si l'option est activée.
    if (settings.autoSkipIntro) {
      const seg = segments.find((s) => s.Type !== 'Outro' && t >= ticksToSeconds(s.StartTicks) && t < ticksToSeconds(s.EndTicks) - 1);
      if (seg && !autoSkipped.current.has(seg.Id)) {
        autoSkipped.current.add(seg.Id);
        seekTo(player, ticksToSeconds(seg.EndTicks));
      }
    }
    if (countdown !== null && t >= nextAt) goNext();
  });
  const onEnd = useEffectEvent(() => {
    if (next && settings.autoplayNext) goNext();
    else exit();
  });

  useEffect(() => {
    const a = player.addListener('timeUpdate', ({ currentTime, bufferedPosition }) => onTime(currentTime, bufferedPosition));
    const b = player.addListener('playToEnd', () => onEnd());
    return () => {
      a.remove();
      b.remove();
    };
  }, [player]);
  useEventListener(player, 'playingChange', ({ isPlaying }) => setPlaying(isPlaying));
  useEventListener(player, 'statusChange', ({ status, error: err }) => {
    if (status === 'readyToPlay') setLoading(false);
    if (status === 'loading') setLoading(true);
    if (status === 'error') {
      setLoading(false);
      setError(err?.message ? `Lecture interrompue : ${err.message}` : 'Lecture interrompue.');
    }
  });

  // Progression envoyée au serveur toutes les 10 s et à chaque pause (reprise sur tous les appareils).
  const sendProgress = useEffectEvent(() => {
    const p = planRef.current;
    if (p && !stopped.current) c.reportProgress(report(p)).catch(() => {});
  });
  useEffect(() => {
    const t = setInterval(sendProgress, 10_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    sendProgress();
  }, [playing]);

  const onLeave = useEffectEvent(() => {
    stopReport();
    setTimeout(refreshAfter, 600);
  });
  useEffect(() => () => onLeave(), []);

  // ---------- Commandes ----------
  const scheduleHide = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControls(false), HIDE_AFTER_MS);
  };
  const autoHide = useEffectEvent(scheduleHide);
  useEffect(() => {
    if (controls && playing) autoHide();
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [controls, playing]);

  const togglePlay = () => {
    tap();
    togglePlayback(player);
    scheduleHide();
  };

  const seekBy = (s: number) => {
    const t = Math.max(0, Math.min(duration - 1, player.currentTime + s));
    seekTo(player, t);
    setPosition(t);
  };

  // Double toucher à gauche / droite : -10 s / +10 s
  const onSurfacePress = (x: number, w: number) => {
    const side = x < w / 2 ? 'l' : 'r';
    const now = Date.now();
    if (lastTap.current && now - lastTap.current.t < 300 && lastTap.current.side === side) {
      if (singleTimer.current) clearTimeout(singleTimer.current);
      seekBy(side === 'l' ? -10 : 10);
      tap();
      setRipple((r) => ({ side, key: now, total: r && r.side === side && now - r.key < 900 ? r.total + 10 : 10 }));
      lastTap.current = { t: now, side };
      return;
    }
    lastTap.current = { t: now, side };
    if (singleTimer.current) clearTimeout(singleTimer.current);
    singleTimer.current = setTimeout(() => setControls((v) => !v), 260);
  };

  // ---------- Pistes ----------
  const changeTracks = (audioIndex?: number, subtitleIndex?: number) => {
    setSheet(null);
    if (!plan) return;
    const a = audioIndex ?? plan.audioIndex;
    const s = subtitleIndex ?? plan.subtitleIndex;
    const sub = plan.subtitleStreams.find((x) => x.Index === s);
    const needsReload = a !== plan.audioIndex || (sub && !sub.IsTextSubtitleStream) || plan.burnedSubtitle;
    if (!needsReload) {
      // Sous-titres texte : simple changement côté appli, sans recharger la vidéo.
      const updated = { ...plan, subtitleIndex: s };
      planRef.current = updated;
      setPlan(updated);
      c.reportProgress(report(updated)).catch(() => {});
      return;
    }
    setLoading(true);
    load({ startAt: player.currentTime, audioIndex: a, subtitleIndex: s });
  };

  const cues = subs && subs.key === subKey ? subs.cues : null;
  const cue = cues?.length ? cueAt(cues, position) : null;
  let trickplay: ComponentProps<typeof Scrubber>['trickplay'] = null;
  if (item?.Trickplay && plan) {
    const bySource = item.Trickplay[plan.mediaSource.Id] ?? Object.values(item.Trickplay)[0];
    const widths = bySource ? Object.keys(bySource).map(Number).sort((a, b) => a - b) : [];
    const width = widths.find((w) => w >= 240) ?? widths[widths.length - 1];
    if (bySource && width) trickplay = { client: c, itemId: id, mediaSourceId: plan.mediaSource.Id, width, info: bySource[String(width)] };
  }

  const title = item?.Type === 'Episode' ? item.SeriesName : item?.Name;
  const subtitle = item?.Type === 'Episode' ? `${episodeCode(item)} · ${item.Name}` : null;
  const logo = item ? logoImage(c, item, 400) : null;

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <VideoView
          ref={videoRef}
          player={player}
          style={styles.video}
          nativeControls={false}
          contentFit="contain"
          allowsPictureInPicture
          startsPictureInPictureAutomatically
        />
      </View>

      {/* Zone de toucher (afficher / masquer, double toucher pour avancer) */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={(e) => onSurfacePress(e.nativeEvent.locationX, surfaceW.current)}
        onLayout={(e) => (surfaceW.current = e.nativeEvent.layout.width)}
        android_disableSound
      />

      {ripple ? <SeekRipple key={ripple.key} side={ripple.side} total={ripple.total} onDone={() => setRipple(null)} /> : null}

      <SubtitleView text={cue?.text ?? null} size={settings.subtitleSize} raised={controls} />

      {/* Chargement : image du titre en fond, logo et indicateur */}
      {loading && !error && position < 0.5 ? (
        <Animated.View exiting={FadeOut.duration(500)} style={[StyleSheet.absoluteFill, styles.loading]} pointerEvents="none">
          {item ? <SmartImage source={backdropImage(c, item, 800)} style={[StyleSheet.absoluteFill, { opacity: 0.25 }]} /> : null}
          {logo ? <Image source={{ uri: logo.uri }} style={{ width: 280, height: 100 }} contentFit="contain" /> : null}
          <ActivityIndicator size="large" color={colors.rose} style={{ marginTop: 22 }} />
        </Animated.View>
      ) : loading && !error ? (
        <View style={styles.buffering} pointerEvents="none">
          <ActivityIndicator size="large" color="#fff" />
        </View>
      ) : null}

      {controls && !error ? (
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(260)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <LinearGradient colors={['rgba(0,0,0,0.75)', 'transparent']} style={styles.topShade} pointerEvents="none" />
          <LinearGradient colors={['transparent', 'rgba(0,0,0,0.85)']} style={styles.bottomShade} pointerEvents="none" />

          <View style={[styles.top, { paddingLeft: insets.left + 20, paddingRight: insets.right + 20, paddingTop: Math.max(insets.top, 14) }]}>
            <CtrlButton icon="chevron-down" label="Fermer" onPress={exit} />
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={styles.subtitle} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {Platform.OS !== 'web' ? <CtrlButton icon="albums-outline" label="Image dans l'image" onPress={() => videoRef.current?.startPictureInPicture().catch(() => {})} /> : <View style={{ width: 44 }} />}
          </View>

          <View style={styles.center} pointerEvents="box-none">
            <CtrlButton icon="play-back" label="Reculer de 10 secondes" size={56} badge="10" onPress={() => seekBy(-10)} />
            <PressableScale onPress={togglePlay} style={styles.playBtn} scaleTo={0.9} accessibilityLabel={playing ? 'Pause' : 'Lecture'}>
              <Ionicons name={playing ? 'pause' : 'play'} size={44} color="#fff" style={playing ? null : { marginLeft: 5 }} />
            </PressableScale>
            <CtrlButton icon="play-forward" label="Avancer de 10 secondes" size={56} badge="10" onPress={() => seekBy(10)} />
          </View>

          <View style={[styles.bottom, { paddingLeft: insets.left + 20, paddingRight: insets.right + 20, paddingBottom: Math.max(insets.bottom, 14) }]}>
            <Scrubber
              position={position}
              duration={duration}
              buffered={buffered}
              trickplay={trickplay}
              onSeekStart={() => {
                seeking.current = true;
                if (hideTimer.current) clearTimeout(hideTimer.current);
              }}
              onSeek={(t) => {
                seekTo(player, t);
                setPosition(t);
                seeking.current = false;
                scheduleHide();
              }}
            />
            <View style={styles.bottomRow}>
              <BarButton icon="chatbox-ellipses-outline" label="Langues et sous-titres" onPress={() => setSheet('tracks')} />
              <BarButton icon="speedometer-outline" label={`Vitesse (${speed}x)`} onPress={() => {
                const s = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
                setSpeed(s);
                setRate(player, s);
              }} />
              {next ? <BarButton icon="play-skip-forward-outline" label="Épisode suivant" onPress={goNext} /> : null}
            </View>
          </View>
        </Animated.View>
      ) : null}

      {/* Passer l'intro / le récap */}
      {activeSegment && !settings.autoSkipIntro ? (
        <Animated.View entering={FadeIn} exiting={FadeOut} style={[styles.skip, { right: insets.right + 24, bottom: controls ? 120 : 40 }]}>
          <PressableScale
            onPress={() => {
              impact();
              seekTo(player, ticksToSeconds(activeSegment.EndTicks));
            }}
            style={styles.skipBtn}
            scaleTo={0.95}>
            <Glass intensity={40} />
            <Text style={styles.skipText}>{activeSegment.Type === 'Recap' ? 'Passer le récap' : activeSegment.Type === 'Preview' ? "Passer l'aperçu" : "Passer l'intro"}</Text>
            <Ionicons name="play-skip-forward" size={16} color="#fff" />
          </PressableScale>
        </Animated.View>
      ) : null}

      {/* Épisode suivant pendant le générique */}
      {showNext && next ? (
        <Animated.View entering={ZoomIn.springify().damping(18)} exiting={FadeOut} style={[styles.nextCard, { right: insets.right + 24, bottom: controls ? 120 : 34 }]}>
          <Glass intensity={60} />
          <View style={styles.nextThumb}>
            <SmartImage source={thumbImage(c, next, 200)} style={StyleSheet.absoluteFill} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.nextLabel}>ÉPISODE SUIVANT</Text>
            <Text style={styles.nextTitle} numberOfLines={1}>
              {episodeCode(next)} · {next.Name}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <PressableScale onPress={goNext} style={styles.nextPlay} scaleTo={0.95}>
                <LinearGradient colors={brandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                <Ionicons name="play" size={14} color="#fff" />
                <Text style={styles.nextPlayText}>{countdown !== null ? `Lecture dans ${Math.max(0, countdown)} s` : 'Lecture'}</Text>
              </PressableScale>
              <PressableScale onPress={() => setNextDismissed(true)} style={styles.nextDismiss} scaleTo={0.95}>
                <Text style={styles.nextDismissText}>Générique</Text>
              </PressableScale>
            </View>
          </View>
        </Animated.View>
      ) : null}

      {error ? (
        <View style={[StyleSheet.absoluteFill, styles.errorBox]}>
          <Ionicons name="warning-outline" size={40} color={colors.pink} />
          <Text style={styles.errorText}>{error}</Text>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 18 }}>
            <Button label="Réessayer" icon="refresh" size="md" onPress={() => {
                setLoading(true);
                setError(null);
                load({ startAt: posRef.current });
              }} />
            <Button label="Retour" variant="glass" size="md" onPress={exit} />
          </View>
        </View>
      ) : null}

      <Sheet visible={sheet === 'tracks'} onClose={() => setSheet(null)} title="Langues et sous-titres">
        {plan && plan.audioStreams.length > 0 ? <Text style={styles.sheetSection}>AUDIO</Text> : null}
        {plan?.audioStreams.map((a) => (
          <SheetOption key={`a${a.Index}`} label={streamLabel(a)} detail={a.Codec?.toUpperCase()} selected={a.Index === plan.audioIndex} onPress={() => changeTracks(a.Index, undefined)} />
        ))}
        <Text style={styles.sheetSection}>SOUS-TITRES</Text>
        <SheetOption label="Désactivés" selected={!plan || plan.subtitleIndex === undefined || plan.subtitleIndex < 0} onPress={() => changeTracks(undefined, -1)} />
        {plan?.subtitleStreams.map((s) => (
          <SheetOption key={`s${s.Index}`} label={streamLabel(s)} detail={s.IsExternal ? 'Fichier externe' : undefined} selected={s.Index === plan.subtitleIndex} onPress={() => changeTracks(undefined, s.Index)} />
        ))}
      </Sheet>
    </View>
  );
}

function CtrlButton({ icon, label, onPress, size = 44, badge }: { icon: IconName; label: string; onPress: () => void; size?: number; badge?: string }) {
  return (
    <PressableScale onPress={onPress} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} scaleTo={0.85} accessibilityLabel={label}>
      <Ionicons name={icon} size={size * 0.56} color="#fff" />
      {badge ? <Text style={styles.ctrlBadge}>{badge}</Text> : null}
    </PressableScale>
  );
}

function BarButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} style={styles.barBtn} scaleTo={0.94}>
      <Ionicons name={icon} size={20} color="#fff" />
      <Text style={styles.barText}>{label}</Text>
    </PressableScale>
  );
}

function SeekRipple({ side, total, onDone }: { side: 'l' | 'r'; total: number; onDone: () => void }) {
  const o = useSharedValue(0);
  useEffect(() => {
    o.value = withSequence(withTiming(1, { duration: 120 }), withTiming(1, { duration: 450 }), withTiming(0, { duration: 250 }));
    const t = setTimeout(onDone, 850);
    return () => clearTimeout(t);
  }, [o, onDone]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View style={[styles.ripple, side === 'l' ? { left: 0, borderTopRightRadius: 400, borderBottomRightRadius: 400 } : { right: 0, borderTopLeftRadius: 400, borderBottomLeftRadius: 400 }, style]} pointerEvents="none">
      <Ionicons name={side === 'l' ? 'play-back' : 'play-forward'} size={30} color="#fff" />
      <Text style={styles.rippleText}>{side === 'l' ? '-' : '+'}{total} s</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  video: { width: '100%', height: '100%' },
  root: { flex: 1, backgroundColor: '#000' },
  loading: { backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  buffering: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 140 },
  bottomShade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 180 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: fonts.bold, fontSize: 16, color: '#fff' },
  subtitle: { fontFamily: fonts.medium, fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  center: { ...StyleSheet.absoluteFill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 56 },
  playBtn: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  ctrlBadge: { position: 'absolute', fontFamily: fonts.bold, fontSize: 9, color: '#fff', bottom: 4 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: 6 },
  bottomRow: { flexDirection: 'row', justifyContent: 'center', gap: 28 },
  barBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, paddingHorizontal: 6 },
  barText: { fontFamily: fonts.semibold, fontSize: 13.5, color: '#fff' },
  skip: { position: 'absolute' },
  skipBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, paddingHorizontal: 20, borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  skipText: { fontFamily: fonts.bold, fontSize: 15, color: '#fff' },
  nextCard: { position: 'absolute', width: 380, flexDirection: 'row', gap: 12, padding: 12, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  nextThumb: { width: 128, height: 72, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.surface },
  nextLabel: { fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 1, color: colors.pink },
  nextTitle: { fontFamily: fonts.semibold, fontSize: 14, color: '#fff' },
  nextPlay: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 12, borderRadius: 8, overflow: 'hidden' },
  nextPlayText: { fontFamily: fonts.bold, fontSize: 12.5, color: '#fff' },
  nextDismiss: { height: 32, paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  nextDismissText: { fontFamily: fonts.semibold, fontSize: 12.5, color: '#fff' },
  errorBox: { backgroundColor: 'rgba(0,0,0,0.85)', alignItems: 'center', justifyContent: 'center', padding: 30 },
  errorText: { fontFamily: fonts.semibold, fontSize: 16, color: '#fff', textAlign: 'center', marginTop: 12, maxWidth: 460 },
  sheetSection: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1, color: colors.textMute, paddingHorizontal: 10, marginTop: 10, marginBottom: 2 },
  ripple: { position: 'absolute', top: 0, bottom: 0, width: '38%', backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center', gap: 4 },
  rippleText: { fontFamily: fonts.bold, fontSize: 14, color: '#fff' },
});
