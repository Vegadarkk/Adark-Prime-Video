import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { formatClock } from '@/lib/format';
import type { JellyfinClient } from '@/lib/jellyfin';
import type { TrickplayInfo } from '@/lib/types';
import { brandGradient, colors, fonts } from '@/theme';

interface Props {
  position: number;
  duration: number;
  buffered: number;
  onSeekStart(): void;
  onSeek(seconds: number): void;
  trickplay?: { client: JellyfinClient; itemId: string; mediaSourceId: string; width: number; info: TrickplayInfo } | null;
}

/** Barre de progression du lecteur : glisser pour avancer, avec aperçu de l'image (vignettes Jellyfin). */
export function Scrubber({ position, duration, buffered, onSeekStart, onSeek, trickplay }: Props) {
  const [w, setW] = useState(1);
  const [drag, setDrag] = useState<number | null>(null);
  const widthRef = useRef(1);
  const pageOffset = useRef(0);
  const posAt = (pageX: number) => clamp((pageX - pageOffset.current) / widthRef.current) * duration;

  // Gestes gérés directement par la vue (toucher, glisser, relâcher).
  const handlers = {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => {
      pageOffset.current = e.nativeEvent.pageX - e.nativeEvent.locationX;
      onSeekStart();
      setDrag(posAt(e.nativeEvent.pageX));
    },
    onResponderMove: (e: GestureResponderEvent) => setDrag(posAt(e.nativeEvent.pageX)),
    onResponderRelease: (e: GestureResponderEvent) => {
      setDrag(null);
      onSeek(posAt(e.nativeEvent.pageX));
    },
    onResponderTerminate: () => setDrag(null),
  };

  const onLayout = (e: LayoutChangeEvent) => {
    widthRef.current = e.nativeEvent.layout.width;
    setW(e.nativeEvent.layout.width);
  };

  const shown = drag ?? position;
  const pct = duration ? clamp(shown / duration) : 0;
  const bufPct = duration ? clamp(buffered / duration) : 0;

  return (
    <View>
      {drag !== null ? <Preview time={drag} x={pct * w} trackW={w} trickplay={trickplay} /> : null}
      <View style={styles.row}>
        <Text style={styles.time}>{formatClock(shown)}</Text>
        <View style={styles.hit} onLayout={onLayout} {...handlers}>
          <View style={styles.track}>
            <View style={[styles.buffer, { width: `${bufPct * 100}%` }]} />
            <LinearGradient colors={brandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${pct * 100}%` }]} />
          </View>
          <View style={[styles.knob, drag !== null && styles.knobActive, { left: pct * w - (drag !== null ? 10 : 7) }]} />
        </View>
        <Text style={styles.time}>-{formatClock(Math.max(0, duration - shown))}</Text>
      </View>
    </View>
  );
}

function Preview({ time, x, trackW, trickplay }: { time: number; x: number; trackW: number; trickplay: Props['trickplay'] }) {
  const pw = 176;
  const left = Math.max(0, Math.min(trackW - pw, x - pw / 2)) + 58;
  let img = null;
  if (trickplay) {
    const { info, client, itemId, mediaSourceId, width } = trickplay;
    const ph = (pw * info.Height) / info.Width;
    const per = info.TileWidth * info.TileHeight;
    const n = Math.min(info.ThumbnailCount - 1, Math.floor((time * 1000) / info.Interval));
    const tile = Math.floor(n / per);
    const inTile = n % per;
    const col = inTile % info.TileWidth;
    const row = Math.floor(inTile / info.TileWidth);
    const uri = `${client.serverUrl}/Videos/${itemId}/Trickplay/${width}/${tile}.jpg?mediaSourceId=${mediaSourceId}&ApiKey=${client.token}`;
    img = (
      <View style={{ width: pw, height: ph, overflow: 'hidden', borderRadius: 8, backgroundColor: '#000' }}>
        <Image
          source={{ uri }}
          cachePolicy="memory-disk"
          style={{ position: 'absolute', width: pw * info.TileWidth, height: ph * info.TileHeight, left: -col * pw, top: -row * ph }}
        />
      </View>
    );
  }
  return (
    <View style={[styles.preview, { left }]} pointerEvents="none">
      {img}
      <Text style={styles.previewTime}>{formatClock(time)}</Text>
    </View>
  );
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  time: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.text, minWidth: 46, textAlign: 'center', fontVariant: ['tabular-nums'] },
  hit: { flex: 1, height: 36, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' },
  buffer: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.35)' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  knob: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: '#fff', top: 11 },
  knobActive: { width: 20, height: 20, borderRadius: 10, top: 8, backgroundColor: colors.pink },
  preview: { position: 'absolute', bottom: 46, alignItems: 'center', gap: 6 },
  previewTime: { fontFamily: fonts.bold, fontSize: 14, color: colors.text, textShadowColor: '#000', textShadowRadius: 6 },
});
