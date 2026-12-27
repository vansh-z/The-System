import { StyleSheet } from 'react-native';

/** System palette: neon blue on true black (plan §14.1). Red only for penalties. */
export const colors = {
  void: '#000000',
  navy: '#020720',
  navyDeep: '#08206E',
  systemBlue: '#1F51FF',
  glowBlue: '#4F9BFF',
  text: '#EAF1FF',
  muted: '#8FA6DC',
  danger: '#FF5468',
} as const;

/** Keys match the fonts loaded in src/app/_layout.tsx. Body text uses the system font. */
export const fonts = {
  heading: 'Rajdhani_700Bold',
  label: 'Rajdhani_600SemiBold',
} as const;

/** The neon light of an edge: a bright rim, a wide halo and a little inside. */
export const glow = (edge: string) => `0 0 5px ${edge}CC, 0 0 22px ${edge}80, inset 0 0 18px ${edge}40`;
/** The same light behind headings and numbers. */
export const textGlow = { textShadowColor: colors.systemBlue, textShadowRadius: 12, textShadowOffset: { width: 0, height: 0 } } as const;

export const space = { xs: 4, sm: 8, md: 16, lg: 24 } as const;

export const text = StyleSheet.create({
  body: { color: colors.text, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  label: { color: colors.muted, fontFamily: fonts.label, fontSize: 14, letterSpacing: 1.5, textTransform: 'uppercase' },
  value: { color: colors.glowBlue, fontFamily: fonts.heading, fontSize: 20, ...textGlow },
  big: { color: colors.glowBlue, fontFamily: fonts.heading, fontSize: 44, lineHeight: 48, ...textGlow },
});
