import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fonts, glow, space, textGlow } from './theme';

type Props = {
  title: string;
  /** Boxed "!" in the header, as on System alerts. */
  alert?: boolean;
  /** Red frame for penalties and warnings. */
  tone?: 'system' | 'danger';
  /** Glowing corner brackets for the big windows (STATUS, LEVEL UP). */
  corners?: boolean;
  /** A control at the right of the header. */
  action?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** The System window: every screen is built from these. */
export function Panel({ title, alert, tone = 'system', corners, action, children, style }: Props) {
  const edge = tone === 'danger' ? colors.danger : colors.systemBlue;
  return (
    <View style={[styles.panel, { borderColor: edge, boxShadow: glow(edge) }, style]}>
      <View style={[styles.header, { borderBottomColor: edge }]}>
        {alert && (
          <View style={[styles.alertBox, { borderColor: edge }]}>
            <Text allowFontScaling={false} style={[styles.alertMark, { color: tone === 'danger' ? edge : colors.glowBlue }]}>!</Text>
          </View>
        )}
        <Text accessibilityRole="header" style={styles.title}>
          {title.toUpperCase()}
        </Text>
        {action}
      </View>
      <View style={styles.body}>{children}</View>
      {corners &&
        CORNERS.map((corner) => <View key={corner.key} style={[styles.corner, corner.style, { borderColor: colors.glowBlue }]} />)}
    </View>
  );
}

const C = 14; // corner bracket length
const CORNERS = [
  { key: 'tl', style: { top: -3, left: -3, borderTopWidth: 2, borderLeftWidth: 2 } },
  { key: 'tr', style: { top: -3, right: -3, borderTopWidth: 2, borderRightWidth: 2 } },
  { key: 'bl', style: { bottom: -3, left: -3, borderBottomWidth: 2, borderLeftWidth: 2 } },
  { key: 'br', style: { bottom: -3, right: -3, borderBottomWidth: 2, borderRightWidth: 2 } },
] as const;

const styles = StyleSheet.create({
  panel: { backgroundColor: colors.navy, borderWidth: 1, borderRadius: 3 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.navyDeep,
    borderBottomWidth: 1,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  alertBox: { width: 24, height: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  alertMark: { fontFamily: fonts.heading, fontSize: 16, lineHeight: 20 },
  title: { flex: 1, color: colors.text, fontFamily: fonts.heading, fontSize: 18, letterSpacing: 3, ...textGlow },
  body: { padding: space.md, gap: space.sm },
  corner: { position: 'absolute', width: C, height: C },
});
