import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pressable } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import type { LyricLine, Word } from './lrc';
import { colors, fade } from './theme';

/** The bright copies of a word that fill it. The first ones run ahead and give it a soft edge. */
const LAYERS = [0.2, 0.25, 0.33, 0.5, 1];
const EDGE = 0.07;
const LIFT = 2;

type Props = {
  line: LyricLine;
  translation: string | null;
  /** Lines between this one and the one being sung: 0 for that one, negative once sung. */
  distance: number;
  /** The user is looking around, so every line has to be readable. */
  browsing: boolean;
  clock: SharedValue<number>;
  index: number;
  onPress: (index: number) => void;
  onPlace: (index: number, y: number) => void;
};

export const LyricsRow = memo(function LyricsRow(props: Props) {
  const { line, translation, distance, browsing, clock, index, onPress, onPlace } = props;
  const active = distance === 0;

  if (line.text === '') {
    return (
      <View style={styles.row} onLayout={(event) => onPlace(index, event.nativeEvent.layout.y)}>
        <Animated.Text style={[styles.dots, fade, { opacity: active ? 1 : 0 }]}>● ● ●</Animated.Text>
      </View>
    );
  }

  return (
    <Pressable
      style={styles.row}
      accessibilityLabel={translation ? `${line.text}. ${translation}` : line.text}
      onLayout={(event) => onPlace(index, event.nativeEvent.layout.y)}
      onPress={() => onPress(index)}>
      <Animated.View style={[fade, { opacity: browsing ? 1 : opacityAt(distance) }]}>
        {line.words ? (
          <View style={styles.words}>
            {line.words.map((word, position) =>
              // Only the line being sung moves, and the one before it while it fades.
              distance === 0 || distance === -1 ? (
                <LiveWord key={position} word={word} active={active} clock={clock} />
              ) : (
                <View key={position} style={spaceAfter(word)}>
                  <Text style={[styles.line, styles.dim]}>{word.text.trim()}</Text>
                </View>
              )
            )}
          </View>
        ) : (
          <Animated.Text style={[styles.line, fade, { opacity: active ? 1 : DIM }]}>{line.text}</Animated.Text>
        )}
        {translation ? (
          <Animated.Text style={[styles.translation, fade, { opacity: active ? 0.6 : DIM }]}>{translation}</Animated.Text>
        ) : null}
      </Animated.View>
    </Pressable>
  );
});

type LiveWordProps = { word: Word; active: boolean; clock: SharedValue<number> };

function LiveWord({ word, active, clock }: LiveWordProps) {
  const { start, end } = word;
  const lift = useAnimatedStyle(() => ({
    transform: [{ translateY: -LIFT * progressAt(clock.get(), start, end) }],
  }));
  return (
    <Animated.View style={[spaceAfter(word), lift]}>
      <Text style={[styles.line, styles.dim]}>{word.text.trim()}</Text>
      <Animated.View style={[StyleSheet.absoluteFill, fade, { opacity: active ? 1 : 0 }]}>
        {LAYERS.map((opacity, layer) => (
          <Fill key={layer} word={word} clock={clock} layer={layer} opacity={opacity} />
        ))}
      </Animated.View>
    </Animated.View>
  );
}

type FillProps = { word: Word; clock: SharedValue<number>; layer: number; opacity: number };

/** A window over the word that slides in from the left while the text inside stays in place. */
function Fill({ word, clock, layer, opacity }: FillProps) {
  const { start, end } = word;
  const hidden = (now: number) => {
    'worklet';
    const reach = progressAt(now, start, end) * (1 + EDGE * (LAYERS.length - 1)) - EDGE * layer;
    return 100 * (1 - Math.min(1, Math.max(0, reach)));
  };
  const frame = useAnimatedStyle(() => ({ transform: [{ translateX: `${-hidden(clock.get())}%` }] }));
  const text = useAnimatedStyle(() => ({ transform: [{ translateX: `${hidden(clock.get())}%` }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.window, { opacity }, frame]}>
      <Animated.View style={text}>
        <Text style={styles.line} accessible={false}>
          {word.text.trim()}
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

function progressAt(now: number, start: number, end: number): number {
  'worklet';
  return Math.min(1, Math.max(0, (now - start) / Math.max(0.05, end - start)));
}

function opacityAt(distance: number): number {
  if (distance < 0) {
    return distance === -1 ? 0.7 : 0.25;
  }
  return distance === 0 ? 1 : Math.max(0.4, 1 - distance * 0.13);
}

function spaceAfter(word: Word) {
  return word.text.endsWith(' ') ? styles.space : null;
}

const DIM = 0.4;

const styles = StyleSheet.create({
  row: { paddingVertical: 15 },
  words: { flexDirection: 'row', flexWrap: 'wrap' },
  space: { marginRight: 8 },
  line: { color: colors.text, fontSize: 32, lineHeight: 39, fontWeight: '700' },
  dim: { opacity: DIM },
  window: { overflow: 'hidden' },
  dots: { color: colors.text, fontSize: 16, lineHeight: 28, letterSpacing: 2 },
  translation: { color: colors.text, fontSize: 19, lineHeight: 25, fontWeight: '600', marginTop: 4 },
});
