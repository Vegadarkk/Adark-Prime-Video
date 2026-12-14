import { Redirect, Stack } from 'expo-router';

import { useSession } from '@/lib/session';
import { colors } from '@/theme';

/** Écrans réservés à un profil connecté. */
export default function AppLayout() {
  const { client, server, accounts } = useSession();
  if (!server) return <Redirect href="/connect" />;
  if (!client) return <Redirect href={accounts.length ? '/profiles' : '/login'} />;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
      <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
      <Stack.Screen name="item/[id]" options={{ animation: 'fade_from_bottom' }} />
      <Stack.Screen name="library/[id]" />
      <Stack.Screen name="device-link" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen
        name="player/[id]"
        options={{ presentation: 'fullScreenModal', animation: 'fade', orientation: 'landscape', gestureEnabled: false, statusBarHidden: true }}
      />
    </Stack>
  );
}
