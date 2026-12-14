import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';

import { PressableScale } from '@/components/pressable-scale';
import { AmbientBackdrop, Hero, heroSize } from '@/components/hero';
import { Row } from '@/components/row';
import { TopBar } from '@/components/top-bar';
import { Avatar, BrandLogo, Chip } from '@/components/ui';
import { backdropImage, type ImageRef } from '@/lib/images';
import { useFavorites, useFeatured, useLatest, useNextUp, useRecommendations, useResume, useViews } from '@/lib/queries';
import { useClient, useSession } from '@/lib/session';
import type { BaseItem } from '@/lib/types';
import { colors, gutter } from '@/theme';

const HEADER_H = 92;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const c = useClient();
  const { account } = useSession();
  const qc = useQueryClient();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  const views = useViews();
  const featured = useFeatured();
  const resume = useResume();
  const nextUp = useNextUp();
  const favorites = useFavorites();
  const reco = useRecommendations();

  const [ambient, setAmbient] = useState<ImageRef | null>(null);
  const onActive = useCallback((item: BaseItem) => setAmbient(backdropImage(c, item, 300)), [c]);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await qc.invalidateQueries();
    setRefreshing(false);
  };

  const { h: heroH } = heroSize(width);
  const top = insets.top + HEADER_H;

  // « À suivre » sans les épisodes déjà présents dans « Reprendre ».
  const nextUpItems = useMemo(() => {
    const ids = new Set((resume.data ?? []).map((i) => i.SeriesId ?? i.Id));
    return nextUp.data?.filter((i) => !ids.has(i.SeriesId ?? ''));
  }, [resume.data, nextUp.data]);

  return (
    <View style={styles.root}>
      <AmbientBackdrop image={ambient} height={top + heroH + 120} />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingTop: top, paddingBottom: insets.bottom + 110 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.rose} colors={[colors.rose]} progressViewOffset={top} />}>
        <Hero items={featured.data} onActiveChange={onActive} />
        <Row title="Reprendre la lecture" items={resume.data} loading={resume.isLoading} variant="continue" />
        <Row title="À suivre" items={nextUpItems} loading={nextUp.isLoading} variant="continue" />
        <Row title="Ma liste" items={favorites.data} onSeeAll={() => router.push('/my-list')} />
        {views.data?.map((v) => <LatestRow key={v.Id} view={v} />)}
        {reco.data?.map((r) => (
          <Row key={r.CategoryId} title={recoTitle(r.RecommendationType, r.BaselineItemName)} items={r.Items} />
        ))}
      </Animated.ScrollView>

      <TopBar scrollY={scrollY}>
        <View style={styles.headerRow}>
          <BrandLogo width={104} />
          <PressableScale onPress={() => router.push('/profiles')} scaleTo={0.9} accessibilityLabel="Changer de profil">
            {account ? <Avatar account={account} size={30} rounded={0.26} /> : null}
          </PressableScale>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {views.data?.map((v) => (
            <Chip key={v.Id} label={v.Name} onPress={() => router.push({ pathname: '/library/[id]', params: { id: v.Id, name: v.Name } })} />
          ))}
        </ScrollView>
      </TopBar>
    </View>
  );
}

function LatestRow({ view }: { view: BaseItem }) {
  const latest = useLatest(view.Id);
  return (
    <Row
      title={`Nouveautés · ${view.Name}`}
      items={latest.data}
      loading={latest.isLoading}
      onSeeAll={() => router.push({ pathname: '/library/[id]', params: { id: view.Id, name: view.Name } })}
    />
  );
}

function recoTitle(kind: string, base: string) {
  switch (kind) {
    case 'SimilarToRecentlyPlayed':
      return `Parce que vous avez regardé ${base}`;
    case 'SimilarToLikedItem':
      return `Parce que vous avez aimé ${base}`;
    case 'HasDirectorFromRecentlyPlayed':
    case 'HasLikedDirector':
      return `Réalisé par ${base}`;
    case 'HasActorFromRecentlyPlayed':
    case 'HasLikedActor':
      return `Avec ${base}`;
    default:
      return base;
  }
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: gutter, height: 48 },
  chips: { paddingHorizontal: gutter, gap: 8, paddingBottom: 10, paddingTop: 2 },
});
