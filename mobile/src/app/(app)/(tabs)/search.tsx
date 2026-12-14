import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openItem } from '@/components/cards';
import { PosterGrid } from '@/components/poster-grid';
import { PressableScale } from '@/components/pressable-scale';
import { SmartImage } from '@/components/smart-image';
import { EmptyState } from '@/components/ui';
import { episodeCode } from '@/lib/format';
import { thumbImage } from '@/lib/images';
import { useDiscover, useSearch } from '@/lib/queries';
import { useClient } from '@/lib/session';
import type { BaseItem } from '@/lib/types';
import { colors, fonts, gutter, radius, type } from '@/theme';

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const [focused, setFocused] = useState(false);

  // Recherche instantanée, avec un léger délai pour ne pas interroger le serveur à chaque lettre.
  useEffect(() => {
    const t = setTimeout(() => setTerm(text), 220);
    return () => clearTimeout(t);
  }, [text]);

  const search = useSearch(term);
  const discover = useDiscover();
  const searching = term.trim().length >= 2;
  const titles = search.data?.filter((i) => i.Type !== 'Episode');
  const episodes = search.data?.filter((i) => i.Type === 'Episode').slice(0, 8);

  const header = (
    <Text style={[type.h3, styles.sectionTitle]}>{searching ? (titles?.length ? 'Films et séries' : '') : 'Idées pour ce soir'}</Text>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <View style={styles.searchWrap}>
        <View style={[styles.search, focused && { borderColor: colors.rose }]}>
          <Ionicons name="search" size={18} color={focused ? colors.pink : colors.textMute} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Films, séries, animés, acteurs…"
            placeholderTextColor={colors.textMute}
            style={styles.input}
            selectionColor={colors.rose}
            returnKeyType="search"
            autoCorrect={false}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          />
          {search.isFetching && searching ? <ActivityIndicator size="small" color={colors.textDim} /> : null}
          {text ? (
            <Pressable onPress={() => setText('')} hitSlop={10} accessibilityLabel="Effacer">
              <Ionicons name="close-circle" size={18} color={colors.textDim} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {searching && search.data && search.data.length === 0 ? (
        <EmptyState icon="film-outline" title="Aucun résultat" text={`Rien ne correspond à « ${term.trim()} ». Essayez un autre titre ou l'orthographe originale.`} />
      ) : (
        <PosterGrid
          items={searching ? titles : discover.data}
          loading={searching ? search.isLoading : discover.isLoading}
          header={header}
          footer={searching && episodes?.length ? <EpisodeResults items={episodes} /> : null}
          contentTop={4}
          contentBottom={insets.bottom + 110}
        />
      )}
    </View>
  );
}

function EpisodeResults({ items }: { items: BaseItem[] }) {
  const c = useClient();
  return (
    <Animated.View entering={FadeIn} style={{ marginTop: 24 }}>
      <Text style={[type.h3, styles.sectionTitle]}>Épisodes</Text>
      {items.map((ep) => (
        <PressableScale key={ep.Id} onPress={() => openItem(ep)} style={styles.epRow} scaleTo={0.98}>
          <View style={styles.epThumb}>
            <SmartImage source={thumbImage(c, ep, 140)} style={StyleSheet.absoluteFill} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.epTitle} numberOfLines={1}>
              {ep.Name}
            </Text>
            <Text style={styles.epSub} numberOfLines={1}>
              {ep.SeriesName} · {episodeCode(ep)}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMute} />
        </PressableScale>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  searchWrap: { paddingHorizontal: gutter, paddingBottom: 12 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  input: { flex: 1, fontFamily: fonts.medium, fontSize: 16, color: colors.text, height: '100%', outlineStyle: 'none' } as object,
  sectionTitle: { color: colors.text, marginBottom: 12, marginTop: 4 },
  epRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  epThumb: { width: 120, height: 68, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.surface },
  epTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  epSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.textDim, marginTop: 3 },
});
