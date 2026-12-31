import { useState } from 'react';
import { useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { activeLine } from './lrc';

/** The next line comes up a moment before it is sung. */
const LEAD_SECONDS = 0.15;

/** Index of the line being sung, given when each one starts, or -1 before the first. */
export function useActiveLine(times: number[], clock: SharedValue<number>): number {
  const [active, setActive] = useState(-1);

  useAnimatedReaction(
    () => activeLine(times, clock.get() + LEAD_SECONDS),
    (now, before) => {
      if (now !== before) scheduleOnRN(setActive, now);
    }
  );

  // The lyrics may have just changed for shorter ones.
  return Math.min(active, times.length - 1);
}
