import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentProps } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { PressableScale } from './pressable-scale';
import { brandGradient, colors, fonts, radius, type } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

interface ButtonProps {
  label: string;
  onPress?: () => void;
  icon?: IconName;
  variant?: 'brand' | 'light' | 'glass' | 'ghost';
  size?: 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Barre de progression intégrée (bouton « Reprendre »). */
  progress?: number;
}

export function Button({ label, onPress, icon, variant = 'brand', size = 'lg', loading, disabled, style, progress }: ButtonProps) {
  const height = size === 'lg' ? 50 : 40;
  const fg = variant === 'light' ? '#0b0c10' : colors.text;
  const content = (
    <View style={[styles.inner, { height }]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={size === 'lg' ? 22 : 18} color={fg} /> : null}
          <Text style={[type.button, { color: fg, fontSize: size === 'lg' ? 16 : 14 }]} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </View>
  );

  return (
    <PressableScale
      onPress={disabled || loading ? undefined : onPress}
      style={[styles.base, { opacity: disabled ? 0.45 : 1 }, style]}
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={label}>
      {variant === 'brand' ? (
        <LinearGradient colors={brandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      ) : variant === 'light' ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#f6f3f6' }]} />
      ) : variant === 'glass' ? (
        <>
          <Glass />
          <View style={[StyleSheet.absoluteFill, { borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }]} />
        </>
      ) : (
        <View style={[StyleSheet.absoluteFill, { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md }]} />
      )}
      {content}
      {progress !== undefined && progress > 0 ? (
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%`, backgroundColor: variant === 'light' ? colors.red : '#fff' }]} />
        </View>
      ) : null}
    </PressableScale>
  );
}

/** Fond verre dépoli (flou natif sur iOS, voile sombre ailleurs). */
export function Glass({ intensity = 40, style }: { intensity?: number; style?: StyleProp<ViewStyle> }) {
  if (Platform.OS === 'android') {
    return <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(32, 35, 46, 0.78)' }, style]} />;
  }
  return (
    <BlurView intensity={intensity} tint="dark" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(40,42,54,0.35)' }, style]} />
  );
}

interface IconButtonProps {
  icon: IconName;
  onPress?: () => void;
  size?: number;
  label?: string;
  active?: boolean;
  style?: StyleProp<ViewStyle>;
  plain?: boolean;
}

/** Bouton rond (retour, ajouter à Ma liste…). */
export function IconButton({ icon, onPress, size = 40, label, active, style, plain }: IconButtonProps) {
  return (
    <PressableScale
      onPress={onPress}
      style={[{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, style]}
      scaleTo={0.9}
      accessibilityRole="button"
      accessibilityLabel={label}>
      {plain ? null : <Glass intensity={30} />}
      <Ionicons name={icon} size={size * 0.52} color={active ? colors.rose : colors.text} />
    </PressableScale>
  );
}

/** Action verticale icône + libellé (Ma liste, Noter, Partager…). */
export function ActionItem({ icon, label, onPress, active }: { icon: IconName; label: string; onPress?: () => void; active?: boolean }) {
  return (
    <PressableScale onPress={onPress} style={styles.action} scaleTo={0.9} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={26} color={active ? colors.rose : colors.text} />
      <Text style={[styles.actionLabel, active && { color: colors.text }]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.md, overflow: 'hidden' },
  inner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18 },
  progressTrack: { position: 'absolute', left: 14, right: 14, bottom: 6, height: 3, borderRadius: 2, backgroundColor: 'rgba(0,0,0,0.25)' },
  progressFill: { height: 3, borderRadius: 2 },
  action: { alignItems: 'center', gap: 6, minWidth: 72, paddingVertical: 6 },
  actionLabel: { fontFamily: fonts.medium, fontSize: 12, color: colors.textDim },
});
