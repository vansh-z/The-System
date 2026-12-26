/** The phone's own fingerprint, face or PIN check. */
import { authenticateAsync, cancelAuthenticate, getEnrolledLevelAsync, SecurityLevel } from 'expo-local-authentication';
import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';

export const hasScreenLock = async (): Promise<boolean> => (await getEnrolledLevelAsync()) !== SecurityLevel.NONE;

const ask = () => authenticateAsync({ promptMessage: 'Unlock The System', requireConfirmation: false });

/** True when the player may enter. */
export async function unlock(): Promise<boolean> {
  try {
    let result = await ask();
    // An earlier question that Android never showed or answered blocks every new one.
    if (!result.success && result.error === 'app_cancel') {
      await cancelAuthenticate();
      result = await ask();
    }
    // Without a screen lock Android can't ask, and refusing would shut the player out of their own records.
    return result.success || result.error === 'not_enrolled';
  } catch {
    return false;
  }
}

/**
 * Blanks the app in the list of recent apps. Android ties this to blocking screenshots.
 * It always clears first: the module skips a repeated call, but a new font size gives the app a new, unprotected window.
 */
export const hideScreen = (hide: boolean): void =>
  void allowScreenCaptureAsync()
    .then(() => (hide ? preventScreenCaptureAsync() : undefined))
    .catch(() => {});
