import { Image, type ImageContentFit } from 'expo-image';
import { type StyleProp, type ImageStyle } from 'react-native';

import type { ImageRef } from '@/lib/images';

interface Props {
  source: ImageRef | null | undefined;
  style?: StyleProp<ImageStyle>;
  contentFit?: ImageContentFit;
  contentPosition?: 'center' | 'top' | 'bottom' | 'left' | 'right' | 'top center';
  transition?: number;
  priority?: 'low' | 'normal' | 'high';
  recyclingKey?: string;
}

/** Image réseau avec aperçu flou (BlurHash) et apparition en fondu, mise en cache disque. */
export function SmartImage({ source, style, contentFit = 'cover', contentPosition, transition = 320, priority, recyclingKey }: Props) {
  return (
    <Image
      source={source ? { uri: source.uri } : null}
      placeholder={source?.blurhash ? { blurhash: source.blurhash } : undefined}
      placeholderContentFit="cover"
      style={style}
      contentFit={contentFit}
      contentPosition={contentPosition}
      transition={transition}
      cachePolicy="memory-disk"
      priority={priority}
      recyclingKey={recyclingKey}
    />
  );
}
