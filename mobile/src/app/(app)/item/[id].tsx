import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Linking, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionItem, Button, IconButton } from '@/components/buttons';
import { playItem, ProgressBar } from '@/components/cards';
import { PressableScale } from '@/components/pressable-scale';
import { Row } from '@/components/row';
import { Skeleton } from '@/components/skeleton';
import { SmartImage } from '@/components/smart-image';
import { TopBar } from '@/components/top-bar';
import { Chip } from '@/components/ui';
import { episodeCode, formatRuntime, progressOf, ratingLabel, remainingLabel, techBadges, yearRange } from '@/lib/format';
import { backdropImage, logoImage, posterImage, thumbImage } from '@/lib/images';
import { useEpisodes, useItem, useSeasons, useSeriesNextUp, useSimilar, useToggleFavorite, useTogglePlayed } from '@/lib/queries';
import { useClient } from '@/lib/session';
import type { BaseItem } from '@/lib/types';
import { colors, fonts, gutter, radius, type } from '@/theme';

export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const c = useClient();
  const { data: item, isLoading } = useItem(id);
  const fav = useToggleFavorite();
  const played = useTogglePlayed();
  const similar = useSimilar(id);
  const isSeries = item?.Type === 'Series';
  const nextUp = useSeriesNextUp(isSeries ? id : undefined);
  const [expanded, setExpanded] = useState(false);

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const heroH = Math.min(width * 0.82, 520) + insets.top;
  const parallax = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [heroH * 0.35, heroH * 0.95], [1, 0], 'clamp'),
    transform: [
      { translateY: interpolate(scrollY.value, [-200, 0, heroH], [-100, 0, -heroH * 0.4], { extrapolateLeft: 'clamp', extrapolateRight: 'extend' }) },
      { scale: interpolate(scrollY.value, [-200, 0], [1.35, 1], 'clamp') },
    ],
  }));
  const titleStyle = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.value, [heroH - 120, heroH - 40], [0, 1], 'clamp') }));

  if (isLoading || !item) return <DetailSkeleton heroH={heroH} />;

  const backdrop = backdropImage(c, item, width) ?? posterImage(c, item, width);
  const logo = logoImage(c, item, width * 0.7);
  const target: BaseItem | null = isSeries ? (nextUp.data ?? null) : item;
  const progress = target ? progressOf(target) : 0;
  const resuming = !!target?.UserData?.PlaybackPositionTicks;
  const playLabel = isSeries
    ? target
      ? `${resuming ? 'Reprendre' : 'Lecture'} ${episodeCode(target)}`
      : 'Lecture'
    : resuming
      ? 'Reprendre'
      : 'Lecture';
  const meta = [yearRange(item), ratingLabel(item.OfficialRating), isSeries ? null : formatRuntime(item.RunTimeTicks)].filter(Boolean) as string[];
  const badges = techBadges(item.MediaStreams);
  const cast = (item.People ?? []).filter((p) => p.Type === 'Actor').slice(0, 20);
  const directors = (item.People ?? []).filter((p) => p.Type === 'Director').map((p) => p.Name);
  const trailer = item.RemoteTrailers?.[0]?.Url;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Animated.View style={[styles.hero, { height: heroH }, parallax]}>
        <SmartImage source={backdrop} style={StyleSheet.absoluteFill} priority="high" transition={450} contentPosition="top" />
        <LinearGradient
          colors={['rgba(6,7,11,0.55)', 'rgba(6,7,11,0)', 'rgba(6,7,11,0.35)', colors.bg]}
          locations={[0, 0.25, 0.65, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <View style={{ height: heroH - 90 }} />
        <Animated.View entering={FadeInDown.duration(500)} style={styles.head}>
          {logo ? (
            <Image source={{ uri: logo.uri }} style={{ width: width * 0.66, height: width * 0.24, maxWidth: 420 }} contentFit="contain" transition={300} />
          ) : (
            <Text style={[type.hero, { color: colors.text, textAlign: 'center' }]}>{item.Name}</Text>
          )}
          <View style={styles.metaRow}>
            {meta.map((m, i) => (
              <Text key={i} style={[styles.meta, i === 1 && item.OfficialRating ? styles.ratingBox : null]}>
                {m}
              </Text>
            ))}
            {isSeries && item.ChildCount ? <Text style={styles.meta}>{item.ChildCount} saison{item.ChildCount > 1 ? 's' : ''}</Text> : null}
            {badges.map((b) => (
              <Text key={b} style={styles.badge}>
                {b}
              </Text>
            ))}
          </View>
        </Animated.View>

        <View style={styles.body}>
          <Button
            label={playLabel}
            icon="play"
            variant="light"
            progress={resuming ? progress : undefined}
            onPress={() => target && playItem(target)}
            disabled={isSeries && !target}
          />
          {resuming && target ? <Text style={styles.remaining}>{remainingLabel(target)}</Text> : null}
          {resuming && !isSeries ? (
            <Button label="Reprendre du début" icon="refresh" variant="glass" size="md" onPress={() => playItem(item, { fromStart: true })} style={{ marginTop: 10 }} />
          ) : null}

          {isSeries && target ? (
            <Text style={styles.epHint} numberOfLines={1}>
              {episodeCode(target)} · {target.Name}
            </Text>
          ) : null}

          {item.Taglines?.[0] ? <Text style={styles.tagline}>{item.Taglines[0]}</Text> : null}
          {item.Overview ? (
            <PressableScale onPress={() => setExpanded((e) => !e)} scaleTo={0.99} haptic={false}>
              <Text style={styles.overview} numberOfLines={expanded ? undefined : 4}>
                {item.Overview}
              </Text>
            </PressableScale>
          ) : null}
          {cast.length ? (
            <Text style={styles.credits} numberOfLines={expanded ? undefined : 1}>
              <Text style={styles.creditsLabel}>Avec : </Text>
              {cast.slice(0, 6).map((p) => p.Name).join(', ')}
            </Text>
          ) : null}
          {directors.length ? (
            <Text style={styles.credits} numberOfLines={1}>
              <Text style={styles.creditsLabel}>{isSeries ? 'Création : ' : 'Réalisation : '}</Text>
              {directors.join(', ')}
            </Text>
          ) : null}
          {item.Genres?.length ? (
            <Text style={styles.credits} numberOfLines={1}>
              <Text style={styles.creditsLabel}>Genres : </Text>
              {item.Genres.join(', ')}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <ActionItem
              icon={item.UserData?.IsFavorite ? 'checkmark' : 'add'}
              label="Ma liste"
              active={item.UserData?.IsFavorite}
              onPress={() => fav.mutate({ item, favorite: !item.UserData?.IsFavorite })}
            />
            <ActionItem
              icon={item.UserData?.Played ? 'checkmark-done-circle' : 'checkmark-done-circle-outline'}
              label={item.UserData?.Played ? 'Vu' : 'Marquer vu'}
              active={item.UserData?.Played}
              onPress={() => played.mutate({ item, played: !item.UserData?.Played })}
            />
            {trailer ? <ActionItem icon="film-outline" label="Bande-annonce" onPress={() => Linking.openURL(trailer)} /> : null}
            {item.CommunityRating ? <ActionItem icon="star" label={`${item.CommunityRating.toFixed(1)} / 10`} /> : null}
          </View>
        </View>

        {isSeries ? <Episodes series={item} currentId={target?.Id} /> : null}

        {cast.length ? <Cast people={cast} /> : null}
        <Row title={isSeries ? 'Séries similaires' : 'Titres similaires'} items={similar.data} loading={similar.isLoading} />
      </Animated.ScrollView>

      <TopBar scrollY={scrollY} threshold={heroH - 80}>
        <View style={styles.topRow}>
          <IconButton icon="chevron-back" label="Retour" onPress={() => router.back()} />
          <Animated.Text style={[styles.topTitle, titleStyle]} numberOfLines={1}>
            {item.Name}
          </Animated.Text>
          <View style={{ width: 40 }} />
        </View>
      </TopBar>
    </View>
  );
}

function Episodes({ series, currentId }: { series: BaseItem; currentId?: string }) {
  const seasons = useSeasons(series.Id);
  const { data: nextUp } = useSeriesNextUp(series.Id);
  const [picked, setPicked] = useState<string | undefined>();
  // Saison affichée par défaut : celle de l'épisode à reprendre, sinon la première.
  const seasonId =
    picked ??
    (nextUp?.SeasonId && seasons.data?.some((s) => s.Id === nextUp.SeasonId) ? nextUp.SeasonId : seasons.data?.[0]?.Id);
  const setSeasonId = setPicked;
  const episodes = useEpisodes(series.Id, seasonId);
  const current = useMemo(() => seasons.data?.find((s) => s.Id === seasonId), [seasons.data, seasonId]);

  return (
    <View style={{ marginTop: 28 }}>
      <Text style={[type.h2, { color: colors.text, paddingHorizontal: gutter }]}>Épisodes</Text>
      {seasons.data && seasons.data.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: gutter, paddingVertical: 14 }}>
          {seasons.data.map((s) => (
            <Chip key={s.Id} label={s.Name} active={s.Id === seasonId} onPress={() => setSeasonId(s.Id)} />
          ))}
        </ScrollView>
      ) : (
        <Text style={styles.seasonName}>{current?.Name ?? ''}</Text>
      )}
      {episodes.isLoading ? (
        <View style={{ paddingHorizontal: gutter, gap: 16 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} style={{ height: 86, borderRadius: radius.md }} />
          ))}
        </View>
      ) : (
        <Animated.View key={seasonId} entering={FadeIn.duration(350)}>
          {episodes.data?.map((ep) => <EpisodeRow key={ep.Id} ep={ep} highlighted={ep.Id === currentId} />)}
        </Animated.View>
      )}
    </View>
  );
}

function EpisodeRow({ ep, highlighted }: { ep: BaseItem; highlighted?: boolean }) {
  const c = useClient();
  const progress = progressOf(ep);
  return (
    <PressableScale onPress={() => playItem(ep)} style={[styles.ep, highlighted && styles.epHighlight]} scaleTo={0.98}>
      <View style={styles.epTop}>
        <View style={styles.epThumb}>
          <SmartImage source={thumbImage(c, ep, 150)} style={StyleSheet.absoluteFill} recyclingKey={ep.Id} />
          <View style={styles.epPlay}>
            <Ionicons name="play" size={16} color="#fff" style={{ marginLeft: 2 }} />
          </View>
          {progress > 0.01 && progress < 0.98 ? <ProgressBar value={progress} style={styles.epProgress} /> : null}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.epTitle} numberOfLines={2}>
            {ep.IndexNumber ? `${ep.IndexNumber}. ` : ''}
            {ep.Name}
          </Text>
          <Text style={styles.epMeta}>{formatRuntime(ep.RunTimeTicks)}</Text>
        </View>
        {ep.UserData?.Played ? <Ionicons name="checkmark-circle" size={20} color={colors.rose} /> : null}
      </View>
      {ep.Overview ? (
        <Text style={styles.epOverview} numberOfLines={3}>
          {ep.Overview}
        </Text>
      ) : null}
    </PressableScale>
  );
}

function Cast({ people }: { people: NonNullable<BaseItem['People']> }) {
  const c = useClient();
  return (
    <View style={{ marginTop: 28 }}>
      <Text style={[type.h3, { color: colors.text, paddingHorizontal: gutter, marginBottom: 12 }]}>Distribution</Text>
      <FlatList
        horizontal
        data={people}
        keyExtractor={(p) => p.Id + (p.Role ?? '')}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: gutter, gap: 14 }}
        renderItem={({ item: p }) => (
          <View style={{ width: 76, alignItems: 'center' }}>
            <View style={styles.castPhoto}>
              {p.PrimaryImageTag ? (
                <SmartImage
                  source={{
                    uri: c.imageUrl(p.Id, 'Primary', { tag: p.PrimaryImageTag, width: 160 }),
                    blurhash: p.ImageBlurHashes?.Primary?.[p.PrimaryImageTag],
                  }}
                  style={StyleSheet.absoluteFill}
                />
              ) : (
                <Ionicons name="person" size={28} color={colors.textMute} />
              )}
            </View>
            <Text style={styles.castName} numberOfLines={2}>
              {p.Name}
            </Text>
            {p.Role ? (
              <Text style={styles.castRole} numberOfLines={1}>
                {p.Role}
              </Text>
            ) : null}
          </View>
        )}
      />
    </View>
  );
}

function DetailSkeleton({ heroH }: { heroH: number }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Skeleton style={{ height: heroH }} />
      <View style={{ padding: gutter, gap: 14, marginTop: -40 }}>
        <Skeleton style={{ height: 60, width: '60%', alignSelf: 'center', borderRadius: radius.md }} />
        <Skeleton style={{ height: 50, borderRadius: radius.md }} />
        <Skeleton style={{ height: 80, borderRadius: radius.md }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  head: { alignItems: 'center', paddingHorizontal: gutter, gap: 14 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 10 },
  meta: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.textDim },
  ratingBox: {
    borderWidth: 1,
    borderColor: colors.textMute,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    fontSize: 12,
    overflow: 'hidden',
  },
  badge: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    color: colors.text,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
    letterSpacing: 0.3,
  },
  body: { paddingHorizontal: gutter, marginTop: 20 },
  remaining: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textDim, marginTop: 8, textAlign: 'center' },
  epHint: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textDim, marginTop: 10, textAlign: 'center' },
  tagline: { fontFamily: fonts.semibold, fontStyle: 'italic', fontSize: 14, color: colors.pink, marginTop: 18 },
  overview: { ...type.body, color: colors.text, marginTop: 14, opacity: 0.92 },
  credits: { fontFamily: fonts.regular, fontSize: 13, color: colors.textDim, marginTop: 8, lineHeight: 18 },
  creditsLabel: { fontFamily: fonts.semibold, color: colors.textMute },
  actions: { flexDirection: 'row', justifyContent: 'flex-start', gap: 14, marginTop: 20 },
  seasonName: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textDim, paddingHorizontal: gutter, paddingVertical: 10 },
  ep: { paddingHorizontal: gutter, paddingVertical: 12, marginHorizontal: 6, borderRadius: radius.md },
  epHighlight: { backgroundColor: 'rgba(228,85,121,0.08)' },
  epTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  epThumb: { width: 132, height: 74, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.surface },
  epPlay: {
    position: 'absolute',
    alignSelf: 'center',
    top: 21,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(6,7,11,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  epProgress: { position: 'absolute', left: 6, right: 6, bottom: 5 },
  epTitle: { fontFamily: fonts.semibold, fontSize: 14.5, color: colors.text, lineHeight: 19 },
  epMeta: { fontFamily: fonts.medium, fontSize: 12, color: colors.textDim, marginTop: 4 },
  epOverview: { fontFamily: fonts.regular, fontSize: 13, color: colors.textDim, marginTop: 10, lineHeight: 18 },
  castPhoto: {
    width: 68,
    height: 68,
    borderRadius: 34,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  castName: { fontFamily: fonts.semibold, fontSize: 11.5, color: colors.text, textAlign: 'center', marginTop: 6 },
  castRole: { fontFamily: fonts.regular, fontSize: 10.5, color: colors.textMute, textAlign: 'center', marginTop: 1 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: gutter, height: 52, gap: 10 },
  topTitle: { flex: 1, textAlign: 'center', fontFamily: fonts.bold, fontSize: 16, color: colors.text },
});
