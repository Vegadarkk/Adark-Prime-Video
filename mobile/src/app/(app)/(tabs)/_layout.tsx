import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { type ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass } from '@/components/buttons';
import { PressableScale } from '@/components/pressable-scale';
import { Avatar } from '@/components/ui';
import { useSession } from '@/lib/session';
import { brandGradient, colors, fonts } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const TABS: Record<string, { label: string; icon: IconName; iconActive: IconName }> = {
  home: { label: 'Accueil', icon: 'home-outline', iconActive: 'home' },
  search: { label: 'Recherche', icon: 'search-outline', iconActive: 'search' },
  'my-list': { label: 'Ma liste', icon: 'bookmark-outline', iconActive: 'bookmark' },
  me: { label: 'Mon espace', icon: 'person-circle-outline', iconActive: 'person-circle' },
};

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg }, animation: 'fade' }} tabBar={(p) => <TabBar {...p} />}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="search" />
      <Tabs.Screen name="my-list" />
      <Tabs.Screen name="me" />
    </Tabs>
  );
}

/** Barre d'onglets en verre dépoli, indicateur au dégradé du logo. */
function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { account } = useSession();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <Glass intensity={70} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,11,16,0.8)' }]} />
      <View style={styles.hairline} />
      {state.routes.map((route, i) => {
        const focused = state.index === i;
        const meta = TABS[route.name];
        if (!meta) return null;
        const color = focused ? colors.text : colors.textMute;
        return (
          <PressableScale
            key={route.key}
            style={styles.item}
            scaleTo={0.88}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={meta.label}
            onPress={() => {
              if (!focused) navigateToTab(route.key);
            }}>
            {focused ? (
              <LinearGradient colors={brandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.indicator} />
            ) : (
              <View style={[styles.indicator, { opacity: 0 }]} />
            )}
            {route.name === 'me' && account ? (
              <View style={[styles.avatarRing, focused && { borderColor: colors.text }]}>
                <Avatar account={account} size={22} rounded={0.28} />
              </View>
            ) : (
              <Ionicons name={focused ? meta.iconActive : meta.icon} size={24} color={color} />
            )}
            <Text style={[styles.label, { color }]}>{meta.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', paddingTop: 0, overflow: 'hidden' },
  hairline: { position: 'absolute', top: 0, left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: colors.lineStrong },
  item: { flex: 1, alignItems: 'center', gap: 3, paddingBottom: 2 },
  indicator: { width: 28, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, marginBottom: 7 },
  label: { fontFamily: fonts.semibold, fontSize: 10.5, letterSpacing: 0.1 },
  avatarRing: { borderRadius: 8, borderWidth: 1.5, borderColor: 'transparent', padding: 1 },
});
