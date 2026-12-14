import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/buttons';
import { PosterGrid } from '@/components/poster-grid';
import { TopBar } from '@/components/top-bar';
import { Chip, EmptyState, Sheet, SheetOption } from '@/components/ui';
import { useGenres, useLibrary, type LibrarySort } from '@/lib/queries';
import { colors, gutter, type } from '@/theme';

const SORTS: { key: LibrarySort; label: string }[] = [
  { key: 'DateCreated', label: 'Ajouts récents' },
  { key: 'SortName', label: 'A → Z' },
  { key: 'ProductionYear', label: 'Année' },
  { key: 'CommunityRating', label: 'Mieux notés' },
];

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const [sort, setSort] = useState<LibrarySort>('DateCreated');
  const [genre, setGenre] = useState<string | undefined>();
  const [genreSheet, setGenreSheet] = useState(false);
  const scrollY = useSharedValue(0);
  const lib = useLibrary(id, sort, genre);
  const genres = useGenres(id);
  const items = useMemo(() => lib.data?.pages.flatMap((p) => p.Items), [lib.data]);
  const total = lib.data?.pages[0]?.TotalRecordCount;
  const headerH = insets.top + 106;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {items && items.length === 0 ? (
        <View style={{ paddingTop: headerH }}>
          <EmptyState icon="film-outline" title="Rien ici pour l'instant" text={genre ? `Aucun titre dans le genre « ${genre} ».` : 'Cette bibliothèque est vide.'} />
        </View>
      ) : (
        <PosterGrid
          items={items}
          loading={lib.isLoading}
          contentTop={headerH}
          contentBottom={insets.bottom + 40}
          onEndReached={() => lib.hasNextPage && !lib.isFetchingNextPage && lib.fetchNextPage()}
          onScroll={(y) => (scrollY.value = y)}
          footer={lib.isFetchingNextPage ? <ActivityIndicator color={colors.rose} style={{ marginVertical: 24 }} /> : null}
        />
      )}
      <TopBar scrollY={scrollY} threshold={20}>
        <View style={styles.titleRow}>
          <IconButton icon="chevron-back" label="Retour" onPress={() => router.back()} />
          <Text style={[type.h2, { color: colors.text, flex: 1 }]} numberOfLines={1}>
            {name ?? 'Bibliothèque'}
          </Text>
          {total !== undefined ? <Text style={styles.count}>{total} titres</Text> : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label={genre ?? 'Genres'} icon="options-outline" active={!!genre} onPress={() => setGenreSheet(true)} />
          {SORTS.map((s) => (
            <Chip key={s.key} label={s.label} active={sort === s.key} onPress={() => setSort(s.key)} />
          ))}
        </ScrollView>
      </TopBar>
      <Sheet visible={genreSheet} onClose={() => setGenreSheet(false)} title="Genres">
        <SheetOption
          label="Tous les genres"
          selected={!genre}
          onPress={() => {
            setGenre(undefined);
            setGenreSheet(false);
          }}
        />
        {genres.data?.map((g) => (
          <SheetOption
            key={g.Id}
            label={g.Name}
            selected={genre === g.Name}
            onPress={() => {
              setGenre(g.Name);
              setGenreSheet(false);
            }}
          />
        ))}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, height: 52 },
  count: { color: colors.textDim, fontFamily: 'Inter_500Medium', fontSize: 13 },
  chips: { paddingHorizontal: gutter, gap: 8, paddingBottom: 12, paddingTop: 4 },
});
