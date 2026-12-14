import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import type { BaseItem } from '../api/types'
import { useApi } from '../state/auth'
import { useAsync } from '../lib/useAsync'
import { Card, CardSkeleton } from '../components/Card'

const SORTS = [
  { id: 'DateCreated', label: 'Ajoutés récemment', order: 'Descending' },
  { id: 'SortName', label: 'Titre (A → Z)', order: 'Ascending' },
  { id: 'PremiereDate,ProductionYear', label: 'Plus récents', order: 'Descending' },
  { id: 'CommunityRating', label: 'Mieux notés', order: 'Descending' },
  { id: 'Random', label: 'Au hasard', order: 'Ascending' },
] as const
const PAGE = 60

/** Une bibliothèque (Films, Séries, Animés…) en grille, avec filtres et chargement continu. */
export function Library() {
  const { id = '' } = useParams()
  const api = useApi()
  const view = useAsync(() => api.item(id), [id])
  const genres = useAsync(() => api.genres(id), [id])
  const [sort, setSort] = useState<(typeof SORTS)[number]>(SORTS[0])
  const [genre, setGenre] = useState<string | null>(null)
  const [unwatched, setUnwatched] = useState(false)
  const [items, setItems] = useState<BaseItem[] | null>(null)
  const [total, setTotal] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const sentinel = useRef<HTMLDivElement>(null)

  const type = view.data?.CollectionType === 'movies' ? ['Movie'] : view.data?.CollectionType === 'tvshows' ? ['Series'] : ['Movie', 'Series', 'Video']
  const query = (start: number) => api.items({
    parentId: id, includeItemTypes: type, sortBy: sort.id, sortOrder: sort.order, startIndex: start, limit: PAGE,
    genreIds: genre ?? undefined, filters: unwatched ? 'IsUnplayed' : undefined,
  })

  useEffect(() => {
    if (!view.data) return
    let alive = true
    setItems(null)
    query(0).then((r) => { if (alive) { setItems(r.Items); setTotal(r.TotalRecordCount) } }).catch(() => alive && setItems([]))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, id, view.data, sort, genre, unwatched])

  useEffect(() => {
    const el = sentinel.current
    if (!el || !items || items.length >= total) return
    const io = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting || loadingMore) return
      setLoadingMore(true)
      try {
        const r = await query(items.length)
        setItems((cur) => [...(cur ?? []), ...r.Items])
      } finally { setLoadingMore(false) }
    }, { rootMargin: '800px' })
    io.observe(el)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, total, loadingMore])

  return (
    <main className="page">
      <div className="page-head">
        <h1 className="page-title">{view.data?.Name ?? ' '}</h1>
        {items && <span style={{ color: 'var(--text-3)', paddingBottom: 8 }}>{total} titre{total > 1 ? 's' : ''}</span>}
      </div>
      <div className="filters">
        <select className="select" value={sort.id} onChange={(e) => setSort(SORTS.find((s) => s.id === e.target.value)!)} aria-label="Trier">
          {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        <button className={`chip ${unwatched ? 'on' : ''}`} onClick={() => setUnwatched((u) => !u)}>Non vus</button>
        <div className="chips">
          <button className={`chip ${!genre ? 'on' : ''}`} onClick={() => setGenre(null)}>Tous les genres</button>
          {genres.data?.Items.map((g) => (
            <button key={g.Id} className={`chip ${genre === g.Id ? 'on' : ''}`} onClick={() => setGenre(genre === g.Id ? null : g.Id)}>{g.Name}</button>
          ))}
        </div>
      </div>
      <div className="grid">
        {!items && Array.from({ length: 18 }, (_, i) => <CardSkeleton key={i} />)}
        {items?.map((it) => <Card key={it.Id} item={it} />)}
      </div>
      {items && items.length === 0 && <div className="empty"><h3>Aucun titre</h3><p>Aucun titre ne correspond à ces filtres.</p></div>}
      <div ref={sentinel} style={{ height: 1 }} />
    </main>
  )
}
