import { useMemo } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut, type SharedValue } from 'react-native-reanimated';

import type { Lyrics } from './lrc';
import { colors } from './theme';
import { useActiveLine } from './useActiveLine';

type Props = { lyrics: Lyrics | null; clock: SharedValue<number>; onPress: () => void };

/** The line being sung, under the cover. Opens the lyrics. */
export function CurrentLine({ lyrics, clock, onPress }: Props) {
  const times = useMemo(() => (lyrics?.timed ? lyrics.lines.map((line) => line.time) : []), [lyrics]);
  const active = useActiveLine(times, clock);

  let text = '';
  if (lyrics) {
    text = lyrics.timed ? lyrics.lines[active]?.text || '♪' : 'Show lyrics';
  }

  return (
    <Pressable style={styles.box} onPress={onPress} disabled={!lyrics} accessibilityLabel={text}>
      <Animated.Text
        key={text}
        entering={FadeIn.duration(250)}
        exiting={FadeOut.duration(150)}
        style={styles.text}
        // A line that is fading out is already gone for React, and would swallow the touch.
        pointerEvents="none"
        numberOfLines={2}>
        {text}
      </Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Room for a long line in two rows, so that nothing moves when one comes.
  box: { height: 50, justifyContent: 'center' },
  text: {
    position: 'absolute',
    left: 0,
    right: 0,
    color: colors.text,
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '700',
    textAlign: 'center',
  },
});
