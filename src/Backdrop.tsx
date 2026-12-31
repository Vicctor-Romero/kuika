import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { colors } from './theme';

const TURN_MS = 120000;

/** The cover, blurred and dark, turning slowly behind the lyrics. */
export function Backdrop({ artwork }: { artwork: string | null }) {
  const { width, height } = useWindowDimensions();
  const turn = useSharedValue(0);

  useEffect(() => {
    turn.set(withRepeat(withTiming(360, { duration: TURN_MS, easing: Easing.linear }), -1));
  }, [turn]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));

  // Big enough to cover the corners of the screen at any angle.
  const side = Math.ceil(Math.hypot(width, height));
  const square = { width: side, height: side, left: (width - side) / 2, top: (height - side) / 2 };

  return (
    <View style={[StyleSheet.absoluteFill, styles.base]} pointerEvents="none">
      {artwork ? (
        <Animated.View key={artwork} entering={FadeIn.duration(500)} style={StyleSheet.absoluteFill}>
          <Animated.Image source={{ uri: artwork }} blurRadius={90} style={[styles.cover, square, spin]} />
        </Animated.View>
      ) : null}
      <View style={[StyleSheet.absoluteFill, styles.shade]} />
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.surface, overflow: 'hidden' },
  cover: { position: 'absolute' },
  // Dark enough to read over a white cover.
  shade: { backgroundColor: 'rgba(0, 0, 0, 0.66)' },
});
