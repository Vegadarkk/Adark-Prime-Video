// Lecteur Adark Prime Video : lecture directe ou HLS transcodé, reprise, pistes audio et sous-titres,
// aperçu au survol de la barre (trickplay), « Passer l'intro », épisode suivant automatique.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as RPointerEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import type HlsType from 'hls.js'
import { TICKS_PER_SECOND } from '../api/client'
import type { BaseItem, MediaSegment, MediaSource, MediaStream, TrickplayInfo } from '../api/types'
import { useApi } from '../state/auth'
import { clock, episodeLabel } from '../lib/format'
import { landscapeUrl } from '../lib/images'
import * as I from '../components/Icons'

interface Loaded {
  item: BaseItem
  source: MediaSource
  playSessionId: string
  url: string
  hls: boolean
  method: 'DirectPlay' | 'DirectStream' | 'Transcode'
  audioIndex?: number
}

const NEXT_COUNTDOWN = 10

// Qualité : le serveur réduit le fichier à la volée (aucune copie sur le disque).
type QualityId = 'auto' | '1080' | '720' | '480'
const QUALITIES: { id: QualityId; label: string; bitrate: number; height?: number }[] = [
  { id: 'auto', label: 'Auto', bitrate: 120_000_000 },
  { id: '1080', label: '1080p', bitrate: 10_000_000, height: 1080 },
  { id: '720', label: '720p', bitrate: 4_000_000, height: 720 },
  { id: '480', label: '480p', bitrate: 1_500_000, height: 480 },
]
const qualityOf = (id: QualityId) => QUALITIES.find((q) => q.id === id) ?? QUALITIES[0]

/** En « Auto », débit de départ estimé d'après la connexion (Chrome, Edge, Android). */
function autoBitrate(): { bitrate: number; height?: number } {
  const c = (navigator as Navigator & { connection?: { downlink?: number; saveData?: boolean } }).connection
  if (c?.saveData) return { bitrate: 1_500_000, height: 480 }
  if (c?.downlink && c.downlink < 3) return { bitrate: 1_500_000, height: 480 }
  if (c?.downlink && c.downlink < 7) return { bitrate: 4_000_000, height: 720 }
  return { bitrate: 120_000_000 }
}
const sec = (ticks: number) => ticks / TICKS_PER_SECOND
const ticks = (s: number) => Math.round(s * TICKS_PER_SECOND)

/** Piste audio que le navigateur lit en lecture directe : celle marquée « par défaut », sinon la première. */
function containerAudio(source: MediaSource) {
  const audios = source.MediaStreams.filter((s) => s.Type === 'Audio')
  return (audios.find((a) => a.IsDefault) ?? audios[0])?.Index
}

function streamLabel(s: MediaStream) {
  return s.DisplayTitle || [s.Language?.toUpperCase(), s.Codec?.toUpperCase()].filter(Boolean).join(' · ') || `Piste ${s.Index}`
}

export function Player() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const api = useApi()
  const nav = useNavigate()
  const root = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const hlsRef = useRef<HlsType | null>(null)
  const loadedRef = useRef<Loaded | null>(null)

  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [waiting, setWaiting] = useState(true)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [volume, setVolume] = useState(() => Number(localStorage.getItem('adark.volume') ?? 1))
  const [muted, setMuted] = useState(false)
  const [idle, setIdle] = useState(false)
  const [panel, setPanel] = useState(false)
  const [fs, setFs] = useState(false)
  const [flash, setFlash] = useState<'play' | 'pause' | null>(null)
  const [subIndex, setSubIndex] = useState<number>(-1)
  const [segments, setSegments] = useState<MediaSegment[]>([])
  const [next, setNext] = useState<BaseItem | null>(null)
  const [nextDismissed, setNextDismissed] = useState(false)
  const [countdown, setCountdown] = useState(NEXT_COUNTDOWN)
  const [hover, setHover] = useState<{ x: number; t: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const [quality, setQuality] = useState<QualityId>(() => (localStorage.getItem('adark.quality') as QualityId) || 'auto')
  const qualityRef = useRef(quality)
  /** Plafond posé automatiquement en mode Auto après des coupures. */
  const autoCapRef = useRef<{ bitrate: number; height?: number } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // ---------- Chargement ----------
  const start = useCallback(async (opts: { startSec?: number; audioIndex?: number; subtitleIndex?: number; forceTranscode?: boolean } = {}) => {
    setError(null)
    setWaiting(true)
    let item = await api.item(id)
    // Une série ou une saison : on lance l'épisode à suivre (ou le premier).
    if (item.Type === 'Series' || item.Type === 'Season') {
      const seriesId = item.Type === 'Series' ? item.Id : item.SeriesId!
      const nu = await api.nextUp(1, seriesId).catch(() => null)
      let ep = nu?.Items[0]
      if (!ep) ep = (await api.episodes(seriesId, item.Type === 'Season' ? item.Id : undefined)).Items[0]
      if (!ep) throw new Error('Aucun épisode disponible.')
      nav(`/watch/${ep.Id}`, { replace: true })
      return
    }
    const resumeTicks = item.UserData?.PlaybackPositionTicks ?? 0
    const fromParam = params.get('t')
    const q = qualityOf(qualityRef.current)
    const cap = q.id === 'auto' ? autoCapRef.current ?? autoBitrate() : q
    const startSec = opts.startSec ?? (fromParam !== null ? Number(fromParam) : params.get('restart') ? 0 : sec(resumeTicks))
    const info = await api.playbackInfo(item.Id, {
      // Jellyfin n'applique le choix des pistes que si la source est précisée.
      startTicks: ticks(startSec), audioIndex: opts.audioIndex, subtitleIndex: opts.subtitleIndex,
      mediaSourceId: item.MediaSources?.[0]?.Id ?? item.Id,
      // Une langue autre que la piste par défaut du fichier impose la conversion côté serveur.
      direct: !opts.forceTranscode && !(opts.audioIndex !== undefined && item.MediaSources?.[0] && opts.audioIndex !== containerAudio(item.MediaSources[0])),
      maxBitrate: cap.bitrate,
    })
    if (info.ErrorCode) throw new Error(info.ErrorCode === 'NotAllowed' ? "Ce titre n'est pas autorisé pour ce profil." : 'Lecture impossible pour ce fichier.')
    const source = info.MediaSources[0]
    if (!source) throw new Error('Fichier introuvable sur le serveur.')
    let l: Loaded
    if (source.SupportsDirectPlay || source.SupportsDirectStream) {
      // En lecture directe, le navigateur joue la piste audio par défaut du fichier.
      l = { item, source, playSessionId: info.PlaySessionId, url: api.directStreamUrl(item.Id, source, info.PlaySessionId), hls: false, method: source.SupportsDirectPlay ? 'DirectPlay' : 'DirectStream', audioIndex: containerAudio(source) }
    } else if (source.TranscodingUrl) {
      const url = api.withToken(source.TranscodingUrl) + (cap.height ? `&MaxHeight=${cap.height}` : '')
      l = { item, source, playSessionId: info.PlaySessionId, url, hls: source.TranscodingUrl.includes('.m3u8'), method: 'Transcode', audioIndex: opts.audioIndex ?? source.DefaultAudioStreamIndex }
    } else throw new Error('Ce format ne peut pas être lu sur cet appareil.')
    // Si l'on revient sur le même fichier (changement de piste), on arrête proprement l'ancien flux.
    const prev = loadedRef.current
    if (prev && prev.playSessionId !== l.playSessionId && prev.method === 'Transcode') api.stopEncoding(prev.playSessionId).catch(() => {})
    loadedRef.current = l
    setLoaded(l)
    attach(l, startSec)
    if (opts.subtitleIndex !== undefined) setSubIndex(opts.subtitleIndex)
    else if (prev?.item.Id !== item.Id) {
      const def = source.DefaultSubtitleStreamIndex
      setSubIndex(def !== undefined && def >= 0 && source.MediaStreams.find((s) => s.Index === def)?.IsTextSubtitleStream ? def : -1)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, id])

  const attach = async (l: Loaded, startSec: number) => {
    const v = video.current
    if (!v) return
    hlsRef.current?.destroy()
    hlsRef.current = null
    const begin = () => {
      if (startSec > 0 && Math.abs(v.currentTime - startSec) > 1) v.currentTime = startSec
      v.play().catch(() => setPlaying(false))
    }
    if (l.hls && !v.canPlayType('application/vnd.apple.mpegurl')) {
      const Hls = (await import('hls.js/light')).default
      const hls = new Hls({ startPosition: startSec, maxBufferLength: 40, backBufferLength: 60, enableWorker: true })
      hlsRef.current = hls
      hls.loadSource(l.url)
      hls.attachMedia(v)
      hls.on(Hls.Events.MANIFEST_PARSED, () => v.play().catch(() => setPlaying(false)))
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (!data.fatal) return
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError()
        else setError('La connexion au serveur a été interrompue.')
      })
    } else {
      v.src = l.url
      v.addEventListener('loadedmetadata', begin, { once: true })
    }
  }

  useEffect(() => {
    setNext(null); setNextDismissed(false); setSegments([]); setCountdown(NEXT_COUNTDOWN)
    start().catch((e: Error) => setError(e.message || 'Lecture impossible.'))
    return () => { hlsRef.current?.destroy(); hlsRef.current = null }
  }, [start])

  const item = loaded?.item
  const source = loaded?.source

  // Segments (intro, récap, générique) et épisode suivant.
  useEffect(() => {
    if (!item) return
    api.mediaSegments(item.Id).then((r) => setSegments(r.Items ?? [])).catch(() => {})
    if (item.Type === 'Episode' && item.SeriesId) {
      api.adjacentEpisodes(item).then((r) => {
        const i = r.Items.findIndex((e) => e.Id === item.Id)
        setNext(i >= 0 ? r.Items[i + 1] ?? null : null)
      }).catch(() => {})
    }
  }, [api, item])

  // ---------- Suivi de lecture côté serveur ----------
  const report = useCallback((kind: 'start' | 'progress' | 'stop', extra: Record<string, unknown> = {}) => {
    const l = loadedRef.current
    const v = video.current
    if (!l || !v) return
    const body = {
      ItemId: l.item.Id, MediaSourceId: l.source.Id, PlaySessionId: l.playSessionId,
      PositionTicks: ticks(v.currentTime || 0), IsPaused: v.paused, IsMuted: v.muted, VolumeLevel: Math.round(v.volume * 100),
      CanSeek: true, PlayMethod: l.method, AudioStreamIndex: l.audioIndex, SubtitleStreamIndex: subRef.current,
      ...extra,
    }
    if (kind === 'start') api.reportStart(body).catch(() => {})
    else if (kind === 'progress') api.reportProgress(body).catch(() => {})
    else api.beacon('/Sessions/Playing/Stopped', body)
  }, [api])
  const subRef = useRef(subIndex)
  subRef.current = subIndex

  useEffect(() => {
    if (!loaded) return
    report('start')
    const t = setInterval(() => report('progress'), 10_000)
    const onHide = () => { if (document.visibilityState === 'hidden') report('progress') }
    const onUnload = () => report('stop')
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', onUnload)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onUnload)
      report('stop')
      if (loaded.method === 'Transcode') api.stopEncoding(loaded.playSessionId).catch(() => {})
    }
  }, [api, loaded, report])

  // ---------- Événements vidéo ----------
  useEffect(() => {
    const v = video.current
    if (!v) return
    v.volume = volume
    const on: Record<string, () => void> = {
      play: () => { setPlaying(true); report('progress') },
      pause: () => { setPlaying(false); report('progress') },
      waiting: () => {
        setWaiting(true)
        // Coupure en pleine lecture (pas juste après un saut) : on la compte pour le mode Auto.
        if (Date.now() - lastSeekRef.current > 2500 && v.currentTime > 3) stallsRef.current.push(Date.now())
        checkStalls()
      },
      seeking: () => { lastSeekRef.current = Date.now() },
      playing: () => setWaiting(false),
      canplay: () => setWaiting(false),
      timeupdate: () => {
        setTime(v.currentTime)
        if (v.buffered.length) setBuffered(v.buffered.end(v.buffered.length - 1))
      },
      durationchange: () => setDuration(isFinite(v.duration) ? v.duration : 0),
      volumechange: () => { setMuted(v.muted); setVolume(v.volume); localStorage.setItem('adark.volume', String(v.volume)) },
      ended: () => { if (nextRef.current) goNext() },
      error: () => {
        // Lecture directe refusée par le navigateur : on bascule sur le transcodage.
        const l = loadedRef.current
        if (l && l.method !== 'Transcode') start({ startSec: v.currentTime || undefined, forceTranscode: true }).catch(() => setError('Lecture impossible pour ce fichier.'))
        else setError('Lecture impossible pour ce fichier.')
      },
    }
    for (const [k, f] of Object.entries(on)) v.addEventListener(k, f)
    return () => { for (const [k, f] of Object.entries(on)) v.removeEventListener(k, f) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report, start])

  const lastSeekRef = useRef(0)
  const stallsRef = useRef<number[]>([])
  const checkStalls = () => {
    const now = Date.now()
    stallsRef.current = stallsRef.current.filter((t) => now - t < 90_000)
    if (qualityRef.current !== 'auto' || stallsRef.current.length < 3) return
    const current = autoCapRef.current ?? autoBitrate()
    const lower = (current.height ?? 2160) > 720 ? qualityOf('720') : (current.height ?? 0) > 480 ? qualityOf('480') : null
    if (!lower) return
    stallsRef.current = []
    autoCapRef.current = { bitrate: lower.bitrate, height: lower.height }
    setNotice(`Connexion lente : qualité réduite à ${lower.label} pour éviter les coupures.`)
    start({ startSec: video.current?.currentTime, audioIndex: loadedRef.current?.audioIndex }).catch(() => {})
  }
  useEffect(() => { if (notice) { const t = setTimeout(() => setNotice(null), 5000); return () => clearTimeout(t) } }, [notice])

  const chooseQuality = (id: QualityId) => {
    setPanel(false)
    if (id === qualityRef.current) return
    qualityRef.current = id
    autoCapRef.current = null
    stallsRef.current = []
    setQuality(id)
    localStorage.setItem('adark.quality', id)
    start({ startSec: video.current?.currentTime, audioIndex: loadedRef.current?.audioIndex }).catch(() => {})
  }

  const realDuration = duration || (source?.RunTimeTicks ? sec(source.RunTimeTicks) : item?.RunTimeTicks ? sec(item.RunTimeTicks) : 0)

  // ---------- Sous-titres (pistes texte converties en WebVTT par le serveur) ----------
  const textSubs = useMemo(() => source?.MediaStreams.filter((s) => s.Type === 'Subtitle') ?? [], [source])
  const audios = useMemo(() => source?.MediaStreams.filter((s) => s.Type === 'Audio') ?? [], [source])
  useEffect(() => {
    const v = video.current
    if (!v) return
    for (const t of Array.from(v.textTracks)) t.mode = t.language === `adark-${subIndex}` ? 'showing' : 'disabled'
  }, [subIndex, loaded])

  // Les sous-titres remontent quand les commandes sont visibles, pour ne jamais être masqués.
  useEffect(() => {
    const v = video.current
    if (!v) return
    const lifted = !idle || panel || !playing
    const apply = () => {
      for (const t of Array.from(v.textTracks)) {
        if (t.mode !== 'showing' || !t.cues) continue
        for (const c of Array.from(t.cues)) (c as VTTCue).line = lifted ? -4 : -2
      }
    }
    apply()
    const tracks = Array.from(v.textTracks)
    tracks.forEach((t) => t.addEventListener('cuechange', apply))
    return () => tracks.forEach((t) => t.removeEventListener('cuechange', apply))
  }, [idle, panel, playing, subIndex, loaded])

  const chooseSub = (s: MediaStream | null) => {
    setPanel(false)
    if (!s) { setSubIndex(-1); return }
    if (s.IsTextSubtitleStream) { setSubIndex(s.Index); return }
    // Sous-titres image (PGS, VobSub) : incrustés par le serveur.
    start({ startSec: video.current?.currentTime, subtitleIndex: s.Index, audioIndex: loaded?.audioIndex, forceTranscode: true }).catch(() => {})
  }
  const chooseAudio = (s: MediaStream) => {
    setPanel(false)
    if (s.Index === loaded?.audioIndex) return
    const direct = !!source && s.Index === containerAudio(source)
    start({ startSec: video.current?.currentTime, audioIndex: s.Index, forceTranscode: !direct }).catch(() => {})
  }

  // ---------- Commandes ----------
  const toggle = useCallback(() => {
    const v = video.current
    if (!v) return
    if (v.paused) { v.play().catch(() => {}); setFlash('play') } else { v.pause(); setFlash('pause') }
  }, [])
  const seekTo = useCallback((t: number) => {
    const v = video.current
    if (!v) return
    v.currentTime = Math.max(0, Math.min(t, (realDuration || v.duration || t) - 0.5))
    setTime(v.currentTime)
  }, [realDuration])
  const skip = useCallback((d: number) => seekTo((video.current?.currentTime ?? 0) + d), [seekTo])
  const toggleFs = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else root.current?.requestFullscreen?.().catch(() => {})
  }, [])
  useEffect(() => {
    const on = () => setFs(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  const close = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    if (window.history.length > 1) nav(-1)
    else nav(item ? `/title/${item.SeriesId ?? item.Id}` : '/')
  }, [nav, item])

  const nextRef = useRef(next)
  nextRef.current = next
  const goNext = useCallback(() => { if (nextRef.current) nav(`/watch/${nextRef.current.Id}?restart=1`, { replace: true }) }, [nav])

  // Masquer l'interface après 3 s sans mouvement.
  const idleTimer = useRef<number>(0)
  const wake = useCallback(() => {
    setIdle(false)
    window.clearTimeout(idleTimer.current)
    idleTimer.current = window.setTimeout(() => { if (!video.current?.paused) setIdle(true) }, 3000)
  }, [])
  useEffect(() => { if (!playing) setIdle(false); else wake() }, [playing, wake])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      const v = video.current
      wake()
      switch (e.key) {
        case ' ': case 'k': e.preventDefault(); toggle(); break
        case 'ArrowLeft': case 'j': skip(-10); break
        case 'ArrowRight': case 'l': skip(10); break
        case 'ArrowUp': e.preventDefault(); if (v) v.volume = Math.min(1, v.volume + 0.1); break
        case 'ArrowDown': e.preventDefault(); if (v) v.volume = Math.max(0, v.volume - 0.1); break
        case 'm': if (v) v.muted = !v.muted; break
        case 'f': toggleFs(); break
        case 'n': goNext(); break
        case 'Escape': if (panel) setPanel(false); else if (!document.fullscreenElement) close(); break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle, skip, toggleFs, close, goNext, wake, panel])

  useEffect(() => { if (flash) { const t = setTimeout(() => setFlash(null), 600); return () => clearTimeout(t) } }, [flash])

  // ---------- Intro / récap / épisode suivant ----------
  const activeSeg = segments.find((s) => (s.Type === 'Intro' || s.Type === 'Recap') && time >= sec(s.StartTicks) && time < sec(s.EndTicks) - 1)
  const outro = segments.find((s) => s.Type === 'Outro')
  const creditsAt = outro ? sec(outro.StartTicks) : realDuration ? realDuration - 25 : Infinity
  const showNext = !!next && !nextDismissed && realDuration > 60 && time >= creditsAt && time < realDuration
  useEffect(() => {
    if (!showNext || !playing) { if (!showNext) setCountdown(NEXT_COUNTDOWN); return }
    if (countdown <= 0) { goNext(); return }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [showNext, playing, countdown, goNext])

  // ---------- Barre de progression ----------
  const bar = useRef<HTMLDivElement>(null)
  const posFrom = (e: { clientX: number }) => {
    const r = bar.current!.getBoundingClientRect()
    const x = Math.max(0, Math.min(e.clientX - r.left, r.width))
    return { x, t: (x / r.width) * realDuration }
  }
  const onBarDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (!realDuration) return
    bar.current!.setPointerCapture(e.pointerId)
    setDragging(true)
    setHover(posFrom(e))
  }
  const onBarMove = (e: RPointerEvent<HTMLDivElement>) => { if (realDuration) setHover(posFrom(e)) }
  const onBarUp = (e: RPointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    setDragging(false)
    seekTo(posFrom(e).t)
  }

  const trick: TrickplayInfo | null = useMemo(() => {
    if (!item?.Trickplay || !source) return null
    const bySrc = item.Trickplay[source.Id] ?? Object.values(item.Trickplay)[0]
    if (!bySrc) return null
    const widths = Object.keys(bySrc).map(Number).sort((a, b) => a - b)
    return bySrc[String(widths.find((w) => w >= 280) ?? widths[widths.length - 1])] ?? null
  }, [item, source])

  const preview = () => {
    if (!hover || !trick || !item || !source) return null
    const n = Math.min(trick.ThumbnailCount - 1, Math.floor((hover.t * 1000) / trick.Interval))
    const per = trick.TileWidth * trick.TileHeight
    const tile = Math.floor(n / per), within = n % per
    const scale = 240 / trick.Width
    const w = trick.Width * scale, h = trick.Height * scale
    return {
      width: w, height: h,
      backgroundImage: `url(${api.trickplayTile(item.Id, trick.Width, tile, source.Id)})`,
      backgroundSize: `${trick.TileWidth * w}px ${trick.TileHeight * h}px`,
      backgroundPosition: `-${(within % trick.TileWidth) * w}px -${Math.floor(within / trick.TileWidth) * h}px`,
    }
  }

  const shown = dragging && hover ? hover.t : time
  const pct = realDuration ? (shown / realDuration) * 100 : 0
  const title = item?.Type === 'Episode' ? item.SeriesName : item?.Name
  const subtitle = item?.Type === 'Episode' ? `${episodeLabel(item)} · ${item.Name}` : item?.ProductionYear ? String(item.ProductionYear) : ''
  const pv = preview()
  const barW = bar.current?.clientWidth ?? 0

  return (
    <div ref={root} className={`player ${idle && !panel ? 'idle' : ''}`} onPointerMove={wake} onPointerDown={wake}>
      <video
        ref={video}
        playsInline
        crossOrigin="anonymous"
        onClick={() => { if (panel) setPanel(false); else toggle() }}
        onDoubleClick={toggleFs}
      >
        {source && item && textSubs.filter((s) => s.IsTextSubtitleStream).map((s) => (
          <track key={`${loaded?.playSessionId}-${s.Index}`} kind="subtitles" label={streamLabel(s)} srcLang={`adark-${s.Index}`} src={api.subtitleUrl(item.Id, source.Id, s.Index)} />
        ))}
      </video>

      <div className="player-center">
        {waiting && !error && <div className="spinner" />}
        {flash && !waiting && <div className="flash" key={flash + time}>{flash === 'play' ? <I.Play /> : <I.Pause />}</div>}
      </div>

      {error && (
        <div className="player-error">
          <div>
            <h3 style={{ fontSize: 22, margin: '0 0 8px' }}>Oups…</h3>
            <p style={{ color: 'var(--text-2)', margin: '0 0 22px' }}>{error}</p>
            <button className="btn btn-primary" onClick={() => start({ startSec: time || undefined, forceTranscode: true }).catch((e: Error) => setError(e.message))}>Réessayer</button>{' '}
            <button className="btn btn-ghost" onClick={close}>Retour</button>
          </div>
        </div>
      )}

      {notice && <div className="toast" style={{ bottom: 140 }}>{notice}</div>}

      {activeSeg && !showNext && (
        <button className="btn btn-ghost skip-btn" onClick={() => seekTo(sec(activeSeg.EndTicks))}>
          {activeSeg.Type === 'Recap' ? 'Passer le récap' : "Passer l'intro"} <I.ChevronRight />
        </button>
      )}

      {showNext && next && (
        <div className="next-card">
          <div className="thumb">
            {landscapeUrl(api, next, 520) && <img src={landscapeUrl(api, next, 520)!} alt="" />}
            <span className="count" style={{ width: `${((NEXT_COUNTDOWN - countdown) / NEXT_COUNTDOWN) * 100}%`, transition: 'width 1s linear' }} />
          </div>
          <small>Épisode suivant dans {countdown} s</small>
          <b>{episodeLabel(next)} · {next.Name}</b>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-primary btn-sm" onClick={goNext}><I.Play /> Lecture</button>
            <button className="btn btn-ghost btn-sm" onClick={() => setNextDismissed(true)}>Regarder le générique</button>
          </div>
        </div>
      )}

      <div className="player-ui" style={{ pointerEvents: idle && !panel ? 'none' : undefined }}>
        <div className="player-top">
          <button className="pbtn" onClick={close} aria-label="Retour"><I.ArrowLeft /></button>
          <div>
            <div className="t">{title}</div>
            {subtitle && <div className="s">{subtitle}</div>}
          </div>
        </div>
        <div style={{ flex: 1 }} onClick={() => { if (panel) setPanel(false); else toggle() }} onDoubleClick={toggleFs} />
        <div className="player-bottom">
          <div
            ref={bar}
            className={`seek ${dragging ? 'dragging' : ''}`}
            onPointerDown={onBarDown}
            onPointerMove={onBarMove}
            onPointerUp={onBarUp}
            onPointerLeave={() => !dragging && setHover(null)}
            role="slider" aria-label="Position" aria-valuemin={0} aria-valuemax={Math.round(realDuration)} aria-valuenow={Math.round(time)} tabIndex={0}
          >
            <div className="rail">
              <div className="buf" style={{ width: `${realDuration ? Math.min(100, (buffered / realDuration) * 100) : 0}%` }} />
              {segments.filter((s) => s.Type === 'Intro').map((s) => (
                <div key={s.Id} className="seg-intro" style={{ left: `${(sec(s.StartTicks) / realDuration) * 100}%`, width: `${(sec(s.EndTicks - s.StartTicks) / realDuration) * 100}%` }} />
              ))}
              <div className="fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="knob" style={{ left: `${pct}%` }} />
            {hover && (
              <div className="seek-preview" style={{ left: Math.max(130, Math.min(hover.x, barW - 130)) }}>
                {pv && <div className="frame" style={pv} />}
                <span className="tt">{clock(hover.t)}</span>
              </div>
            )}
          </div>
          <div className="controls">
            <button className="pbtn big" onClick={toggle} aria-label={playing ? 'Pause' : 'Lecture'}>{playing ? <I.Pause /> : <I.Play />}</button>
            <button className="pbtn" onClick={() => skip(-10)} aria-label="Reculer de 10 secondes"><I.Back10 /></button>
            <button className="pbtn" onClick={() => skip(10)} aria-label="Avancer de 10 secondes"><I.Fwd10 /></button>
            <div className="volume">
              <button className="pbtn" onClick={() => { const v = video.current; if (v) v.muted = !v.muted }} aria-label={muted ? 'Activer le son' : 'Couper le son'}>
                {muted || volume === 0 ? <I.Mute /> : <I.Volume />}
              </button>
              <input type="range" min={0} max={1} step={0.02} value={muted ? 0 : volume} aria-label="Volume"
                onChange={(e) => { const v = video.current; if (v) { v.volume = Number(e.target.value); v.muted = false } }} />
            </div>
            <span className="time">{clock(shown)} / {clock(realDuration)}</span>
            <div className="spacer" />
            {next && <button className="pbtn" onClick={goNext} aria-label="Épisode suivant" title={`Suivant : ${episodeLabel(next)}`}><I.NextEp /></button>}
            <button className="pbtn" onClick={() => setPanel((p) => !p)} aria-label="Audio, sous-titres et qualité" title="Audio, sous-titres et qualité"><I.Subtitles /></button>
            <button className="pbtn" onClick={toggleFs} aria-label="Plein écran">{fs ? <I.ExitFullscreen /> : <I.Fullscreen />}</button>
          </div>
        </div>
      </div>

      {panel && (
        <div className="player-panel" onClick={(e) => e.stopPropagation()}>
          <div>
            <h5>Audio</h5>
            {audios.map((a) => (
              <button key={a.Index} className={a.Index === loaded?.audioIndex ? 'on' : ''} onClick={() => chooseAudio(a)}><I.Check />{streamLabel(a)}</button>
            ))}
          </div>
          <div>
            <h5>Sous-titres</h5>
            <button className={subIndex === -1 ? 'on' : ''} onClick={() => chooseSub(null)}><I.Check />Désactivés</button>
            {textSubs.map((s) => (
              <button key={s.Index} className={s.Index === subIndex ? 'on' : ''} onClick={() => chooseSub(s)}><I.Check />{streamLabel(s)}{s.IsForced ? ' (forcés)' : ''}</button>
            ))}
          </div>
          <div>
            <h5>Qualité</h5>
            {QUALITIES.map((q) => (
              <button key={q.id} className={q.id === quality ? 'on' : ''} onClick={() => chooseQuality(q.id)}>
                <I.Check />{q.label}{q.id === 'auto' && quality === 'auto' && autoCapRef.current ? ` (${autoCapRef.current.height}p)` : ''}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
