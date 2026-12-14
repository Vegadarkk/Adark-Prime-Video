import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Button } from './buttons';
import { openItem, playItem } from './cards';
import { PressableScale } from './pressable-scale';
import { Skeleton } from './skeleton';
import { SmartImage } from './smart-image';
import { backdropImage, logoImage, posterImage, type ImageRef } from '@/lib/images';
import { useToggleFavorite } from '@/lib/queries';
import { useClient } from '@/lib/session';
import type { BaseItem } from '@/lib/types';
import { colors, fonts, radius } from '@/theme';

const AUTO_ADVANCE_MS = 7000;

export function heroSize(screenW: number) {
  const w = Math.min(screenW - 40, 520);
  return { w, h: Math.round(w * 1.22) };
}

/** Grande bannière en carrousel : affiche, logo du titre, Lecture / Ma liste. */
export function Hero({ items, onActiveChange }: { items: BaseItem[] | undefined; onActiveChange?: (item: BaseItem) => void }) {
  const { width: screenW } = useWindowDimensions();
  const { w, h } = heroSize(screenW);
  const side = (screenW - w) / 2;
  const listRef = useRef<FlatList<BaseItem>>(null);
  const [index, setIndex] = useState(0);
  const touching = useRef(false);

  useEffect(() => {
    if (items?.[index]) onActiveChange?.(items[index]);
  }, [index, items, onActiveChange]);

  // Défilement automatique, suspendu pendant que l'utilisateur touche le carrousel.
  useEffect(() => {
    if (!items || items.length < 2) return;
    const t = setInterval(() => {
      if (touching.current) return;
      const next = (index + 1) % items.length;
      listRef.current?.scrollToOffset({ offset: next * (w + 12), animated: true });
      setIndex(next);
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(t);
  }, [index, items, w]);

  if (!items) {
    return (
      <View style={{ paddingHorizontal: side, paddingTop: 8 }}>
        <Skeleton style={{ width: w, height: h, borderRadius: radius.lg }} />
      </View>
    );
  }
  if (items.length === 0) return null;

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / (w + 12));
    setIndex(Math.max(0, Math.min(items.length - 1, i)));
    touching.current = false;
  };

  return (
    <View>
      <FlatList
        ref={listRef}
        data={items}
        horizontal
        keyExtractor={(i) => i.Id}
        showsHorizontalScrollIndicator={false}
        snapToInterval={w + 12}
        decelerationRate="fast"
        disableIntervalMomentum
        contentContainerStyle={{ paddingHorizontal: side, gap: 12, paddingTop: 8 }}
        onScrollBeginDrag={() => (touching.current = true)}
        onMomentumScrollEnd={onMomentumEnd}
        renderItem={({ item, index: i }) => <HeroCard item={item} w={w} h={h} active={i === index} />}
      />
      <View style={styles.dots}>
        {items.map((it, i) => (
          <View key={it.Id} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
      </View>
    </View>
  );
}

function HeroCard({ item, w, h, active }: { item: BaseItem; w: number; h: number; active: boolean }) {
  const c = useClient();
  const fav = useToggleFavorite();
  const [isFav, setFav] = useState(!!item.UserData?.IsFavorite);
  // Image de fond sans texte (le logo du titre est posé par-dessus), sinon l'affiche.
  const poster = backdropImage(c, item, w * 1.6) ?? posterImage(c, item, w);
  const logo = logoImage(c, item, w * 0.7);
  const genres = (item.Genres ?? []).slice(0, 3);

  // Effet « Ken Burns » : léger zoom lent sur l'affiche active.
  const zoom = useSharedValue(1);
  useEffect(() => {
    zoom.value = active
      ? withRepeat(withTiming(1.07, { duration: 9000, easing: Easing.inOut(Easing.quad) }), -1, true)
      : withTiming(1, { duration: 400 });
  }, [active, zoom]);
  const zoomStyle = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));

  return (
    <PressableScale onPress={() => openItem(item)} scaleTo={0.985} style={[styles.card, { width: w, height: h }]}>
      <Animated.View style={[StyleSheet.absoluteFill, zoomStyle]}>
        <SmartImage source={poster} style={StyleSheet.absoluteFill} priority="high" transition={500} />
      </Animated.View>
      <LinearGradient
        colors={['rgba(6,7,11,0)', 'rgba(6,7,11,0.15)', 'rgba(6,7,11,0.85)', 'rgba(6,7,11,0.97)']}
        locations={[0, 0.45, 0.78, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.cardBorder} pointerEvents="none" />
      <View style={styles.content}>
        {logo ? (
          <Image source={{ uri: logo.uri }} style={{ width: w * 0.68, height: w * 0.25 }} contentFit="contain" transition={300} />
        ) : (
          <Text style={styles.title} numberOfLines={2}>
            {item.Name}
          </Text>
        )}
        {genres.length ? (
          <Text style={styles.genres} numberOfLines={1}>
            {genres.join('  •  ')}
          </Text>
        ) : null}
        <View style={styles.buttons}>
          <Button label="Lecture" icon="play" variant="light" style={{ flex: 1 }} onPress={() => (item.Type === 'Series' ? openItem(item) : playItem(item))} />
          <Button
            label="Ma liste"
            icon={isFav ? 'checkmark' : 'add'}
            variant="glass"
            style={{ flex: 1 }}
            onPress={() => {
              setFav(!isFav);
              fav.mutate({ item, favorite: !isFav });
            }}
          />
        </View>
      </View>
    </PressableScale>
  );
}

/** Halo coloré derrière le haut de l'accueil, tiré de l'affiche en avant. */
export function AmbientBackdrop({ image, height }: { image: ImageRef | null; height: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, { height }]} pointerEvents="none">
      {image ? (
        <Animated.View key={image.uri} entering={FadeIn.duration(900)} exiting={FadeOut.duration(900)} style={StyleSheet.absoluteFill}>
          <Image source={{ uri: image.uri }} style={StyleSheet.absoluteFill} blurRadius={60} contentFit="cover" />
        </Animated.View>
      ) : null}
      <LinearGradient colors={['rgba(6,7,11,0.25)', 'rgba(6,7,11,0.7)', colors.bg]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 16 },
    elevation: 12,
  },
  cardBorder: { ...StyleSheet.absoluteFill, borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)' },
  content: { position: 'absolute', left: 16, right: 16, bottom: 16, alignItems: 'center', gap: 12 },
  title: { fontFamily: fonts.black, fontSize: 34, color: colors.text, textAlign: 'center', letterSpacing: -0.8 },
  genres: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text, opacity: 0.9 },
  buttons: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 14 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)' },
  dotActive: { width: 18, backgroundColor: colors.rose },
});
