/** The phone's own fingerprint, face or PIN check. */
import { authenticateAsync, getEnrolledLevelAsync, SecurityLevel } from 'expo-local-authentication';
import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';

export const hasScreenLock = async (): Promise<boolean> => (await getEnrolledLevelAsync()) !== SecurityLevel.NONE;

/** True when the player may enter. */
export async function unlock(): Promise<boolean> {
  try {
    const result = await authenticateAsync({ promptMessage: 'Unlock The System', requireConfirmation: false });
    // Without a screen lock Android can't ask, and refusing would shut the player out of their own records.
    return result.success || result.error === 'not_enrolled';
  } catch {
    return false;
  }
}

/** Blanks the app in the list of recent apps. Android ties this to blocking screenshots. */
export const hideScreen = (hide: boolean): void =>
  void (hide ? preventScreenCaptureAsync() : allowScreenCaptureAsync()).catch(() => {});
