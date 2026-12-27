/** The System's sounds, made by scripts/make-sounds.mjs, except `complete` (plan §14.6). */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

const FILES = {
  /** The start of the app, a tab or Settings. */
  panel: require('../../assets/sounds/panel.wav'),
  /** QUEST INFO. */
  quest: require('../../assets/sounds/quest.wav'),
  /** The banner. */
  notice: require('../../assets/sounds/notice.wav'),
  /** The banner, when a quest was completed. */
  complete: require('../../assets/sounds/complete.wav'),
  /** The morning report. */
  window: require('../../assets/sounds/window.wav'),
  level_up: require('../../assets/sounds/level_up.wav'),
  penalty: require('../../assets/sounds/penalty.wav'),
} as const;
export type SoundName = keyof typeof FILES;

const players = new Map<SoundName, AudioPlayer>();

/** Loads every sound at launch, so the first one plays without a delay. A phone that can't play them stays silent. */
try {
  // Leaves the player's music running, and follows the silent switch.
  setAudioModeAsync({ interruptionMode: 'mixWithOthers', playsInSilentMode: false }).catch(() => {});
  for (const name of Object.keys(FILES) as SoundName[]) players.set(name, createAudioPlayer(FILES[name]));
} catch {}

export function playSound(name: SoundName): void {
  try {
    const player = players.get(name);
    if (!player) return;
    // Paused first: rewinding a sound that ended starts it again by itself, even on a silent phone.
    player.pause();
    player.seekTo(0).then(() => player.play()).catch(() => {});
  } catch {}
}
