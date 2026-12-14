import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { colors } from '@/theme';

function Orb({ color, size, x, y, dx, dy, duration }: { color: string; size: number; x: number; y: number; dx: number; dy: number; duration: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [t, duration]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x + dx * t.value }, { translateY: y + dy * t.value }, { scale: 1 + 0.12 * t.value }],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, opacity: 0.55 }, style]}>
      <LinearGradient colors={[color, 'transparent']} style={{ flex: 1, borderRadius: size / 2 }} start={{ x: 0.5, y: 0.5 }} end={{ x: 1, y: 1 }} />
    </Animated.View>
  );
}

/** Fond animé des écrans d'accueil : halos rose et rouge qui dérivent lentement. */
export function AuthBackground() {
  const { width, height } = useWindowDimensions();
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, overflow: 'hidden' }]} pointerEvents="none">
      <Orb color="rgba(222,160,200,0.55)" size={width * 1.1} x={-width * 0.45} y={-height * 0.12} dx={60} dy={40} duration={9000} />
      <Orb color="rgba(232,32,63,0.55)" size={width * 1.2} x={width * 0.35} y={height * 0.45} dx={-70} dy={-50} duration={11000} />
      <Orb color="rgba(228,85,121,0.45)" size={width * 0.8} x={width * 0.4} y={-height * 0.08} dx={-40} dy={60} duration={13000} />
      <LinearGradient colors={['rgba(6,7,11,0.2)', 'rgba(6,7,11,0.75)', colors.bg]} locations={[0, 0.6, 1]} style={StyleSheet.absoluteFill} />
    </View>
  );
}
