/** Notifications on this phone only: no server and no push (plan §15). */
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

import { instantOf } from './clock';

/** Android fixes the sound of a channel when it is created. A new sound needs a new id. */
const CHANNEL = 'reminders';
const createChannel = () =>
  Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Reminders',
    importance: AndroidImportance.HIGH,
    sound: 'notice.wav',
  });

export type Planned = { at: string; title: string; body: string; url: string };

/** The phone's list outlives its alarms: a force stop removes only the alarms. So each launch sets them all again. */
let armed = false;

async function plan(wanted: Planned[]): Promise<void> {
  await createChannel();
  // The id holds the whole content, so the same id is the same notification.
  const missing = new Map(wanted.map((item) => [JSON.stringify(item), item]));
  for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (!missing.has(identifier)) await Notifications.cancelScheduledNotificationAsync(identifier);
    else if (armed) missing.delete(identifier);
  }
  for (const [identifier, { at, title, body, url }] of missing) {
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: { title, body, data: { url } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: instantOf(at), channelId: CHANNEL },
    });
  }
  armed = true;
}

let last = '';
let queue = Promise.resolve();

/** Makes the phone's list match, changing only what differs. Runs one at a time. */
export function planNotifications(wanted: Planned[]): void {
  const key = JSON.stringify(wanted);
  if (key === last) return;
  last = key;
  queue = queue
    .then(() => plan(wanted))
    .catch(() => {
      last = ''; // try again with the next change
    });
}

/** 'missing' was never given: Android doesn't tell a refusal from no answer. After 'blocked' only the phone settings can change it. */
export type Permission = 'granted' | 'missing' | 'blocked';

const read = ({ granted, canAskAgain }: Notifications.NotificationPermissionsStatus): Permission =>
  granted ? 'granted' : canAskAgain ? 'missing' : 'blocked';

export const notifyPermission = async (): Promise<Permission> => read(await Notifications.getPermissionsAsync());

/** Shows Android's question. */
export async function askToNotify(): Promise<Permission> {
  await createChannel(); // Android 13 asks only once a channel exists
  return read(await Notifications.requestPermissionsAsync());
}

export const clearNotifications = () => void Notifications.dismissAllNotificationsAsync().catch(() => {});

/** Calls `open` with the screen of a tapped notification, also when the tap started the app. */
export function onNotificationTap(open: (url: string) => void): () => void {
  const handle = (response: Notifications.NotificationResponse | null) => {
    const url = response?.notification.request.content.data?.url;
    if (typeof url !== 'string') return;
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
    open(url);
  };
  Notifications.getLastNotificationResponseAsync().then(handle).catch(() => {});
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}
