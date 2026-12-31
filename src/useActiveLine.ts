import { useCallback, useState } from 'react';
import { useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { activeLine } from './lrc';
import { playlist } from './player';

/** The next line comes up a moment before it is sung. */
const LEAD_SECONDS = 0.15;

/** Index of the line being sung, given when each one starts, or -1 before the first. */
export function useActiveLine(times: number[], clock: SharedValue<number>): number {
  const [active, setActive] = useState<{ times: number[]; line: number } | null>(null);
  const show = useCallback((line: number) => setActive({ times, line }), [times]);

  useAnimatedReaction(
    () => activeLine(times, clock.get() + LEAD_SECONDS),
    (now, before) => {
      if (now !== before) scheduleOnRN(show, now);
    }
  );

  // Better lyrics can replace the ones on screen, and the same index is another line in them.
  return active?.times === times ? active.line : activeLine(times, playlist.currentTime + LEAD_SECONDS);
}
