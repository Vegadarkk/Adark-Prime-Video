import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/buttons';
import { PosterGrid } from '@/components/poster-grid';
import { EmptyState } from '@/components/ui';
import { useFavorites } from '@/lib/queries';
import { colors, gutter, type } from '@/theme';

export default function MyListScreen() {
  const insets = useSafeAreaInsets();
  const favorites = useFavorites();
  const count = favorites.data?.length ?? 0;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
      <View style={styles.header}>
        <Text style={[type.h1, { color: colors.text }]}>Ma liste</Text>
        {count ? <Text style={styles.count}>{count} titre{count > 1 ? 's' : ''}</Text> : null}
      </View>
      {favorites.data && count === 0 ? (
        <EmptyState icon="bookmark-outline" title="Votre liste est vide" text="Ajoutez des films et des séries avec le bouton « Ma liste » pour les retrouver ici, sur tous vos appareils.">
          <Button label="Parcourir le catalogue" variant="brand" size="md" onPress={() => router.navigate('/home')} style={{ marginTop: 12, alignSelf: 'stretch' }} />
        </EmptyState>
      ) : (
        <PosterGrid items={favorites.data} loading={favorites.isLoading} showTitles contentBottom={insets.bottom + 110} contentTop={6} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: gutter, marginBottom: 14 },
  count: { color: colors.textDim, fontFamily: 'Inter_500Medium', fontSize: 13 },
});
