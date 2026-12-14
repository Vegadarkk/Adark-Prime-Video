import Ionicons from '@expo/vector-icons/Ionicons';
import * as Application from 'expo-application';
import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/pressable-scale';
import { Avatar, Sheet, SheetOption } from '@/components/ui';
import { tap } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { QUALITY_LABEL, useSettings, type Quality, type Settings } from '@/lib/settings';
import { colors, fonts, gutter, radius, type } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const SUB_SIZE_LABEL: Record<Settings['subtitleSize'], string> = { small: 'Petite', medium: 'Moyenne', large: 'Grande' };

function confirm(title: string, message: string, ok: string, action: () => void) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${title}\n\n${message}`)) action();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Annuler', style: 'cancel' },
    { text: ok, style: 'destructive', onPress: action },
  ]);
}

export default function MeScreen() {
  const insets = useSafeAreaInsets();
  const { account, server, leaveProfile, removeAccount, forgetServer } = useSession();
  const { settings, update } = useSettings();
  const [sheet, setSheet] = useState<'quality' | 'subs' | null>(null);
  if (!account || !server) return null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 120 }} showsVerticalScrollIndicator={false}>
        <View style={styles.profile}>
          <Avatar account={account} size={84} />
          <Text style={[type.h1, { color: colors.text, marginTop: 14 }]}>{account.name}</Text>
          <Text style={styles.server}>
            <Ionicons name="server-outline" size={12} color={colors.textMute} /> {server.name}
          </Text>
          <PressableScale
            onPress={async () => {
              await leaveProfile();
              router.replace('/profiles');
            }}
            style={styles.switchBtn}
            scaleTo={0.96}>
            <Ionicons name="people-outline" size={16} color={colors.text} />
            <Text style={styles.switchText}>Changer de profil</Text>
          </PressableScale>
        </View>

        <Section title="Appareils">
          <Item icon="tv-outline" label="Connecter une TV ou un appareil" detail="Valider le code affiché à l'écran" onPress={() => router.push('/device-link')} />
        </Section>

        <Section title="Lecture">
          <Item icon="speedometer-outline" label="Qualité vidéo" detail={QUALITY_LABEL[settings.quality]} onPress={() => setSheet('quality')} />
          <Toggle icon="play-skip-forward-outline" label="Épisode suivant automatique" value={settings.autoplayNext} onChange={(v) => update({ autoplayNext: v })} />
          <Toggle icon="flash-outline" label="Passer les génériques automatiquement" value={settings.autoSkipIntro} onChange={(v) => update({ autoSkipIntro: v })} />
          <Item icon="text-outline" label="Taille des sous-titres" detail={SUB_SIZE_LABEL[settings.subtitleSize]} onPress={() => setSheet('subs')} />
        </Section>

        <Section title="Application">
          <Toggle icon="sparkles-outline" label="Intro animée au lancement" value={settings.introOnLaunch} onChange={(v) => update({ introOnLaunch: v })} />
          {Platform.OS !== 'web' ? (
            <Toggle icon="phone-portrait-outline" label="Vibrations au toucher" value={settings.haptics} onChange={(v) => update({ haptics: v })} />
          ) : null}
        </Section>

        <Section title="Compte">
          <Item
            icon="log-out-outline"
            label="Se déconnecter de cet appareil"
            danger
            onPress={() =>
              confirm('Se déconnecter ?', `Le profil ${account.name} sera retiré de cet appareil.`, 'Se déconnecter', async () => {
                await removeAccount(account.userId);
                router.replace('/');
              })
            }
          />
          <Item
            icon="swap-horizontal-outline"
            label="Changer de serveur"
            onPress={() =>
              confirm('Changer de serveur ?', 'Tous les profils de cet appareil seront déconnectés.', 'Continuer', async () => {
                await forgetServer();
                router.replace('/connect');
              })
            }
          />
        </Section>

        <Text style={styles.version}>
          Adark Prime Video {Application.nativeApplicationVersion ?? '1.0.0'} · Serveur {server.version ?? ''}
        </Text>
      </ScrollView>

      <Sheet visible={sheet === 'quality'} onClose={() => setSheet(null)} title="Qualité vidéo">
        {(Object.keys(QUALITY_LABEL) as Quality[]).map((q) => (
          <SheetOption
            key={q}
            label={QUALITY_LABEL[q]}
            detail={q === 'auto' ? 'Le serveur adapte selon votre connexion' : q === '480p' ? 'Idéal en 4G / 5G' : undefined}
            selected={settings.quality === q}
            onPress={() => {
              update({ quality: q });
              setSheet(null);
            }}
          />
        ))}
      </Sheet>
      <Sheet visible={sheet === 'subs'} onClose={() => setSheet(null)} title="Taille des sous-titres">
        {(Object.keys(SUB_SIZE_LABEL) as Settings['subtitleSize'][]).map((s) => (
          <SheetOption
            key={s}
            label={SUB_SIZE_LABEL[s]}
            selected={settings.subtitleSize === s}
            onPress={() => {
              update({ subtitleSize: s });
              setSheet(null);
            }}
          />
        ))}
      </Sheet>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title.toUpperCase()}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function Item({ icon, label, detail, onPress, danger }: { icon: IconName; label: string; detail?: string; onPress: () => void; danger?: boolean }) {
  return (
    <PressableScale onPress={onPress} style={styles.item} scaleTo={0.98}>
      <Ionicons name={icon} size={20} color={danger ? '#ff6b81' : colors.textDim} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.itemLabel, danger && { color: '#ff6b81' }]}>{label}</Text>
        {detail ? <Text style={styles.itemDetail}>{detail}</Text> : null}
      </View>
      {!danger ? <Ionicons name="chevron-forward" size={18} color={colors.textMute} /> : null}
    </PressableScale>
  );
}

function Toggle({ icon, label, value, onChange }: { icon: IconName; label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.item}>
      <Ionicons name={icon} size={20} color={colors.textDim} />
      <Text style={[styles.itemLabel, { flex: 1 }]}>{label}</Text>
      <Switch
        value={value}
        onValueChange={(v) => {
          tap();
          onChange(v);
        }}
        trackColor={{ false: '#2a2e3b', true: colors.rose }}
        thumbColor="#fff"
        ios_backgroundColor="#2a2e3b"
        {...({ activeThumbColor: '#fff' } as object)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  profile: { alignItems: 'center', paddingHorizontal: gutter, marginBottom: 12 },
  server: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMute, marginTop: 4 },
  switchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    paddingHorizontal: 16,
    height: 38,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  switchText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  section: { marginTop: 26, paddingHorizontal: gutter },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 11.5, letterSpacing: 1, color: colors.textMute, marginBottom: 8, marginLeft: 4 },
  card: { backgroundColor: colors.bgElevated, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, minHeight: 56, paddingVertical: 10 },
  itemLabel: { fontFamily: fonts.medium, fontSize: 15, color: colors.text },
  itemDetail: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textDim, marginTop: 2 },
  version: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMute, textAlign: 'center', marginTop: 30 },
});
