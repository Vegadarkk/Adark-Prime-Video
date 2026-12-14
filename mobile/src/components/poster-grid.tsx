import { type ReactElement } from 'react';
import { FlatList, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { PosterCard } from './cards';
import { Skeleton } from './skeleton';
import type { BaseItem } from '@/lib/types';
import { gutter } from '@/theme';

export function useGridColumns() {
  const { width } = useWindowDimensions();
  const cols = width >= 1000 ? 6 : width >= 700 ? 5 : 3;
  const gap = 10;
  const itemW = (width - gutter * 2 - gap * (cols - 1)) / cols;
  return { cols, gap, itemW };
}

/** Grille d'affiches qui s'adapte au téléphone, à la tablette et au paysage. */
export function PosterGrid({
  items,
  loading,
  header,
  footer,
  onEndReached,
  contentTop = 0,
  contentBottom = 0,
  showTitles,
  onScroll,
}: {
  items: BaseItem[] | undefined;
  loading?: boolean;
  header?: ReactElement | null;
  footer?: ReactElement | null;
  onEndReached?: () => void;
  contentTop?: number;
  contentBottom?: number;
  showTitles?: boolean;
  onScroll?: (y: number) => void;
}) {
  const { cols, gap, itemW } = useGridColumns();
  if (loading && !items) {
    return (
      <View style={{ paddingTop: contentTop, paddingHorizontal: gutter }}>
        {header}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
          {Array.from({ length: cols * 4 }).map((_, i) => (
            <Skeleton key={i} style={{ width: itemW, height: itemW * 1.5, borderRadius: 10 }} />
          ))}
        </View>
      </View>
    );
  }
  return (
    <FlatList
      key={cols}
      data={items}
      numColumns={cols}
      keyExtractor={(i) => i.Id}
      columnWrapperStyle={{ gap }}
      contentContainerStyle={{ paddingHorizontal: gutter, gap: showTitles ? 16 : gap, paddingTop: contentTop, paddingBottom: contentBottom }}
      renderItem={({ item, index }) => (
        <Animated.View entering={index < 24 ? FadeIn.delay((index % 12) * 30).duration(350) : undefined}>
          <PosterCard item={item} width={itemW} showTitle={showTitles} />
        </Animated.View>
      )}
      ListHeaderComponent={header ?? undefined}
      ListFooterComponent={footer ?? undefined}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.6}
      showsVerticalScrollIndicator={false}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      onScroll={onScroll ? (e) => onScroll(e.nativeEvent.contentOffset.y) : undefined}
      scrollEventThrottle={16}
      removeClippedSubviews
    />
  );
}
