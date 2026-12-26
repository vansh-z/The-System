import { Rajdhani_600SemiBold, Rajdhani_700Bold } from '@expo-google-fonts/rajdhani';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { GameProvider, useGameState } from '@/ui/GameProvider';
import { SystemWindows } from '@/ui/SystemWindows';
import { colors } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();
const hideSplash = () => void SplashScreen.hideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({ Rajdhani_600SemiBold, Rajdhani_700Bold });
  if (!loaded && !error) return null; // the splash stays up; on an error the system font is used

  return (
    <>
      <StatusBar style="light" />
      <GameProvider onReady={hideSplash}>
        <Navigator />
        <SystemWindows />
      </GameProvider>
    </>
  );
}

function Navigator() {
  const onboarded = useGameState().settings.onboardedAt !== null;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.void } }}>
      <Stack.Protected guard={onboarded}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="quest/[id]" />
      </Stack.Protected>
      <Stack.Protected guard={!onboarded}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
    </Stack>
  );
}
