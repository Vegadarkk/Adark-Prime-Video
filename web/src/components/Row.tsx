import { useRef } from 'react'
import { Link } from 'react-router-dom'
import type { BaseItem } from '../api/types'
import { Card, CardSkeleton } from './Card'
import type { CardShape } from './Card'
import { ChevronLeft, ChevronRight } from './Icons'

/** Rangée horizontale défilante, façon plateforme de streaming. */
export function Row({ title, items, shape = 'poster', play = false, more, loading }: {
  title: string; items?: BaseItem[] | null; shape?: CardShape; play?: boolean; more?: string; loading?: boolean
}) {
  const track = useRef<HTMLDivElement>(null)
  if (!loading && (!items || items.length === 0)) return null
  const scroll = (dir: number) => {
    const el = track.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' })
  }
  return (
    <section className="row">
      <div className="row-head">
        <h2 className="row-title">{title}</h2>
        {more && <Link className="row-more" to={more}>Tout voir ›</Link>}
      </div>
      <button className="row-arrow left" onClick={() => scroll(-1)} aria-label="Précédent"><ChevronLeft /></button>
      <div className={`row-track ${shape}`} ref={track}>
        {loading && !items
          ? Array.from({ length: 8 }, (_, i) => <CardSkeleton key={i} shape={shape} />)
          : items!.map((it) => <Card key={it.Id} item={it} shape={shape} play={play} />)}
      </div>
      <button className="row-arrow right" onClick={() => scroll(1)} aria-label="Suivant"><ChevronRight /></button>
    </section>
  )
}
