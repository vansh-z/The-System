import { Rajdhani_600SemiBold, Rajdhani_700Bold } from '@expo-google-fonts/rajdhani';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { KeyboardAvoidingView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppLock } from '@/ui/AppLock';
import { GameProvider, useGameState } from '@/ui/GameProvider';
import { SystemWindows } from '@/ui/SystemWindows';
import { colors } from '@/ui/theme';
import { useReminders } from '@/ui/useReminders';

SplashScreen.preventAutoHideAsync();
const hideSplash = () => void SplashScreen.hideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({ Rajdhani_600SemiBold, Rajdhani_700Bold });
  if (!loaded && !error) return null; // the splash stays up; on an error the system font is used

  return (
    <>
      <StatusBar style="light" />
      <GameProvider onReady={hideSplash}>
        <AppLock windows={<SystemWindows />}>
          {/* The app draws behind the system bars, so Android doesn't shrink it for the keyboard. */}
          <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.void }}>
            <Navigator />
          </KeyboardAvoidingView>
        </AppLock>
      </GameProvider>
    </>
  );
}

function Navigator() {
  const onboarded = useGameState().settings.onboardedAt !== null;
  const { bottom } = useSafeAreaInsets();
  useReminders();
  // The tab bar keeps clear of the system buttons by itself. The other screens need the space.
  const aboveButtons = { contentStyle: { backgroundColor: colors.void, paddingBottom: bottom } };
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.void } }}>
      <Stack.Protected guard={onboarded}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="quest/[id]" options={aboveButtons} />
        <Stack.Screen name="template/[id]" options={aboveButtons} />
        <Stack.Screen name="feat" options={aboveButtons} />
        <Stack.Screen name="settings" options={aboveButtons} />
      </Stack.Protected>
      <Stack.Protected guard={!onboarded}>
        <Stack.Screen name="onboarding" options={aboveButtons} />
      </Stack.Protected>
    </Stack>
  );
}
