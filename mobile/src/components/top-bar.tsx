import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass } from './buttons';
import { colors } from '@/theme';

/** En-tête transparent qui se couvre de verre dépoli quand on fait défiler. */
export function TopBar({ scrollY, children, threshold = 60 }: { scrollY: SharedValue<number>; children: ReactNode; threshold?: number }) {
  const insets = useSafeAreaInsets();
  const bg = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.value, [0, threshold], [0, 1], 'clamp') }));
  return (
    <View style={[styles.wrap, { paddingTop: insets.top }]} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, bg]} pointerEvents="none">
        <Glass intensity={60} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,9,13,0.82)' }]} />
        <View style={styles.hairline} />
      </Animated.View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  hairline: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
});
