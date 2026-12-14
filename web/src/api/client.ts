// Client de l'API Jellyfin pour l'interface Adark Prime Video.
// Toutes les requêtes passent par /jf (même origine), relayé vers Jellyfin par le serveur Adark.
import type {
  AuthResult, BaseItem, ItemsResult, MediaSegment, ParentalRating, PlaybackInfo, SessionInfo, User,
  UserPolicy, VirtualFolder,
} from './types'

export const API_BASE = '/jf'
const CLIENT = 'Adark Prime Video'
const VERSION = '1.0.0'

export const TICKS_PER_SECOND = 10_000_000

export function deviceId(): string {
  let id = localStorage.getItem('adark.deviceId')
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem('adark.deviceId', id)
  }
  return id
}

function deviceName(): string {
  const ua = navigator.userAgent
  if (/Android/i.test(ua)) return 'Android'
  if (/iPhone|iPad/i.test(ua)) return 'iOS'
  if (/SmartTV|Tizen|Web0S/i.test(ua)) return 'TV'
  if (/Edg\//.test(ua)) return 'Edge'
  if (/Chrome\//.test(ua)) return 'Chrome'
  if (/Firefox\//.test(ua)) return 'Firefox'
  if (/Safari\//.test(ua)) return 'Safari'
  return 'Navigateur'
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

type Query = Record<string, string | number | boolean | undefined | null | string[]>

export class Api {
  token: string | null
  userId: string | null

  constructor(token: string | null = null, userId: string | null = null) {
    this.token = token
    this.userId = userId
  }

  authHeader(): string {
    const parts = [
      `Client="${CLIENT}"`,
      `Device="${deviceName()}"`,
      `DeviceId="${deviceId()}"`,
      `Version="${VERSION}"`,
    ]
    if (this.token) parts.push(`Token="${this.token}"`)
    return `MediaBrowser ${parts.join(', ')}`
  }

  url(path: string, query?: Query): string {
    const u = new URL(API_BASE + path, window.location.origin)
    for (const [k, v] of Object.entries(query ?? {})) {
      if (v === undefined || v === null || v === '') continue
      if (Array.isArray(v)) {
        if (v.length) u.searchParams.set(k, v.join(','))
      } else u.searchParams.set(k, String(v))
    }
    return u.pathname + u.search
  }

  async request<T>(method: string, path: string, opts: { query?: Query; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
    const headers: Record<string, string> = { Authorization: this.authHeader() }
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
    const res = await fetch(this.url(path, opts.query), {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: opts.signal,
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new ApiError(text || `Erreur ${res.status}`, res.status)
    }
    const text = await res.text()
    return (text ? JSON.parse(text) : null) as T
  }

  get<T>(path: string, query?: Query, signal?: AbortSignal) { return this.request<T>('GET', path, { query, signal }) }
  post<T>(path: string, body?: unknown, query?: Query) { return this.request<T>('POST', path, { body, query }) }
  del<T>(path: string, query?: Query) { return this.request<T>('DELETE', path, { query }) }

  // ---------- Authentification ----------
  async login(username: string, password: string): Promise<AuthResult> {
    return this.post<AuthResult>('/Users/AuthenticateByName', { Username: username, Pw: password })
  }
  publicInfo() { return this.get<{ ServerName: string; Version: string; Id: string }>('/System/Info/Public') }
  me() { return this.get<User>('/Users/Me') }
  logout() { return this.post('/Sessions/Logout') }
  quickConnectEnabled() { return this.get<boolean>('/QuickConnect/Enabled') }
  quickConnectInitiate() { return this.post<{ Secret: string; Code: string; Authenticated: boolean }>('/QuickConnect/Initiate') }
  quickConnectState(secret: string) { return this.get<{ Authenticated: boolean }>('/QuickConnect/Connect', { secret }) }
  quickConnectLogin(secret: string) { return this.post<AuthResult>('/Users/AuthenticateWithQuickConnect', { Secret: secret }) }
  quickConnectAuthorize(code: string) { return this.post<boolean>('/QuickConnect/Authorize', undefined, { code, userId: this.userId }) }

  // ---------- Catalogue ----------
  static FIELDS = ['Overview', 'Genres', 'PrimaryImageAspectRatio', 'ProductionYear', 'OfficialRating', 'CommunityRating', 'RunTimeTicks', 'ChildCount']

  views() { return this.get<ItemsResult>('/UserViews', { userId: this.userId }) }
  item(id: string) {
    return this.get<BaseItem>(`/Items/${id}`, {
      userId: this.userId,
      fields: [...Api.FIELDS, 'People', 'Studios', 'Taglines', 'MediaSources', 'Trickplay', 'RemoteTrailers'],
    })
  }
  items(query: Query, signal?: AbortSignal) {
    return this.get<ItemsResult>('/Items', {
      userId: this.userId, recursive: true, fields: Api.FIELDS, enableTotalRecordCount: true,
      imageTypeLimit: 1, enableImageTypes: ['Primary', 'Backdrop', 'Logo', 'Thumb'], ...query,
    }, signal)
  }
  latest(parentId: string, limit = 24) {
    return this.get<BaseItem[]>('/Items/Latest', {
      userId: this.userId, parentId, limit, fields: Api.FIELDS, groupItems: true,
      imageTypeLimit: 1, enableImageTypes: ['Primary', 'Backdrop', 'Logo', 'Thumb'],
    })
  }
  resume(limit = 20) {
    return this.get<ItemsResult>('/UserItems/Resume', {
      userId: this.userId, limit, mediaTypes: ['Video'], fields: Api.FIELDS,
      enableImageTypes: ['Primary', 'Backdrop', 'Thumb', 'Logo'], imageTypeLimit: 1,
    })
  }
  nextUp(limit = 20, seriesId?: string) {
    return this.get<ItemsResult>('/Shows/NextUp', {
      userId: this.userId, limit, seriesId, fields: Api.FIELDS, enableResumable: false,
      enableImageTypes: ['Primary', 'Backdrop', 'Thumb', 'Logo'], imageTypeLimit: 1,
    })
  }
  seasons(seriesId: string) {
    return this.get<ItemsResult>(`/Shows/${seriesId}/Seasons`, { userId: this.userId, fields: ['ChildCount'] })
  }
  episodes(seriesId: string, seasonId?: string) {
    return this.get<ItemsResult>(`/Shows/${seriesId}/Episodes`, {
      userId: this.userId, seasonId, fields: ['Overview', 'RunTimeTicks', 'PrimaryImageAspectRatio'],
    })
  }
  adjacentEpisodes(episode: BaseItem) {
    return this.get<ItemsResult>(`/Shows/${episode.SeriesId}/Episodes`, {
      userId: this.userId, adjacentTo: episode.Id, fields: ['Overview', 'RunTimeTicks'],
    })
  }
  similar(id: string, limit = 18) {
    return this.get<ItemsResult>(`/Items/${id}/Similar`, { userId: this.userId, limit, fields: Api.FIELDS })
  }
  genres(parentId?: string) {
    return this.get<ItemsResult>('/Genres', { userId: this.userId, parentId, sortBy: 'SortName' })
  }
  setFavorite(id: string, fav: boolean) {
    return fav
      ? this.post<unknown>(`/UserFavoriteItems/${id}`, undefined, { userId: this.userId })
      : this.del<unknown>(`/UserFavoriteItems/${id}`, { userId: this.userId })
  }
  setPlayed(id: string, played: boolean) {
    return played
      ? this.post<unknown>(`/UserPlayedItems/${id}`, undefined, { userId: this.userId })
      : this.del<unknown>(`/UserPlayedItems/${id}`, { userId: this.userId })
  }

  // ---------- Images ----------
  image(itemId: string, type: string, opts: { tag?: string; maxWidth?: number; maxHeight?: number; quality?: number; index?: number } = {}) {
    const idx = opts.index !== undefined ? `/${opts.index}` : ''
    return this.url(`/Items/${itemId}/Images/${type}${idx}`, {
      tag: opts.tag, maxWidth: opts.maxWidth, maxHeight: opts.maxHeight, quality: opts.quality ?? 90,
    })
  }
  userImage(user: { Id: string; PrimaryImageTag?: string }, size = 300) {
    return user.PrimaryImageTag ? this.url(`/Users/${user.Id}/Images/Primary`, { tag: user.PrimaryImageTag, maxWidth: size }) : null
  }

  // ---------- Lecture ----------
  playbackInfo(itemId: string, opts: { startTicks?: number; audioIndex?: number; subtitleIndex?: number; mediaSourceId?: string; maxBitrate?: number; direct?: boolean }) {
    return this.post<PlaybackInfo>(`/Items/${itemId}/PlaybackInfo`, {
      UserId: this.userId,
      StartTimeTicks: opts.startTicks ?? 0,
      AudioStreamIndex: opts.audioIndex,
      SubtitleStreamIndex: opts.subtitleIndex,
      MediaSourceId: opts.mediaSourceId,
      MaxStreamingBitrate: opts.maxBitrate ?? 120_000_000,
      EnableDirectPlay: opts.direct ?? true,
      EnableDirectStream: opts.direct ?? true,
      EnableTranscoding: true,
      AllowVideoStreamCopy: true,
      AllowAudioStreamCopy: true,
      AutoOpenLiveStream: true,
      DeviceProfile: browserDeviceProfile(),
    })
  }
  mediaSegments(itemId: string) {
    return this.get<{ Items: MediaSegment[] }>(`/MediaSegments/${itemId}`)
  }
  reportStart(body: Record<string, unknown>) { return this.post('/Sessions/Playing', body) }
  reportProgress(body: Record<string, unknown>) { return this.post('/Sessions/Playing/Progress', body) }
  reportStop(body: Record<string, unknown>) { return this.post('/Sessions/Playing/Stopped', body) }
  /** Arrête le transcodage en cours côté serveur (libère le processeur). */
  stopEncoding(playSessionId: string) {
    return this.del('/Videos/ActiveEncodings', { deviceId: deviceId(), playSessionId })
  }
  /** Envoi fiable à la fermeture de l'onglet (fetch keepalive, avec le jeton en paramètre). */
  beacon(path: string, body: unknown) {
    const url = this.url(path, { ApiKey: this.token })
    fetch(url, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {})
  }
  directStreamUrl(itemId: string, source: { Id: string; Container?: string }, playSessionId: string) {
    const ext = (source.Container ?? 'mp4').split(',')[0]
    return this.url(`/Videos/${itemId}/stream.${ext}`, {
      static: true, mediaSourceId: source.Id, deviceId: deviceId(), playSessionId, ApiKey: this.token,
    })
  }
  subtitleUrl(itemId: string, sourceId: string, index: number) {
    return this.url(`/Videos/${itemId}/${sourceId}/Subtitles/${index}/0/Stream.vtt`, { ApiKey: this.token })
  }
  trickplayTile(itemId: string, width: number, index: number, mediaSourceId: string) {
    return this.url(`/Videos/${itemId}/Trickplay/${width}/${index}.jpg`, { mediaSourceId, ApiKey: this.token })
  }
  /** Ajoute le jeton d'accès à une URL de flux (les balises <video> ne peuvent pas envoyer d'en-tête). */
  withToken(url: string) {
    const u = new URL(url.startsWith('/') && !url.startsWith(API_BASE) ? API_BASE + url : url, window.location.origin)
    if (!u.searchParams.has('ApiKey') && !u.searchParams.has('api_key') && this.token) u.searchParams.set('ApiKey', this.token)
    return u.pathname + u.search
  }

  // ---------- Administration ----------
  users() { return this.get<User[]>('/Users') }
  createUser(name: string, password: string) { return this.post<User>('/Users/New', { Name: name, Password: password }) }
  deleteUser(id: string) { return this.del(`/Users/${id}`) }
  setPolicy(id: string, policy: UserPolicy) { return this.post(`/Users/${id}/Policy`, policy) }
  resetPassword(id: string, newPassword: string) {
    return this.post('/Users/Password', { NewPw: newPassword, ResetPassword: false, CurrentPw: '' }, { userId: id })
  }
  parentalRatings() { return this.get<ParentalRating[]>('/Localization/ParentalRatings') }
  virtualFolders() { return this.get<VirtualFolder[]>('/Library/VirtualFolders') }
  refreshLibrary() { return this.post('/Library/Refresh') }
  sessions() { return this.get<SessionInfo[]>('/Sessions', { activeWithinSeconds: 960 }) }
  systemInfo() { return this.get<{ ServerName: string; Version: string; OperatingSystemDisplayName?: string; HasPendingRestart?: boolean; LocalAddress?: string }>('/System/Info') }
  addLibrary(name: string, collectionType: string, path: string) {
    return this.post('/Library/VirtualFolders', {
      LibraryOptions: {
        Enabled: true, EnableRealtimeMonitor: true, EnableChapterImageExtraction: false, ExtractTrickplayImagesDuringLibraryScan: true,
        EnableTrickplayImageExtraction: true, PreferredMetadataLanguage: 'fr', MetadataCountryCode: 'FR',
        PathInfos: [{ Path: path }],
      },
    }, { name, collectionType, refreshLibrary: true })
  }
  removeLibrary(name: string) { return this.del('/Library/VirtualFolders', { name, refreshLibrary: true }) }
  validatePath(path: string) { return this.post('/Environment/ValidatePath', { ValidateWritable: false, Path: path, IsFile: false }) }
  itemCounts() { return this.get<{ MovieCount: number; SeriesCount: number; EpisodeCount: number }>('/Items/Counts', { userId: this.userId }) }
  plugins() { return this.get<{ Name: string; Version: string; Id: string; Status: string }[]>('/Plugins') }
  packages() { return this.get<{ name: string; guid: string; description?: string; overview?: string; versions: { version: string; repositoryUrl: string }[] }[]>('/Packages') }
  installPackage(name: string, guid: string, repositoryUrl?: string) {
    return this.post(`/Packages/Installed/${encodeURIComponent(name)}`, undefined, { assemblyGuid: guid, repositoryUrl })
  }
  repositories() { return this.get<{ Name: string; Url: string; Enabled: boolean }[]>('/Repositories') }
  setRepositories(list: { Name: string; Url: string; Enabled: boolean }[]) { return this.post('/Repositories', list) }
  restartServer() { return this.post('/System/Restart') }
  activity(limit = 30) {
    return this.get<{ Items: { Id: number; Name: string; Date: string; Severity: string; ShortOverview?: string }[] }>('/System/ActivityLog/Entries', { limit, hasUserId: false })
  }
}

/** Ce que le navigateur sait lire : lecture directe en H.264/HEVC/AV1 + AAC/MP3/Opus, sinon HLS transcodé. */
export function browserDeviceProfile() {
  const v = document.createElement('video')
  const can = (type: string) => v.canPlayType(type) !== ''
  const videoCodecs = ['h264']
  if (can('video/mp4; codecs="hvc1.1.6.L120.90"') || can('video/mp4; codecs="hev1.1.6.L120.90"')) videoCodecs.push('hevc')
  if (can('video/mp4; codecs="av01.0.08M.08"')) videoCodecs.push('av1')
  if (can('video/webm; codecs="vp9"')) videoCodecs.push('vp9')
  const audioCodecs = ['aac', 'mp3', 'opus', 'flac']
  if (can('audio/mp4; codecs="ac-3"')) audioCodecs.push('ac3')
  if (can('audio/mp4; codecs="ec-3"')) audioCodecs.push('eac3')
  return {
    Name: 'Adark Prime Video Web',
    MaxStreamingBitrate: 120_000_000,
    MaxStaticBitrate: 120_000_000,
    DirectPlayProfiles: [
      { Container: 'mp4,m4v', Type: 'Video', VideoCodec: videoCodecs.join(','), AudioCodec: audioCodecs.join(',') },
      { Container: 'webm', Type: 'Video', VideoCodec: 'vp8,vp9,av1', AudioCodec: 'opus,vorbis' },
      ...(can('video/x-matroska') || /Chrome|Edg/.test(navigator.userAgent)
        ? [{ Container: 'mkv', Type: 'Video', VideoCodec: videoCodecs.join(','), AudioCodec: 'aac,mp3,opus,flac' }]
        : []),
    ],
    TranscodingProfiles: [
      {
        Container: 'mp4', Type: 'Video', Protocol: 'hls', Context: 'Streaming',
        VideoCodec: videoCodecs.filter((c) => c === 'h264' || c === 'hevc').join(','), AudioCodec: 'aac,mp3',
        MaxAudioChannels: '2', MinSegments: '1', BreakOnNonKeyFrames: true, CopyTimestamps: false,
      },
    ],
    ContainerProfiles: [],
    CodecProfiles: [
      { Type: 'Video', Codec: 'h264', Conditions: [{ Condition: 'LessThanEqual', Property: 'VideoLevel', Value: '52', IsRequired: false }] },
    ],
    SubtitleProfiles: [
      { Format: 'vtt', Method: 'External' },
      { Format: 'webvtt', Method: 'External' },
      { Format: 'srt', Method: 'External' },
      { Format: 'subrip', Method: 'External' },
      { Format: 'ass', Method: 'External' },
      { Format: 'ssa', Method: 'External' },
      { Format: 'pgssub', Method: 'Encode' },
      { Format: 'pgs', Method: 'Encode' },
      { Format: 'dvdsub', Method: 'Encode' },
      { Format: 'dvbsub', Method: 'Encode' },
    ],
    ResponseProfiles: [],
  }
}
