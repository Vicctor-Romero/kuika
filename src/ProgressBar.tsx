import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Animated from 'react-native-reanimated';

import { formatTime, playlist } from './player';
import { colors, fade } from './theme';

/** How much wider the bar gets on each side while it is touched. */
const GROWTH = 8;

/** Give it a `key` per song, so a song that ends under the finger lets go of the bar. */
type Props = { time: number; duration: number; onSliding: (sliding: boolean) => void };

/** The time of the song. It follows the finger, and the song goes there when the finger lifts. */
export function ProgressBar({ time, duration, onSliding }: Props) {
  const [width, setWidth] = useState(0);
  const [touched, setTouched] = useState(false);
  /** Stays after the finger lifts until the song gets there, so the bar does not jump back. */
  const [chosen, setChosen] = useState<number | null>(null);
  const left = useRef(0);

  useEffect(() => () => onSliding(false), [onSliding]);

  const timeAt = (event: GestureResponderEvent) => {
    const x = event.nativeEvent.pageX - left.current;
    return Math.min(1, Math.max(0, (x + GROWTH) / (width + GROWTH * 2))) * duration;
  };
  const touch = (touching: boolean) => {
    setTouched(touching);
    onSliding(touching);
  };

  const shown = chosen ?? time;
  const progress = duration > 0 ? Math.min(1, shown / duration) : 0;

  return (
    <View>
      <View
        style={styles.area}
        hitSlop={{ top: 8, bottom: 16 }}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => duration > 0}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => {
          left.current = event.nativeEvent.pageX - event.nativeEvent.locationX;
          touch(true);
          setChosen(timeAt(event));
        }}
        onResponderMove={(event) => setChosen(timeAt(event))}
        onResponderRelease={(event) => {
          const goal = timeAt(event);
          touch(false);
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
