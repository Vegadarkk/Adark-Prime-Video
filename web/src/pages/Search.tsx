import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { BaseItem } from '../api/types'
import { useApi } from '../state/auth'
import { useDebounced } from '../lib/hooks'
import { Card } from '../components/Card'
import { Row } from '../components/Row'
import { Search as SearchIcon } from '../components/Icons'

export function Search() {
  const api = useApi()
  const [params, setParams] = useSearchParams()
  const [term, setTerm] = useState(params.get('q') ?? '')
  const q = useDebounced(term.trim(), 280)
  const [res, setRes] = useState<{ titles: BaseItem[]; episodes: BaseItem[] } | null>(null)
  const [suggest, setSuggest] = useState<BaseItem[] | null>(null)

  useEffect(() => {
    api.items({ includeItemTypes: ['Movie', 'Series'], sortBy: 'Random', limit: 18 }).then((r) => setSuggest(r.Items)).catch(() => {})
  }, [api])

  useEffect(() => {
    setParams(q ? { q } : {}, { replace: true })
    if (q.length < 2) { setRes(null); return }
    const ctrl = new AbortController()
    Promise.all([
      api.items({ searchTerm: q, includeItemTypes: ['Movie', 'Series'], limit: 60 }, ctrl.signal),
      api.items({ searchTerm: q, includeItemTypes: ['Episode'], limit: 20 }, ctrl.signal),
    ]).then(([t, e]) => setRes({ titles: t.Items, episodes: e.Items })).catch(() => {})
    return () => ctrl.abort()
  }, [api, q, setParams])

  return (
    <main className="page">
      <div className="page-head" style={{ display: 'block' }}>
        <label style={{ position: 'relative', display: 'block', maxWidth: 760 }}>
          <SearchIcon style={{ position: 'absolute', left: 20, top: 19, width: 26, height: 26, color: 'var(--text-3)' }} />
          <input className="input" autoFocus placeholder="Titres, genres, personnes…" value={term} onChange={(e) => setTerm(e.target.value)}
            style={{ height: 64, fontSize: 20, paddingLeft: 60, borderRadius: 16 }} aria-label="Rechercher" />
        </label>
      </div>
      {res ? (
        res.titles.length || res.episodes.length ? (
          <>
            <div className="grid">{res.titles.map((it) => <Card key={it.Id} item={it} />)}</div>
            <Row title="Épisodes" items={res.episodes} shape="landscape" play />
          </>
        ) : (
          <div className="empty"><SearchIcon /><h3>Aucun résultat pour « {q} »</h3><p>Essayez un autre titre ou un mot plus court.</p></div>
        )
      ) : (
        <>
          <div className="row-head" style={{ marginTop: 10 }}><h2 className="row-title">À découvrir</h2></div>
          <div className="grid">{suggest?.map((it) => <Card key={it.Id} item={it} />)}</div>
        </>
      )}
    </main>
  )
}
