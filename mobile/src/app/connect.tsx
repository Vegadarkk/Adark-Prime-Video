import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthBackground } from '@/components/auth-background';
import { Button } from '@/components/buttons';
import { TextField } from '@/components/text-field';
import { BrandLogo } from '@/components/ui';
import { error as hapticError, success } from '@/lib/haptics';
import { discoverServer } from '@/lib/jellyfin';
import { useSession } from '@/lib/session';
import { colors, fonts, type } from '@/theme';

/** Premier lancement : adresse du serveur familial. */
export default function ConnectScreen() {
  const insets = useSafeAreaInsets();
  const { server, setServer } = useSession();
  const [address, setAddress] = useState(server?.url ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    setErr(null);
    setBusy(true);
    try {
      const { url, info } = await discoverServer(address);
      await setServer(url, info);
      success();
      router.replace('/login');
    } catch (e) {
      hapticError();
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <AuthBackground />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.container, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled">
          <Animated.View entering={FadeInUp.duration(700)} style={{ alignItems: 'center' }}>
            <BrandLogo width={250} />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(150).duration(600)} style={styles.card}>
            <Text style={[type.h1, { color: colors.text }]}>Bienvenue</Text>
            <Text style={[type.body, { color: colors.textDim, marginTop: 6, marginBottom: 24 }]}>
              Films, séries et animés de la famille, partout avec vous. Pour commencer, entrez l’adresse du serveur.
            </Text>
            <TextField
              label="Adresse du serveur"
              icon="server-outline"
              placeholder="ex. adark.duckdns.org"
              value={address}
              onChangeText={setAddress}
              keyboardType="url"
              returnKeyType="go"
              onSubmitEditing={submit}
              autoFocus={!server}
            />
            {err ? <Text style={styles.error}>{err}</Text> : null}
            <Button label="Continuer" onPress={submit} loading={busy} disabled={!address.trim()} style={{ marginTop: 20 }} />
            <Text style={styles.hint}>
              L’adresse vous a été donnée par l’administrateur, avec votre nom d’utilisateur et votre mot de passe.
            </Text>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, gap: 40, maxWidth: 520, width: '100%', alignSelf: 'center' },
  card: { width: '100%' },
  error: { fontFamily: fonts.medium, fontSize: 13, color: '#ff6b81', marginTop: 10 },
  hint: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textMute, marginTop: 18, lineHeight: 18, textAlign: 'center' },
});
