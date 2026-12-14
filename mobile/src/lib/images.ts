import { PixelRatio } from 'react-native';

import type { JellyfinClient } from './jellyfin';
import type { BaseItem } from './types';

export interface ImageRef {
  uri: string;
  blurhash?: string;
}

const px = (dp: number) => Math.min(1920, PixelRatio.getPixelSizeForLayoutSize(dp));

function hash(item: BaseItem, type: string, tag?: string): string | undefined {
  const map = item.ImageBlurHashes?.[type];
  if (!map) return undefined;
  return (tag && map[tag]) || Object.values(map)[0];
}

/** Affiche verticale (2:3). Pour un épisode : l'affiche de la série. */
export function posterImage(c: JellyfinClient, item: BaseItem, width: number): ImageRef | null {
  if (item.Type === 'Episode' && item.SeriesId && item.SeriesPrimaryImageTag) {
    return { uri: c.imageUrl(item.SeriesId, 'Primary', { tag: item.SeriesPrimaryImageTag, width: px(width) }) };
  }
  const tag = item.ImageTags?.Primary;
  if (!tag) return null;
  return { uri: c.imageUrl(item.Id, 'Primary', { tag, width: px(width) }), blurhash: hash(item, 'Primary', tag) };
}

/** Grande image de fond (16:9). */
export function backdropImage(c: JellyfinClient, item: BaseItem, width: number): ImageRef | null {
  const tag = item.BackdropImageTags?.[0];
  if (tag) {
    return {
      uri: c.imageUrl(item.Id, 'Backdrop', { tag, width: px(width), index: 0, quality: 85 }),
      blurhash: hash(item, 'Backdrop', tag),
    };
  }
  const ptag = item.ParentBackdropImageTags?.[0];
  if (ptag && item.ParentBackdropItemId) {
    return {
      uri: c.imageUrl(item.ParentBackdropItemId, 'Backdrop', { tag: ptag, width: px(width), index: 0, quality: 85 }),
      blurhash: hash(item, 'Backdrop', ptag),
    };
  }
  return null;
}

/** Vignette paysage (cartes « Reprendre », épisodes). */
export function thumbImage(c: JellyfinClient, item: BaseItem, width: number): ImageRef | null {
  if (item.Type === 'Episode' && item.ImageTags?.Primary) {
    const tag = item.ImageTags.Primary;
    return { uri: c.imageUrl(item.Id, 'Primary', { tag, width: px(width) }), blurhash: hash(item, 'Primary', tag) };
  }
  const thumb = item.ImageTags?.Thumb;
  if (thumb) return { uri: c.imageUrl(item.Id, 'Thumb', { tag: thumb, width: px(width) }), blurhash: hash(item, 'Thumb', thumb) };
  if (item.ParentThumbItemId && item.ParentThumbImageTag) {
    return { uri: c.imageUrl(item.ParentThumbItemId, 'Thumb', { tag: item.ParentThumbImageTag, width: px(width) }) };
  }
  return backdropImage(c, item, width);
}

/** Logo du titre (texte détouré), ou celui de la série. */
export function logoImage(c: JellyfinClient, item: BaseItem, width: number): ImageRef | null {
  const tag = item.ImageTags?.Logo;
  if (tag) return { uri: c.imageUrl(item.Id, 'Logo', { tag, width: px(width), quality: 90 }) };
  if (item.ParentLogoItemId && item.ParentLogoImageTag) {
    return { uri: c.imageUrl(item.ParentLogoItemId, 'Logo', { tag: item.ParentLogoImageTag, width: px(width) }) };
  }
  return null;
}
