import { Text } from 'react-native';

import { text } from './theme';

/** Says what happened after a tap, and screen readers announce it. */
export function Problem({ text: message }: { text: string | null }) {
  return (
    message && (
      <Text accessibilityLiveRegion="polite" style={text.body}>
        {message}
      </Text>
    )
  );
}
