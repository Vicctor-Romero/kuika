import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Animated from 'react-native-reanimated';

import { formatTime, playlist } from './player';
import { colors, fade } from './theme';

/** How much wider the bar gets on each side while it is touched. */
const GROWTH = 8;
/** A finger that moves less than this is only resting on the bar. */
const STILL = 4;

/** Give it a `key` per song, so a song that ends under the finger lets go of the bar. */
type Props = { time: number; duration: number; onSliding: (sliding: boolean) => void };

/**
 * The time of the song. Sliding a finger moves it from where it is, no matter where on the bar
 * the finger landed, and the song goes there when the finger lifts.
 */
export function ProgressBar({ time, duration, onSliding }: Props) {
  const [width, setWidth] = useState(0);
  const [touched, setTouched] = useState(false);
  /** Stays after the finger lifts until the song gets there, so the bar does not jump back. */
  const [chosen, setChosen] = useState<number | null>(null);
  const start = useRef({ x: 0, time: 0, moving: false });

  useEffect(() => () => onSliding(false), [onSliding]);

  const shown = chosen ?? time;
  const progress = duration > 0 ? Math.min(1, shown / duration) : 0;

  const touch = (touching: boolean) => {
    setTouched(touching);
    onSliding(touching);
  };
  const timeAt = (event: GestureResponderEvent) => {
    const moved = (event.nativeEvent.pageX - start.current.x) / (width + GROWTH * 2);
    return Math.min(duration, Math.max(0, start.current.time + moved * duration));
  };

  return (
    <View>
      <View
        style={styles.area}
        hitSlop={{ top: 8, bottom: 16 }}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => duration > 0}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => {
          start.current = { x: event.nativeEvent.pageX, time: shown, moving: false };
          touch(true);
        }}
        onResponderMove={(event) => {
          const x = event.nativeEvent.pageX;
          if (start.current.moving) {
            setChosen(timeAt(event));
          } else if (Math.abs(x - start.current.x) >= STILL) {
            start.current = { x, time: shown, moving: true };
          }
        }}
        onResponderRelease={(event) => {
          touch(false);
          if (!start.current.moving) {
            return;
          }
          const goal = timeAt(event);
          setChosen(goal);
          // By then the finger may be on the bar again, with another time.
          const arrive = () => setChosen((now) => (now === goal ? null : now));
          playlist.seekTo(goal).then(arrive, arrive);
        }}
        onResponderTerminate={() => {
          touch(false);
          setChosen(null);
        }}>
        <Animated.View style={[styles.bar, grow, touched && styles.barTouched]} pointerEvents="none">
          <View style={[styles.fill, { width: `${progress * 100}%` }]} />
        </Animated.View>
      </View>
      <Animated.View style={[styles.times, fade, { opacity: touched ? 1 : 0.6 }]} pointerEvents="none">
        <Text style={styles.time}>{formatTime(shown)}</Text>
        <Text style={styles.time}>{formatTime(duration)}</Text>
      </Animated.View>
    </View>
  );
}

const grow = { transitionProperty: 'all', transitionDuration: 200 } as const;

const styles = StyleSheet.create({
  area: { height: 30, justifyContent: 'center' },
  bar: {
    height: 6,
    marginHorizontal: 0,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    overflow: 'hidden',
  },
  barTouched: { height: 16, marginHorizontal: -GROWTH },
  fill: { height: '100%', backgroundColor: 'rgba(255, 255, 255, 0.85)' },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { color: colors.text, fontSize: 12, fontWeight: '500', fontVariant: ['tabular-nums'] },
});
