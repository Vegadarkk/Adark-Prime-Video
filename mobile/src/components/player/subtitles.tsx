import { StyleSheet, Text, View } from 'react-native';

import { fonts } from '@/theme';

export interface Cue {
  start: number;
  end: number;
  text: string;
}

/** Nettoie le texte des formats SRT / ASS (balises, retours à la ligne). */
export function cleanCue(raw: string): string {
  return raw
    .replace(/\{\\[^}]*\}/g, '')
    .replace(/\\N/gi, '\n')
    .replace(/<\/?[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

/** Recherche dichotomique de la réplique affichée à l'instant t. */
export function cueAt(cues: Cue[], t: number): Cue | null {
  let lo = 0;
  let hi = cues.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const c = cues[mid];
    if (t < c.start) hi = mid - 1;
    else if (t > c.end) lo = mid + 1;
    else return c;
  }
  return null;
}

const SIZES = { small: 17, medium: 21, large: 26 } as const;

/** Sous-titres dessinés par l'appli : lisibles sur toutes les images, sans transcodage. */
export function SubtitleView({ text, size, raised }: { text: string | null; size: keyof typeof SIZES; raised: boolean }) {
  if (!text) return null;
  return (
    <View style={[styles.wrap, { bottom: raised ? 120 : 34 }]} pointerEvents="none">
      <Text style={[styles.text, { fontSize: SIZES[size], lineHeight: SIZES[size] * 1.3 }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 60, right: 60, alignItems: 'center' },
  text: {
    fontFamily: fonts.semibold,
    color: '#fff',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.95)',
    textShadowRadius: 6,
    textShadowOffset: { width: 0, height: 1 },
    backgroundColor: 'rgba(0,0,0,0.35)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: 'hidden',
  },
});
