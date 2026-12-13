import { StyleSheet } from 'react-native';

/** System palette: blue, navy, a bit of black (plan §14.1). Red only for penalties. */
export const colors = {
  void: '#03060D',
  navy: '#0A1A33',
  navyDeep: '#0F2A52',
  systemBlue: '#2F80FF',
  glowBlue: '#7CC4FF',
  text: '#E8F1FF',
  muted: '#8DA2C4',
  danger: '#FF5468',
  panelFill: 'rgba(10, 26, 51, 0.85)', // navy at 85% over void
} as const;

/** Keys match the fonts loaded in src/app/_layout.tsx. Body text uses the system font. */
export const fonts = {
  heading: 'Rajdhani_700Bold',
  label: 'Rajdhani_600SemiBold',
} as const;

export const space = { xs: 4, sm: 8, md: 16, lg: 24 } as const;

export const text = StyleSheet.create({
  body: { color: colors.text, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  label: { color: colors.muted, fontFamily: fonts.label, fontSize: 14, letterSpacing: 1.5, textTransform: 'uppercase' },
  value: { color: colors.glowBlue, fontFamily: fonts.heading, fontSize: 20 },
  big: { color: colors.glowBlue, fontFamily: fonts.heading, fontSize: 44, lineHeight: 48 },
});
