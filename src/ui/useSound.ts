import { useEffect, useState } from 'react';

import { playSound, type SoundName } from '@/lib/sounds';

import { useGameState } from './GameProvider';

export type { SoundName };

/** Plays a System sound, unless the player switched them off. */
export function useSound() {
  const { sounds } = useGameState().settings;
  return (name: SoundName) => {
    if (sounds) playSound(name);
  };
}

/** Plays once when the screen or window opens. Null stays silent. */
export function useSoundOnOpen(name: SoundName | null) {
  const { sounds } = useGameState().settings;
  // Chosen once, so a later change on the same screen doesn't play it again.
  const [sound] = useState(sounds ? name : null);
  useEffect(() => {
    if (sound) playSound(sound);
  }, [sound]);
}
