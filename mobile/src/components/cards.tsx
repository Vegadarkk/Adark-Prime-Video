import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from './pressable-scale';
import { SmartImage } from './smart-image';
import { episodeCode, isNew, progressOf, remainingLabel } from '@/lib/format';
import { posterImage, thumbImage } from '@/lib/images';
import { useClient } from '@/lib/session';
import type { BaseItem } from '@/lib/types';
import { brandGradient, colors, fonts, radius } from '@/theme';

export function openItem(item: BaseItem) {
  // Un épisode ouvre la fiche de sa série (comme les grandes plateformes).
  const id = item.Type === 'Episode' && item.SeriesId ? item.SeriesId : item.Id;
  router.push({ pathname: '/item/[id]', params: { id } });
}

export function playItem(item: BaseItem, opts: { fromStart?: boolean } = {}) {
  router.push({ pathname: '/player/[id]', params: { id: item.Id, ...(opts.fromStart ? { start: '0' } : {}) } });
}

export function ProgressBar({ value, style }: { value: number; style?: object }) {
  return (
    <View style={[styles.track, style]}>
      <LinearGradient
        colors={brandGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ width: `${Math.max(3, Math.round(value * 100))}%`, height: '100%', borderRadius: 2 }}
      />
    </View>
  );
}

function Badge({ label, tone = 'brand' }: { label: string; tone?: 'brand' | 'dark' }) {
  return (
    <View style={[styles.badge, tone === 'dark' && { backgroundColor: 'rgba(6,7,11,0.78)' }]}>
      {tone === 'brand' ? (
        <LinearGradient colors={brandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      ) : null}
      <Text style={styles.badgeText}>{label}</Text>
    </View>
  );
}

/** Affiche verticale 2:3. */
export const PosterCard = memo(function PosterCard({
  item,
  width = 112,
  showTitle = false,
}: {
  item: BaseItem;
  width?: number;
  showTitle?: boolean;
}) {
  const c = useClient();
  const img = posterImage(c, item, width);
  const progress = progressOf(item);
  const unplayed = item.UserData?.UnplayedItemCount;
  const fresh = item.Type === 'Series' && isNew(item, 10) && !!unplayed;
  return (
    <PressableScale onPress={() => openItem(item)} style={{ width }} accessibilityLabel={item.Name}>
      <View style={[styles.poster, { width, height: width * 1.5 }]}>
        {img ? (
          <SmartImage source={img} style={StyleSheet.absoluteFill} recyclingKey={item.Id} />
        ) : (
          <View style={styles.fallback}>
            <Text style={styles.fallbackText} numberOfLines={3}>
              {item.Name}
            </Text>
          </View>
        )}
        {fresh ? <Badge label="NOUVEAUX ÉPISODES" /> : null}
        {item.UserData?.Played && item.Type !== 'Series' ? (
          <View style={styles.check}>
            <Ionicons name="checkmark" size={12} color="#fff" />
          </View>
        ) : null}
        {progress > 0.01 && progress < 0.98 ? <ProgressBar value={progress} style={styles.cardProgress} /> : null}
      </View>
      {showTitle ? (
        <Text style={styles.title} numberOfLines={1}>
          {item.Name}
        </Text>
      ) : null}
    </PressableScale>
  );
});

/** Carte paysage 16:9 pour « Reprendre » et « À suivre » : un toucher relance la lecture. */
export const ContinueCard = memo(function ContinueCard({ item, width = 248 }: { item: BaseItem; width?: number }) {
  const c = useClient();
  const img = thumbImage(c, item, width);
  const progress = progressOf(item);
  const isEp = item.Type === 'Episode';
  const subtitle = isEp ? `${episodeCode(item)} · ${item.Name}` : remainingLabel(item);
  return (
    <View style={{ width }}>
      <PressableScale onPress={() => playItem(item)} accessibilityLabel={`Reprendre ${item.SeriesName ?? item.Name}`}>
        <View style={[styles.thumb, { width, height: (width * 9) / 16 }]}>
          <SmartImage source={img} style={StyleSheet.absoluteFill} recyclingKey={item.Id} />
          <LinearGradient colors={['transparent', 'rgba(6,7,11,0.85)']} style={styles.thumbShade} />
          <View style={styles.playBubble}>
            <Ionicons name="play" size={20} color="#fff" style={{ marginLeft: 2 }} />
          </View>
          {progress > 0 ? <ProgressBar value={progress} style={styles.thumbProgress} /> : null}
        </View>
      </PressableScale>
      <PressableScale onPress={() => openItem(item)} style={styles.thumbMeta} scaleTo={0.98}>
        <View style={{ flex: 1 }}>
          <Text style={styles.thumbTitle} numberOfLines={1}>
            {isEp ? item.SeriesName : item.Name}
          </Text>
          {subtitle ? (
            <Text style={styles.thumbSub} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <Ionicons name="information-circle-outline" size={22} color={colors.textDim} />
      </PressableScale>
    </View>
  );
});

/** Grande carte « Top » numérotée (rangée des récents). */
export const RankedCard = memo(function RankedCard({ item, rank, width = 112 }: { item: BaseItem; rank: number; width?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      <Text style={styles.rank}>{rank}</Text>
      <View style={{ marginLeft: -18 }}>
        <PosterCard item={item} width={width} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  poster: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surface },
  fallback: { flex: 1, padding: 10, justifyContent: 'flex-end', backgroundColor: colors.surfaceHover },
  fallbackText: { fontFamily: fonts.bold, color: colors.text, fontSize: 14 },
  title: { marginTop: 6, fontFamily: fonts.medium, fontSize: 12, color: colors.textDim },
  track: { height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' },
  cardProgress: { position: 'absolute', left: 6, right: 6, bottom: 6 },
  badge: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingVertical: 3,
    alignItems: 'center',
    overflow: 'hidden',
  },
  badgeText: { fontFamily: fonts.extrabold, fontSize: 8.5, letterSpacing: 0.7, color: '#fff' },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(6,7,11,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surface },
  thumbShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  thumbProgress: { position: 'absolute', left: 10, right: 10, bottom: 10 },
  playBubble: {
    position: 'absolute',
    left: 10,
    bottom: 20,
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.85)',
    backgroundColor: 'rgba(6,7,11,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 8 },
  thumbTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  thumbSub: { fontFamily: fonts.medium, fontSize: 12, color: colors.textDim, marginTop: 2 },
  rank: {
    fontFamily: fonts.black,
    fontSize: 120,
    lineHeight: 120,
    color: colors.bg,
    letterSpacing: -8,
    textShadowColor: colors.rose,
    textShadowRadius: 1,
    textShadowOffset: { width: 0, height: 0 },
    marginBottom: -14,
  },
});
