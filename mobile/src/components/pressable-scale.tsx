import { type ReactNode } from 'react';
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { tap } from '@/lib/haptics';

interface Props extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Échelle au toucher (0.96 par défaut). */
  scaleTo?: number;
  haptic?: boolean;
}

/** Zone cliquable qui « s'enfonce » légèrement au toucher, avec un petit retour haptique. */
// Propriétés de placement qui doivent s'appliquer à la zone cliquable elle-même.
const OUTER_KEYS = new Set([
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'alignSelf',
  'position',
  'top',
  'left',
  'right',
  'bottom',
  'zIndex',
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
]);

function splitStyle(style: StyleProp<ViewStyle>) {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(flat)) (OUTER_KEYS.has(k) ? outer : inner)[k] = v;
  if ('flex' in outer || 'flexGrow' in outer) inner.flexGrow = 1;
  return { outer: outer as ViewStyle, inner: inner as ViewStyle };
}

export function PressableScale({ children, style, scaleTo = 0.96, haptic = true, onPressIn, onPressOut, onPress, ...rest }: Props) {
  const { outer, inner } = splitStyle(style);
  const scale = useSharedValue(1);
  const dim = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }], opacity: dim.value }));

  return (
    <Pressable
      {...rest}
      style={outer}
      onPress={(e) => {
        if (haptic) tap();
        onPress?.(e);
      }}
      onPressIn={(e) => {
        scale.set(withSpring(scaleTo, { damping: 20, stiffness: 400 }));
        dim.set(withTiming(0.85, { duration: 90 }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, { damping: 14, stiffness: 260 }));
        dim.set(withTiming(1, { duration: 160 }));
        onPressOut?.(e);
      }}>
      <Animated.View style={[inner, animated]}>{children}</Animated.View>
    </Pressable>
  );
}
