import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { BaseItem } from '../api/types'
import { useApi } from '../state/auth'
import { backdropUrl, logoUrl } from '../lib/images'
import { runtime, years } from '../lib/format'
import { useFavorite } from '../lib/hooks'
import { Check, Info, Play, Plus } from './Icons'

const SLIDE_MS = 9000

/** « 12 » devient « 12+ », « TP » reste « TP ». */
export function ratingLabel(r: string) {
  const n = /(\d+)/.exec(r)?.[1]
  return n && !/^\d+\+$/.test(r) ? `${n}+` : r
}

export function Meta({ item }: { item: BaseItem }) {
  const parts: ReactNode[] = []
  if (item.CommunityRating) parts.push(<span key="r" className="match">★ {item.CommunityRating.toFixed(1)}</span>)
  if (years(item)) parts.push(<span key="y">{years(item)}</span>)
  if (item.OfficialRating) parts.push(<span key="o" className="badge">{ratingLabel(item.OfficialRating)}</span>)
  if (item.Type === 'Series' && item.ChildCount) parts.push(<span key="s">{item.ChildCount} saison{item.ChildCount > 1 ? 's' : ''}</span>)
  else if (item.RunTimeTicks) parts.push(<span key="t">{runtime(item.RunTimeTicks)}</span>)
  if (item.Genres?.length) parts.push(<span key="g">{item.Genres.slice(0, 3).join(' · ')}</span>)
  return <div className="hero-meta">{parts.map((p, i) => <span key={i} className={i ? 'dot-sep' : ''}>{p}</span>)}</div>
}

function Slide({ item, on }: { item: BaseItem; on: boolean }) {
  const api = useApi()
  const bg = backdropUrl(api, item, 1920)
  return (
    <div className={`hero-slide ${on ? 'on' : ''}`} aria-hidden={!on}>
      {bg && <img className="bg" src={bg} alt="" />}
    </div>
  )
}

/** Grande bannière tournante en tête de l'accueil. */
export function Hero({ items }: { items: BaseItem[] }) {
  const api = useApi()
  const nav = useNavigate()
  const [idx, setIdx] = useState(0)
  const [paused, setPaused] = useState(false)
  const item = items[idx % items.length]
  const [fav, toggleFav] = useFavorite(item)

  useEffect(() => {
    if (items.length < 2 || paused) return
    const t = setTimeout(() => setIdx((i) => (i + 1) % items.length), SLIDE_MS)
    return () => clearTimeout(t)
  }, [idx, items.length, paused])

  if (!item) return null
  const logo = logoUrl(api, item)
  const resumable = (item.UserData?.PlaybackPositionTicks ?? 0) > 0

  return (
    <section className="hero" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {items.map((it, i) => <Slide key={it.Id} item={it} on={i === idx % items.length} />)}
      <div className="hero-content hero-fade-in" key={item.Id}>
        {logo ? <img className="logo-img" src={logo} alt={item.Name} /> : <h1 className="hero-title">{item.Name}</h1>}
        <Meta item={item} />
        {item.Overview && <p className="hero-overview">{item.Overview}</p>}
        <div className="hero-actions">
          <button className="btn btn-primary" onClick={() => nav(`/watch/${item.Id}`)}>
            <Play /> {resumable ? 'Reprendre' : 'Lecture'}
          </button>
          <Link className="btn btn-ghost" to={`/title/${item.Id}`}><Info /> Plus d'infos</Link>
          <button className={`btn btn-icon ${fav ? 'active' : ''}`} onClick={toggleFav} aria-label={fav ? 'Retirer de Ma liste' : 'Ajouter à Ma liste'} title={fav ? 'Dans Ma liste' : 'Ajouter à Ma liste'}>
            {fav ? <Check /> : <Plus />}
          </button>
        </div>
      </div>
      {items.length > 1 && (
        <div className="hero-dots">
          {items.map((it, i) => (
            <button key={it.Id + (i === idx ? '-on' : '')} className={i === idx % items.length ? 'on' : ''} onClick={() => setIdx(i)} aria-label={`Titre ${i + 1}`} />
          ))}
        </div>
      )}
    </section>
  )
}
