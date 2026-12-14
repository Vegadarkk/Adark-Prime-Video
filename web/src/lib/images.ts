import type { Api } from '../api/client'
import type { BaseItem } from '../api/types'

export function backdropUrl(api: Api, item: BaseItem, maxWidth = 1920): string | null {
  if (item.BackdropImageTags?.length) return api.image(item.Id, 'Backdrop', { tag: item.BackdropImageTags[0], maxWidth, index: 0 })
  if (item.ParentBackdropItemId && item.ParentBackdropImageTags?.length)
    return api.image(item.ParentBackdropItemId, 'Backdrop', { tag: item.ParentBackdropImageTags[0], maxWidth, index: 0 })
  if (item.ImageTags?.Thumb) return api.image(item.Id, 'Thumb', { tag: item.ImageTags.Thumb, maxWidth })
  return null
}

export function logoUrl(api: Api, item: BaseItem, maxWidth = 700): string | null {
  if (item.ImageTags?.Logo) return api.image(item.Id, 'Logo', { tag: item.ImageTags.Logo, maxWidth })
  if (item.ParentLogoItemId && item.ParentLogoImageTag) return api.image(item.ParentLogoItemId, 'Logo', { tag: item.ParentLogoImageTag, maxWidth })
  return null
}

export function posterUrl(api: Api, item: BaseItem, maxWidth = 400): string | null {
  if (item.Type === 'Episode' && item.SeriesId && item.SeriesPrimaryImageTag)
    return api.image(item.SeriesId, 'Primary', { tag: item.SeriesPrimaryImageTag, maxWidth })
  if (item.ImageTags?.Primary) return api.image(item.Id, 'Primary', { tag: item.ImageTags.Primary, maxWidth })
  return null
}

/** Image paysage (16:9) : vignette d'épisode, sinon Thumb, sinon fond. */
export function landscapeUrl(api: Api, item: BaseItem, maxWidth = 640): string | null {
  if (item.Type === 'Episode' && item.ImageTags?.Primary) return api.image(item.Id, 'Primary', { tag: item.ImageTags.Primary, maxWidth })
  if (item.ImageTags?.Thumb) return api.image(item.Id, 'Thumb', { tag: item.ImageTags.Thumb, maxWidth })
  if (item.ParentThumbItemId && item.ParentThumbImageTag) return api.image(item.ParentThumbItemId, 'Thumb', { tag: item.ParentThumbImageTag, maxWidth })
  return backdropUrl(api, item, maxWidth)
}

/** Titre principal à afficher (la série pour un épisode). */
export function displayTitle(item: BaseItem): string {
  return item.Type === 'Episode' ? item.SeriesName ?? item.Name : item.Name
}

/** Id de la fiche à ouvrir (la série pour un épisode). */
export function detailId(item: BaseItem): string {
  return item.Type === 'Episode' && item.SeriesId ? item.SeriesId : item.Id
}
