import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/pressable-scale';
import { Avatar, BrandLogo } from '@/components/ui';
import { impact } from '@/lib/haptics';
import { useSession, type Account } from '@/lib/session';
import { colors, fonts, radius, type } from '@/theme';

/** « Qui regarde ? » : les profils enregistrés sur cet appareil. */
export default function ProfilesScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { accounts, switchAccount, removeAccount, server } = useSession();
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const fade = useSharedValue(1);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value, transform: [{ scale: 2 - fade.value }] }));

  if (!server) return <Redirect href="/connect" />;
  if (!accounts.length) return <Redirect href="/login" />;

  const cols = width > 700 ? 4 : 2;
  const tile = Math.min(132, (Math.min(width, 640) - 48 - (cols - 1) * 24) / cols);

  const pick = async (a: Account) => {
    if (editing) return;
    impact();
    setPicked(a.userId);
    fade.set(withTiming(0, { duration: 380 }));
    setTimeout(async () => {
      await switchAccount(a.userId);
      router.replace('/home');
    }, 360);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={{ width: 80 }} />
        <BrandLogo width={120} />
        <PressableScale onPress={() => setEditing((e) => !e)} style={{ width: 80, alignItems: 'flex-end' }} scaleTo={0.94}>
          <Text style={styles.edit}>{editing ? 'Terminé' : 'Modifier'}</Text>
        </PressableScale>
      </View>
      <Animated.View style={[{ flex: 1 }, fadeStyle]}>
        <ScrollView contentContainerStyle={styles.body}>
          <Animated.Text entering={FadeIn.duration(500)} style={[type.h1, styles.title]}>
            {editing ? 'Gérer les profils' : 'Qui regarde ?'}
          </Animated.Text>
          <View style={[styles.grid, { maxWidth: cols * tile + (cols - 1) * 24 + 8 }]}>
            {accounts.map((a, i) => (
              <Animated.View key={a.userId} entering={FadeInDown.delay(80 * i).duration(450)} style={{ width: tile, alignItems: 'center' }}>
                <PressableScale onPress={() => pick(a)} style={{ alignItems: 'center' }} scaleTo={0.93}>
                  <View style={[styles.avatarWrap, picked === a.userId && styles.avatarPicked]}>
                    <Avatar account={a} size={tile} />
                    {editing ? (
                      <Animated.View entering={ZoomIn.duration(220)} style={styles.editOverlay}>
                        <PressableScale onPress={() => removeAccount(a.userId)} style={styles.removeBtn} scaleTo={0.9} accessibilityLabel={`Retirer ${a.name} de cet appareil`}>
                          <Ionicons name="trash-outline" size={22} color="#fff" />
                        </PressableScale>
                      </Animated.View>
                    ) : null}
                  </View>
                  <Text style={styles.name} numberOfLines={1}>
                    {a.name}
                  </Text>
                </PressableScale>
              </Animated.View>
            ))}
            {!editing ? (
              <Animated.View entering={FadeInDown.delay(80 * accounts.length).duration(450)} style={{ width: tile, alignItems: 'center' }}>
                <PressableScale onPress={() => router.push('/login')} style={{ alignItems: 'center' }} scaleTo={0.93}>
                  <View style={[styles.add, { width: tile, height: tile, borderRadius: tile * 0.22 }]}>
                    <Ionicons name="add" size={tile * 0.4} color={colors.textDim} />
                  </View>
                  <Text style={[styles.name, { color: colors.textDim }]}>Ajouter</Text>
                </PressableScale>
              </Animated.View>
            ) : null}
          </View>
          {editing ? (
            <Text style={styles.note}>Retirer un profil le déconnecte seulement de cet appareil. Son compte et son historique restent sur le serveur.</Text>
          ) : null}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 10 },
  edit: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  body: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 80 },
  title: { color: colors.text, marginBottom: 36, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 24 },
  avatarWrap: { borderRadius: radius.xl, borderWidth: 2, borderColor: 'transparent', padding: 2 },
  avatarPicked: { borderColor: colors.text },
  editOverlay: {
    ...StyleSheet.absoluteFill,
    margin: 2,
    borderRadius: 26,
    backgroundColor: 'rgba(6,7,11,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtn: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text, marginTop: 10 },
  add: { borderWidth: 1.5, borderColor: colors.lineStrong, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', margin: 4 },
  note: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMute, textAlign: 'center', marginTop: 36, maxWidth: 360, lineHeight: 19 },
});
