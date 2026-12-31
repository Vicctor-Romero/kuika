import type { AudioPlaylistStatus } from 'expo-audio';
import { useEffect, useRef } from 'react';
import { Easing, ReduceMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

/** Smaller differences with the player are only the delay of its updates. */
const TOLERANCE_SECONDS = 0.08;
const HOUR = 3600;

/**
 * Seconds of the song, moving on every frame. The player only tells the time a few times per
 * second, which is not enough to fill a word while it is sung.
 */
export function useClock(status: AudioPlaylistStatus): SharedValue<number> {
  const { currentTime, playing } = status;
  const clock = useSharedValue(currentTime);
  const anchor = useRef({ time: currentTime, at: 0, playing: false });

  useEffect(() => {
    const now = Date.now() / 1000;
    const last = anchor.current;
    const expected = last.playing ? last.time + now - last.at : last.time;
    if (playing === last.playing && Math.abs(expected - currentTime) < TOLERANCE_SECONDS) {
      return;
    }
    anchor.current = { time: currentTime, at: now, playing };
    clock.set(currentTime);
    if (playing) {
      // It measures time, so it keeps going when the phone is set to reduce motion.
      clock.set(
        withTiming(currentTime + HOUR, {
          duration: HOUR * 1000,
          easing: Easing.linear,
          reduceMotion: ReduceMotion.Never,
        })
      );
    }
  }, [status, currentTime, playing, clock]);

  return clock;
}
