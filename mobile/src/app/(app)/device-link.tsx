import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/buttons';
import { error as hapticError, success } from '@/lib/haptics';
import { useClient } from '@/lib/session';
import { colors, fonts, radius, type } from '@/theme';

const LEN = 6;

/** Valide le code « Connexion rapide » affiché sur une TV ou un autre appareil. */
export default function DeviceLinkScreen() {
  const insets = useSafeAreaInsets();
  const c = useClient();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const input = useRef<TextInputInstance>(null);

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      await c.quickConnectAuthorize(code);
      success();
      setDone(true);
    } catch {
      hapticError();
      setErr('Code invalide ou expiré. Vérifiez le code affiché sur la TV.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={[styles.root, { paddingTop: insets.top + 12 }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.top}>
        <IconButton icon="close" label="Fermer" onPress={() => router.back()} />
      </View>
      {done ? (
        <Animated.View entering={ZoomIn.springify()} style={styles.center}>
          <View style={styles.okBubble}>
            <Ionicons name="checkmark" size={44} color="#fff" />
          </View>
          <Text style={[type.h1, { color: colors.text, marginTop: 20 }]}>Appareil connecté</Text>
          <Text style={[type.body, styles.text]}>La TV s’ouvre sur votre profil. Bon film !</Text>
          <Button label="Terminer" onPress={() => router.back()} style={{ marginTop: 28, alignSelf: 'stretch' }} />
        </Animated.View>
      ) : (
        <Animated.View entering={FadeIn.duration(400)} style={styles.center}>
          <Ionicons name="tv-outline" size={44} color={colors.pink} />
          <Text style={[type.h1, { color: colors.text, marginTop: 16, textAlign: 'center' }]}>Connecter un appareil</Text>
          <Text style={[type.body, styles.text]}>
            Sur la TV, choisissez « Connexion rapide » dans l’application Jellyfin ou Adark, puis saisissez ici le code affiché.
          </Text>
          <Pressable onPress={() => input.current?.focus()} style={styles.boxes}>
            {Array.from({ length: LEN }).map((_, i) => (
              <View key={i} style={[styles.box, code.length === i && styles.boxActive]}>
                <Text style={styles.digit}>{code[i] ?? ''}</Text>
              </View>
            ))}
          </Pressable>
          <TextInput
            ref={input}
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, LEN))}
            keyboardType="number-pad"
            autoFocus
            style={styles.hidden}
            maxLength={LEN}
            onSubmitEditing={submit}
          />
          {err ? <Text style={styles.error}>{err}</Text> : null}
          <Button label="Valider" onPress={submit} loading={busy} disabled={code.length !== LEN} style={{ marginTop: 28, alignSelf: 'stretch' }} />
        </Animated.View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 24 },
  top: { flexDirection: 'row', justifyContent: 'flex-end' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', maxWidth: 440, width: '100%', alignSelf: 'center', paddingBottom: 60 },
  text: { color: colors.textDim, textAlign: 'center', marginTop: 10 },
  boxes: { flexDirection: 'row', gap: 8, marginTop: 32 },
  box: {
    width: 46,
    height: 58,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxActive: { borderColor: colors.rose },
  digit: { fontFamily: fonts.extrabold, fontSize: 26, color: colors.text },
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  error: { fontFamily: fonts.medium, fontSize: 13, color: '#ff6b81', marginTop: 14, textAlign: 'center' },
  okBubble: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.rose, alignItems: 'center', justifyContent: 'center' },
});
