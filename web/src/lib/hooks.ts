import { useCallback, useEffect, useState } from 'react'
import type { BaseItem } from '../api/types'
import { useApi, useAuth } from '../state/auth'

const viewsCache = new Map<string, BaseItem[]>()

/** Bibliothèques visibles par le profil (Films, Séries, Animés…), mises en cache par profil. */
export function useViews() {
  const api = useApi()
  const { current } = useAuth()
  const key = current?.userId ?? ''
  const [views, setViews] = useState<BaseItem[] | null>(() => viewsCache.get(key) ?? null)
  useEffect(() => {
    if (!key) return
    let alive = true
    api.views().then((r) => {
      const list = r.Items.filter((v) => ['movies', 'tvshows', 'homevideos', 'mixed', undefined].includes(v.CollectionType) && v.Type === 'CollectionFolder')
      // Ordre d'affichage : Films, Séries, Animés, puis le reste.
      const rank = (v: BaseItem) => ({ film: 0, tv: 1, sparkle: 2, grid: 3 })[viewIcon(v)]
      list.sort((a, b) => rank(a) - rank(b) || a.Name.localeCompare(b.Name, 'fr'))
      viewsCache.set(key, list)
      if (alive) setViews(list)
    }).catch(() => {})
    return () => { alive = false }
  }, [api, key])
  return views
}

/** « Ma liste » : favori Jellyfin, avec mise à jour immédiate de l'interface. */
export function useFavorite(item: BaseItem | null | undefined) {
  const api = useApi()
  const [fav, setFav] = useState(!!item?.UserData?.IsFavorite)
  useEffect(() => setFav(!!item?.UserData?.IsFavorite), [item?.Id, item?.UserData?.IsFavorite])
  const toggle = useCallback(async () => {
    if (!item) return
    const next = !fav
    setFav(next)
    try { await api.setFavorite(item.Id, next) } catch { setFav(!next) }
  }, [api, item, fav])
  return [fav, toggle] as const
}

export function useScrolled(threshold = 30) {
  const [scrolled, setScrolled] = useState(() => window.scrollY > threshold)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > threshold)
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [threshold])
  return scrolled
}

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/** Message bref en bas d'écran. */
export function useToast() {
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 3200)
    return () => clearTimeout(t)
  }, [msg])
  return [msg, setMsg] as const
}

export function viewIcon(v: BaseItem): 'film' | 'tv' | 'sparkle' | 'grid' {
  const n = v.Name.toLowerCase()
  if (/anim|manga/.test(n)) return 'sparkle'
  if (v.CollectionType === 'movies') return 'film'
  if (v.CollectionType === 'tvshows') return 'tv'
  return 'grid'
}
