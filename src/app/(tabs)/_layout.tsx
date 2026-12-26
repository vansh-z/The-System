import { Tabs } from 'expo-router/tabs';
import { SymbolView } from 'expo-symbols';

import { colors, fonts } from '@/ui/theme';
import { useSound } from '@/ui/useSound';

const TABS = [
  { name: 'index', title: 'Status', icon: 'shield_person' },
  { name: 'quests', title: 'Quests', icon: 'checklist' },
  { name: 'wallet', title: 'Wallet', icon: 'account_balance_wallet' },
  { name: 'records', title: 'Records', icon: 'trophy' },
  { name: 'log', title: 'Log', icon: 'history' },
] as const;

export default function TabsLayout() {
  const play = useSound();
  return (
    <Tabs
      screenListeners={{ tabPress: () => play('panel') }}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarAllowFontScaling: false, // five labels only fit at their own size
        tabBarStyle: { backgroundColor: colors.void, borderTopColor: colors.systemBlue, borderTopWidth: 1 },
        tabBarActiveTintColor: colors.glowBlue,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.label, letterSpacing: 1, textTransform: 'uppercase' },
      }}>
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, size }) => <SymbolView name={{ android: tab.icon }} tintColor={color} size={size} />,
          }}
        />
      ))}
    </Tabs>
  );
}
