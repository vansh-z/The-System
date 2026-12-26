import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { reminders } from '@/engine/reminders';
import { localTime } from '@/lib/clock';
import { askToNotify, clearNotifications, notifyPermission, onNotificationTap, planNotifications } from '@/lib/notifications';

import { useGameState } from './GameProvider';
import { reminderText } from './messages';

/** Keeps the phone's notifications in step with the game, and opens the right screen on a tap. */
export function useReminders() {
  const state = useGameState();
  const { notifications, onboardedAt } = state.settings;
  const wanted = notifications && onboardedAt !== null;

  useEffect(() => {
    planNotifications(reminders(state, localTime(new Date())).map((reminder) => ({ at: reminder.at, ...reminderText(reminder) })));
  }, [state]);

  // Once per launch. After two refusals Android stops the question by itself.
  useEffect(() => {
    if (!wanted) return;
    notifyPermission()
      .then((permission) => (permission === 'missing' ? askToNotify() : permission))
      .catch(() => {});
  }, [wanted]);

  useEffect(() => {
    // Whoever opens the app sees everything there.
    clearNotifications();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') clearNotifications();
    });
    return () => subscription.remove();
  }, []);

  useEffect(
    () =>
      onNotificationTap((url) => {
        if (router.canDismiss()) router.dismissAll();
        router.push(url as Href);
      }),
    [],
  );
}
