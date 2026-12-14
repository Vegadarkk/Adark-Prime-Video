import Ionicons from '@expo/vector-icons/Ionicons';
import { type ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { ContinueCard, PosterCard, RankedCard } from './cards';
import { PressableScale } from './pressable-scale';
import { Skeleton } from './skeleton';
import type { BaseItem } from '@/lib/types';
import { colors, gutter, type } from '@/theme';

interface RowProps {
  title: string;
  items: BaseItem[] | undefined;
  loading?: boolean;
  variant?: 'poster' | 'continue' | 'ranked';
  onSeeAll?: () => void;
}

/** Rangée horizontale titrée, façon catalogue. */
export function Row({ title, items, loading, variant = 'poster', onSeeAll }: RowProps) {
  if (!loading && (!items || items.length === 0)) return null;
  const posterW = variant === 'ranked' ? 104 : 112;
  const renderItem = ({ item, index }: { item: BaseItem; index: number }): ReactElement => {
    if (variant === 'continue') return <ContinueCard item={item} />;
    if (variant === 'ranked') return <RankedCard item={item} rank={index + 1} width={posterW} />;
    return <PosterCard item={item} width={posterW} />;
  };

  return (
    <Animated.View entering={FadeIn.duration(450)} style={styles.section}>
      <PressableScale onPress={onSeeAll} disabled={!onSeeAll} style={styles.header} scaleTo={0.98} haptic={!!onSeeAll}>
        <Text style={[type.h3, { color: colors.text }]}>{title}</Text>
        {onSeeAll ? <Ionicons name="chevron-forward" size={18} color={colors.textDim} /> : null}
      </PressableScale>
      {loading && !items ? (
        <View style={styles.skeletonRow}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton
              key={i}
              style={
                variant === 'continue'
                  ? { width: 248, height: 140, borderRadius: 10 }
                  : { width: posterW, height: posterW * 1.5, borderRadius: 10 }
              }
            />
          ))}
        </View>
      ) : (
        <FlatList
          horizontal
          data={variant === 'ranked' ? items?.slice(0, 10) : items}
          keyExtractor={(i) => i.Id}
          renderItem={renderItem}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: gutter, gap: variant === 'ranked' ? 4 : 10 }}
          initialNumToRender={5}
          windowSize={5}
          removeClippedSubviews
          decelerationRate="fast"
        />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 26 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: gutter, marginBottom: 10, alignSelf: 'flex-start' },
  skeletonRow: { flexDirection: 'row', gap: 10, paddingHorizontal: gutter, overflow: 'hidden' },
});
