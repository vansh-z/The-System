import { beforeEach, expect, it, vi } from 'vitest';

const phone = vi.hoisted(() => ({ list: new Set<string>(), scheduled: [] as string[], cancelled: [] as string[] }));
vi.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationChannelAsync: async () => null,
  getAllScheduledNotificationsAsync: async () => [...phone.list].map((identifier) => ({ identifier })),
  cancelScheduledNotificationAsync: async (id: string) => void (phone.list.delete(id), phone.cancelled.push(id)),
  scheduleNotificationAsync: async ({ identifier }: { identifier: string }) => void (phone.list.add(identifier), phone.scheduled.push(identifier)),
}));

const item = (at: string) => ({ at, title: 'T', body: 'B', url: '/' });
const [A, B] = [item('2027-01-04T06:00'), item('2027-01-05T06:00')];
const id = JSON.stringify;

beforeEach(() => {
  phone.scheduled = [];
  phone.cancelled = [];
});

it('sets every alarm again after a launch, and later only what changed', async () => {
  // The phone still lists A, but a force stop can have removed its alarm.
  phone.list = new Set([id(A), 'old']);
  const { planNotifications } = await import('./notifications');
  planNotifications([A]);
  await vi.waitFor(() => expect(phone.cancelled).toEqual(['old']));
  await vi.waitFor(() => expect(phone.scheduled).toEqual([id(A)]));

  planNotifications([A, B]);
  await vi.waitFor(() => expect(phone.scheduled).toEqual([id(A), id(B)]));
  planNotifications([B]);
  await vi.waitFor(() => expect(phone.cancelled).toEqual(['old', id(A)]));
  expect(phone.scheduled).toHaveLength(2);
});
