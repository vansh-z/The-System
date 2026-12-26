import { expect, it, vi } from 'vitest';

import { hideScreen, screenLock, unlock } from './lock';

const phone = vi.hoisted(() => ({ level: 0, answers: [] as object[], cancels: 0, screen: [] as string[] }));
vi.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: async () => phone.level,
  authenticateAsync: async () => phone.answers.shift(),
  cancelAuthenticate: async () => void phone.cancels++,
}));
vi.mock('expo-screen-capture', () => ({
  allowScreenCaptureAsync: async () => void phone.screen.push('allow'),
  preventScreenCaptureAsync: async () => void phone.screen.push('prevent'),
}));

it('clears a check that never ended and asks again, once', async () => {
  phone.answers = [{ success: false, error: 'app_cancel' }, { success: true }];
  expect(await unlock()).toBe(true);
  phone.answers = [{ success: false, error: 'app_cancel' }, { success: false, error: 'app_cancel' }];
  expect(await unlock()).toBe(false);
  expect(phone.cancels).toBe(2);
});

it('lets the player in without a screen lock, and not after a refusal', async () => {
  phone.answers = [{ success: false, error: 'not_enrolled' }, { success: false, error: 'user_cancel' }];
  expect([await unlock(), await unlock()]).toEqual([true, false]);
});

it('knows whether the phone has a fingerprint saved', async () => {
  const found = [];
  for (phone.level of [0, 1, 2, 3]) found.push(await screenLock());
  expect(found).toEqual(['none', 'pin', 'fingerprint', 'fingerprint']);
});

it('sets the blank screen again even if it was set before', async () => {
  hideScreen(true);
  await vi.waitFor(() => expect(phone.screen).toEqual(['allow', 'prevent']));
  hideScreen(false);
  await vi.waitFor(() => expect(phone.screen).toEqual(['allow', 'prevent', 'allow']));
});
