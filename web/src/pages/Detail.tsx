import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { BaseItem } from '../api/types'
import { useApi } from '../state/auth'
import { useAsync } from '../lib/useAsync'
import { useFavorite } from '../lib/hooks'
import { backdropUrl, logoUrl, landscapeUrl } from '../lib/images'
import { episodeLabel, progressPct, remaining, runtime } from '../lib/format'
import { Meta } from '../components/Hero'
import { Row } from '../components/Row'
import { Check, Eye, Play, Plus, Film } from '../components/Icons'

function Episodes({ series, seasons, playId }: { series: BaseItem; seasons: BaseItem[]; playId?: string }) {
  const api = useApi()
  const nav = useNavigate()
  const initial = seasons.find((s) => s.UserData?.UnplayedItemCount && !s.UserData?.Played)?.Id ?? seasons[0]?.Id
  const [season, setSeason] = useState(initial)
  const eps = useAsync(() => api.episodes(series.Id, season), [series.Id, season])
  if (!seasons.length) return null
  return (
    <section className="section">
      <h2 className="section-title">
        Épisodes
        {seasons.length > 1 && (
          <select className="select" value={season} onChange={(e) => setSeason(e.target.value)} aria-label="Saison">
            {seasons.map((s) => <option key={s.Id} value={s.Id}>{s.Name}</option>)}
          </select>
        )}
      </h2>
      <div className="episodes">
        {eps.loading && !eps.data && Array.from({ length: 3 }, (_, i) => <div key={i} className="skeleton" style={{ height: 120 }} />)}
        {eps.data?.Items.map((ep) => {
          const img = landscapeUrl(api, ep, 520)
          const pct = progressPct(ep)
          return (
            <button key={ep.Id} className="episode" onClick={() => nav(`/watch/${ep.Id}`)} style={ep.Id === playId ? { background: 'var(--surface)' } : undefined}>
              <span className="num">{ep.IndexNumber ?? ''}</span>
              <span className="thumb">
                {img && <img src={img} alt="" loading="lazy" />}
                <span className="card-play"><span><Play /></span></span>
                {pct > 0 && pct < 100 && <span className="card-progress"><i style={{ width: `${pct}%` }} /></span>}
                {ep.UserData?.Played && <span className="card-watched"><Check /></span>}
              </span>
              <span>
                <h4>{ep.Name}<span>{runtime(ep.RunTimeTicks)}</span></h4>
                <p>{ep.Overview ?? ''}</p>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export function Detail() {
  const { id = '' } = useParams()
  const api = useApi()
  const nav = useNavigate()
  const { data: item, error, reload } = useAsync(() => api.item(id), [id])
  const [fav, toggleFav] = useFavorite(item)
  const [played, setPlayed] = useState(false)
  const [extra, setExtra] = useState<{ seasons: BaseItem[]; next?: BaseItem; similar: BaseItem[] } | null>(null)

  useEffect(() => { window.scrollTo(0, 0) }, [id])
  useEffect(() => setPlayed(!!item?.UserData?.Played), [item])
  useEffect(() => {
    if (!item) return
    let alive = true
    setExtra(null)
    ;(async () => {
      const similar = api.similar(item.Id).then((r) => r.Items).catch(() => [])
      if (item.Type === 'Series') {
        const [seasons, next, sim] = await Promise.all([
          api.seasons(item.Id).then((r) => r.Items).catch(() => []),
          api.nextUp(1, item.Id).then((r) => r.Items[0]).catch(() => undefined),
          similar,
        ])
        let first = next
        if (!first && seasons[0]) first = (await api.episodes(item.Id, seasons[0].Id).catch(() => null))?.Items[0]
        if (alive) setExtra({ seasons, next: first, similar: sim })
      } else if (alive) setExtra({ seasons: [], similar: await similar })
    })()
    return () => { alive = false }
  }, [api, item])

  if (error) return <main className="page"><div className="empty" style={{ paddingTop: 160 }}><h3>Titre introuvable</h3><p>Il a peut-être été retiré de la bibliothèque.</p></div></main>
  if (!item) return <main className="page"><div className="detail-bg skeleton" style={{ borderRadius: 0 }} /></main>

  const bg = backdropUrl(api, item, 1920)
  const logo = logoUrl(api, item)
  const isSeries = item.Type === 'Series'
  const target = isSeries ? extra?.next : item
  const pct = target ? progressPct(target) : 0
  const resumable = !!target && (target.UserData?.PlaybackPositionTicks ?? 0) > 0
  const directors = item.People?.filter((p) => p.Type === 'Director').map((p) => p.Name) ?? []
  const cast = item.People?.filter((p) => p.Type === 'Actor').slice(0, 20) ?? []
  const trailer = item.RemoteTrailers?.[0]?.Url

  const togglePlayed = async () => {
    const next = !played
    setPlayed(next)
    try { await api.setPlayed(item.Id, next); reload() } catch { setPlayed(!next) }
  }

  return (
    <main className="page detail">
      <div className="detail-bg">{bg && <img src={bg} alt="" />}</div>
      <div className="detail-main">
        {logo ? <img className="logo-img" src={logo} alt={item.Name} /> : <h1 className="hero-title">{item.Name}</h1>}
        {item.Taglines?.[0] && <p className="detail-tagline">{item.Taglines[0]}</p>}
        <Meta item={item} />
        <p className="detail-overview">{item.Overview || 'Pas encore de résumé pour ce titre.'}</p>
        {resumable && target && (
          <div className="resume-bar">
            <div className="track"><i style={{ width: `${pct}%` }} /></div>
            <span>{isSeries ? `${episodeLabel(target)} · ` : ''}{remaining(target)}</span>
          </div>
        )}
        <div className="detail-actions">
          <button className="btn btn-primary" disabled={!target} onClick={() => target && nav(`/watch/${target.Id}`)}>
            <Play /> {resumable ? 'Reprendre' : isSeries && target ? `Lecture ${episodeLabel(target)}` : 'Lecture'}
          </button>
          {trailer && <a className="btn btn-ghost" href={trailer} target="_blank" rel="noreferrer"><Film /> Bande-annonce</a>}
          <button className={`btn btn-icon ${fav ? 'active' : ''}`} onClick={toggleFav} title={fav ? 'Dans Ma liste' : 'Ajouter à Ma liste'} aria-label="Ma liste">
            {fav ? <Check /> : <Plus />}
          </button>
          <button className={`btn btn-icon ${played ? 'active' : ''}`} onClick={togglePlayed} title={played ? 'Marquer comme non vu' : 'Marquer comme vu'} aria-label="Vu">
            <Eye />
          </button>
        </div>
        <dl className="detail-facts">
          {!!item.Genres?.length && <><dt>Genres</dt><dd>{item.Genres.join(', ')}</dd></>}
          {directors.length > 0 && <><dt>Réalisation</dt><dd>{directors.join(', ')}</dd></>}
          {cast.length > 0 && <><dt>Avec</dt><dd>{cast.slice(0, 4).map((p) => p.Name).join(', ')}</dd></>}
          {!!item.Studios?.length && <><dt>{isSeries ? 'Diffusion' : 'Studio'}</dt><dd>{item.Studios.slice(0, 3).map((s) => s.Name).join(', ')}</dd></>}
        </dl>
      </div>

      {isSeries && extra && <Episodes series={item} seasons={extra.seasons} playId={extra.next?.Id} />}

      {cast.length > 0 && (
        <section className="section">
          <h2 className="section-title">Distribution</h2>
          <div className="cast">
            {cast.map((p) => (
              <div key={p.Id} className="cast-item">
                <div className="ph">{p.PrimaryImageTag ? <img loading="lazy" src={api.image(p.Id, 'Primary', { tag: p.PrimaryImageTag, maxWidth: 220 })} alt="" /> : p.Name.slice(0, 1)}</div>
                <b>{p.Name}</b>
                {p.Role && <small>{p.Role}</small>}
              </div>
            ))}
          </div>
        </section>
      )}

      <div style={{ position: 'relative', zIndex: 2, paddingBottom: 40 }}>
        <Row title="Titres similaires" items={extra?.similar} />
      </div>
    </main>
  )
}
