import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import Animated, { FadeIn, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { colors, fonts } from '@/theme';

const intro = require('@/assets/video/intro.mp4');

/** Intro animée Adark Prime Video jouée au lancement, puis fondu vers l'appli. */
export function IntroOverlay({ onReady, onDone }: { onReady: () => void; onDone: () => void }) {
  const [showSkip, setShowSkip] = useState(false);
  const opacity = useSharedValue(1);
  const finished = useRef(false);

  const player = useVideoPlayer(intro, (p) => {
    p.loop = false;
    p.audioMixingMode = 'mixWithOthers';
    if (Platform.OS === 'web') p.muted = true; // les navigateurs bloquent le son sans geste
    p.play();
  });

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    opacity.value = withTiming(0, { duration: 650 }, (ok) => {
      if (ok) runOnJS(onDone)();
    });
  };

  useEventListener(player, 'playToEnd', finish);
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') finish();
  });

  useEffect(() => {
    const t = setTimeout(() => setShowSkip(true), 1200);
    // Garde-fou : quoi qu'il arrive, on ne bloque jamais l'utilisateur plus de 9 s.
    const guard = setTimeout(finish, 9000);
    return () => {
      clearTimeout(t);
      clearTimeout(guard);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const skipOpacity = useSharedValue(0);
  useEffect(() => {
    if (showSkip) skipOpacity.value = withDelay(0, withTiming(1, { duration: 400 }));
  }, [showSkip, skipOpacity]);
  const skipStyle = useAnimatedStyle(() => ({ opacity: skipOpacity.value }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, style]} entering={FadeIn.duration(1)}>
      <Pressable style={StyleSheet.absoluteFill} onPress={finish} accessibilityLabel="Passer l'intro">
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          nativeControls={false}
          onFirstFrameRender={onReady}
          allowsPictureInPicture={false}
        />
        <Animated.View style={[styles.skip, skipStyle]}>
          <Text style={styles.skipText}>Toucher pour passer</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#000', zIndex: 100 },
  skip: { position: 'absolute', bottom: 48, alignSelf: 'center' },
  skipText: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMute, letterSpacing: 0.4 },
});
