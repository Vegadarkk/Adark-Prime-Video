import { useEffect, useState } from 'react'
import type { BaseItem } from '../api/types'
import { useApi } from '../state/auth'
import { useViews } from '../lib/hooks'
import { Hero } from '../components/Hero'
import { Row } from '../components/Row'

interface RowData { key: string; title: string; items: BaseItem[]; shape?: 'poster' | 'landscape'; play?: boolean; more?: string }

export function Home() {
  const api = useApi()
  const views = useViews()
  const [hero, setHero] = useState<BaseItem[] | null>(null)
  const [rows, setRows] = useState<RowData[] | null>(null)

  useEffect(() => {
    if (!views) return
    let alive = true
    const safe = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback)
    const empty = { Items: [], TotalRecordCount: 0 }
    ;(async () => {
      const [heroRes, resume, nextUp, fav, top, genres, ...latest] = await Promise.all([
        safe(api.items({ includeItemTypes: ['Movie', 'Series'], imageTypes: ['Backdrop'], sortBy: 'Random', limit: 7 }), empty),
        safe(api.resume(), empty),
        safe(api.nextUp(), empty),
        safe(api.items({ includeItemTypes: ['Movie', 'Series'], filters: 'IsFavorite', sortBy: 'DateCreated', sortOrder: 'Descending', limit: 30 }), empty),
        safe(api.items({ includeItemTypes: ['Movie', 'Series'], sortBy: 'CommunityRating', sortOrder: 'Descending', minCommunityRating: 6, limit: 24 }), empty),
        safe(api.genres(), empty),
        ...views.map((v) => safe(api.latest(v.Id), [] as BaseItem[])),
      ])
      if (!alive) return
      // Quelques rangées par genre, choisies parmi les plus fournis.
      const picked = genres.Items.slice().sort(() => Math.random() - 0.5).slice(0, 4)
      const genreRows = await Promise.all(picked.map((g) =>
        safe(api.items({ includeItemTypes: ['Movie', 'Series'], genreIds: g.Id, sortBy: 'Random', limit: 24 }), empty)
          .then((r) => ({ key: `g-${g.Id}`, title: g.Name, items: r.Items }))))
      if (!alive) return
      const list: RowData[] = [
        { key: 'resume', title: 'Reprendre la lecture', items: resume.Items, shape: 'landscape', play: true },
        { key: 'next', title: 'Prochains épisodes', items: nextUp.Items, shape: 'landscape', play: true },
        ...views.map((v, i) => ({ key: `l-${v.Id}`, title: `Nouveautés · ${v.Name}`, items: latest[i] as BaseItem[], more: `/library/${v.Id}` })),
        { key: 'fav', title: 'Ma liste', items: fav.Items, more: '/ma-liste' },
        { key: 'top', title: 'Les mieux notés', items: top.Items },
        ...genreRows.filter((r) => r.items.length >= 3),
      ]
      setHero(heroRes.Items.length ? heroRes.Items : top.Items.slice(0, 5))
      setRows(list)
    })()
    return () => { alive = false }
  }, [api, views])

  const empty = rows && rows.every((r) => !r.items.length)

  return (
    <main className="page">
      {hero && hero.length > 0 ? <Hero items={hero} /> : !rows && <div className="hero skeleton" style={{ borderRadius: 0 }} />}
      <div className={`rows ${rows && !hero?.length ? 'no-hero' : ''}`}>
        {!rows && Array.from({ length: 3 }, (_, i) => <Row key={i} title=" " loading />)}
        {rows?.map((r) => <Row key={r.key} title={r.title} items={r.items} shape={r.shape} play={r.play} more={r.more} />)}
        {empty && (
          <div className="empty">
            <h3>La bibliothèque est encore vide</h3>
            <p>Ajoutez des films ou des séries dans les dossiers du serveur, puis lancez une analyse depuis l'administration.</p>
          </div>
        )}
      </div>
    </main>
  )
}
