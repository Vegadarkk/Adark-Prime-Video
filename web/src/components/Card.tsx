import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { BaseItem } from '../api/types'
import { landscapeUrl, posterUrl, detailId, displayTitle } from '../lib/images'
import { episodeLabel, progressPct, remaining, years } from '../lib/format'
import { useApi } from '../state/auth'
import { Check, Play } from './Icons'

export type CardShape = 'poster' | 'landscape'

function Img({ src, alt }: { src: string | null; alt: string }) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  if (!src || failed) return <div className="card-fallback">{alt}</div>
  return <img src={src} alt="" loading="lazy" decoding="async" className={loaded ? 'loaded' : ''} onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />
}

/** Carte d'un titre. En paysage avec progression, elle lance directement la lecture. */
export function Card({ item, shape = 'poster', play = false }: { item: BaseItem; shape?: CardShape; play?: boolean }) {
  const api = useApi()
  const title = displayTitle(item)
  const src = shape === 'poster' ? posterUrl(api, item, 360) : landscapeUrl(api, item, 640)
  const pct = progressPct(item)
  const unplayed = item.UserData?.UnplayedItemCount
  const to = play ? `/watch/${item.Id}` : `/title/${detailId(item)}`
  const sub = item.Type === 'Episode'
    ? `${episodeLabel(item)} · ${item.Name}`
    : pct > 0 ? remaining(item) : [years(item), item.Genres?.slice(0, 2).join(', ')].filter(Boolean).join(' · ')

  return (
    <Link to={to} className={`card ${shape}`} title={title}>
      <div className="card-media">
        <Img src={src} alt={title} />
        {shape === 'landscape' && <div className="card-play"><span><Play /></span></div>}
        {pct > 0 && pct < 100 && <div className="card-progress"><i style={{ width: `${Math.max(3, pct)}%` }} /></div>}
        {item.Type === 'Series' && !!unplayed && <span className="card-badge">{unplayed > 99 ? '99+' : unplayed}</span>}
        {item.UserData?.Played && item.Type !== 'Series' && <span className="card-watched"><Check /></span>}
      </div>
      <div className="card-info">
        <div className="card-title">{title}</div>
        {sub && <div className="card-sub">{sub}</div>}
      </div>
    </Link>
  )
}

export function CardSkeleton({ shape = 'poster' }: { shape?: CardShape }) {
  return (
    <div className={`card ${shape}`}>
      <div className="card-media skeleton" />
      <div className="card-info"><div className="skeleton" style={{ height: 12, width: '70%', marginTop: 4 }} /></div>
    </div>
  )
}
