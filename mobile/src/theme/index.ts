// Charte Adark Prime Video : noir profond + dégradé du logo (rose poudré → rouge).
// Mêmes valeurs que server/theme/adark.css pour que l'appli et le web se ressemblent.

export const colors = {
  bg: '#06070b',
  bgElevated: '#0e1016',
  surface: '#151821',
  surfaceHover: '#1d2130',
  surfaceGlass: 'rgba(21, 24, 33, 0.72)',
  line: 'rgba(255, 255, 255, 0.08)',
  lineStrong: 'rgba(255, 255, 255, 0.16)',
  text: '#f6f3f6',
  textDim: '#a7a9b4',
  textMute: '#6c6f7c',
  pink: '#dea0c8',
  rose: '#e45579',
  red: '#e8203f',
  redDeep: '#b8152f',
  success: '#4ad991',
  gold: '#f5c451',
  overlay: 'rgba(6, 7, 11, 0.6)',
} as const;

/** Dégradé signature (diagonale, comme sur le logo). */
export const brandGradient = [colors.pink, colors.rose, colors.red] as const;
export const brandGradientStart = { x: 0, y: 0 } as const;
export const brandGradientEnd = { x: 1, y: 1 } as const;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
  black: 'Inter_900Black',
} as const;

export const radius = { sm: 6, md: 10, lg: 16, xl: 24, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Marge latérale standard des écrans. */
export const gutter = 16;

export const type = {
  hero: { fontFamily: fonts.black, fontSize: 34, letterSpacing: -0.8, lineHeight: 38 },
  h1: { fontFamily: fonts.extrabold, fontSize: 28, letterSpacing: -0.6, lineHeight: 32 },
  h2: { fontFamily: fonts.bold, fontSize: 20, letterSpacing: -0.3, lineHeight: 24 },
  h3: { fontFamily: fonts.bold, fontSize: 17, letterSpacing: -0.2, lineHeight: 22 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 0.6, lineHeight: 14 },
  button: { fontFamily: fonts.bold, fontSize: 16, letterSpacing: 0.1 },
} as const;

/** Courbe d'animation du thème web (cubic-bezier(0.22, 0.61, 0.36, 1)). */
export const easing = [0.22, 0.61, 0.36, 1] as const;
