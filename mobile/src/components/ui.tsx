import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentProps, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass } from './buttons';
import { PressableScale } from './pressable-scale';
import type { Account } from '@/lib/session';
import { useSession } from '@/lib/session';
import { brandGradient, colors, fonts, radius, type } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Avatar de profil : photo Jellyfin si elle existe, sinon initiale sur un dégradé. */
export function Avatar({ account, size = 96, rounded = 0.22 }: { account: Account; size?: number; rounded?: number }) {
  const { publicClient } = useSession();
  const r = size * rounded;
  const h = account.hue;
  return (
    <View style={{ width: size, height: size, borderRadius: r, overflow: 'hidden' }}>
      <LinearGradient
        colors={[`hsl(${h}, 62%, 72%)`, `hsl(${(h + 14) % 360}, 72%, 52%)`, `hsl(${(h + 22) % 360}, 80%, 34%)`]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ fontFamily: fonts.black, fontSize: size * 0.46, color: 'rgba(255,255,255,0.95)', letterSpacing: -1 }}>
          {account.name.slice(0, 1).toUpperCase()}
        </Text>
      </View>
      {account.imageTag && publicClient ? (
        <Image
          source={{ uri: publicClient.userImageUrl(account.userId, account.imageTag, Math.round(size * 3)) }}
          style={StyleSheet.absoluteFill}
          transition={250}
        />
      ) : null}
    </View>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: IconName }) {
  return (
    <PressableScale onPress={onPress} style={[styles.chip, active && styles.chipActive]} scaleTo={0.94}>
      {active ? <LinearGradient colors={brandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
      {icon ? <Ionicons name={icon} size={14} color={colors.text} /> : null}
      <Text style={[styles.chipText, active && { color: '#fff' }]}>{label}</Text>
    </PressableScale>
  );
}

export function EmptyState({ icon, title, text, children }: { icon: IconName; title: string; text?: string; children?: ReactNode }) {
  return (
    <Animated.View entering={FadeIn.duration(500)} style={styles.empty}>
      <View style={styles.emptyIcon}>
        <LinearGradient colors={['rgba(222,160,200,0.18)', 'rgba(232,32,63,0.18)']} style={StyleSheet.absoluteFill} />
        <Ionicons name={icon} size={34} color={colors.pink} />
      </View>
      <Text style={[type.h2, { color: colors.text, textAlign: 'center' }]}>{title}</Text>
      {text ? <Text style={[type.body, { color: colors.textDim, textAlign: 'center' }]}>{text}</Text> : null}
      {children}
    </Animated.View>
  );
}

/** Feuille qui monte du bas (choix de saison, langue, sous-titres…). */
export function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent supportedOrientations={['portrait', 'landscape']}>
      {visible ? (
        <View style={StyleSheet.absoluteFill}>
          <Animated.View entering={FadeIn.duration(200)} style={StyleSheet.absoluteFill}>
            <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)' }]} onPress={onClose} />
          </Animated.View>
          <Animated.View entering={SlideInDown.springify().damping(20).stiffness(180)} style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
            <Glass intensity={60} />
            <View style={styles.grabber} />
            {title ? <Text style={[type.h3, { color: colors.text, paddingHorizontal: 20, marginBottom: 8 }]}>{title}</Text> : null}
            <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ paddingHorizontal: 12 }}>
              {children}
            </ScrollView>
          </Animated.View>
        </View>
      ) : null}
    </Modal>
  );
}

export function SheetOption({ label, detail, selected, onPress }: { label: string; detail?: string; selected?: boolean; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} style={styles.option} scaleTo={0.98}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.optionText, selected && { color: colors.text, fontFamily: fonts.bold }]}>{label}</Text>
        {detail ? <Text style={styles.optionDetail}>{detail}</Text> : null}
      </View>
      {selected ? <Ionicons name="checkmark-circle" size={22} color={colors.rose} /> : null}
    </PressableScale>
  );
}

/** Logo Adark Prime Video. */
export function BrandLogo({ width = 120, style }: { width?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <Image source={require('@/assets/brand/logo-prime-video-600.png')} style={{ width, height: width * (600 / 1453) }} contentFit="contain" />
    </View>
  );
}

export function Emblem({ size = 32 }: { size?: number }) {
  return <Image source={require('@/assets/brand/emblem.png')} style={{ width: size, height: size * (600 / 589) }} contentFit="contain" />;
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    overflow: 'hidden',
  },
  chipActive: { borderColor: 'transparent' },
  chipText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  empty: { alignItems: 'center', gap: 12, paddingHorizontal: 36, paddingVertical: 60 },
  emptyIcon: { width: 76, height: 76, borderRadius: 38, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    paddingTop: 10,
    maxWidth: 640,
    alignSelf: 'center',
    width: '100%',
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)', marginBottom: 14 },
  option: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 10, borderRadius: radius.md },
  optionText: { fontFamily: fonts.medium, fontSize: 16, color: colors.textDim },
  optionDetail: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMute, marginTop: 2 },
});
