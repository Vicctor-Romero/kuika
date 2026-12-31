import type { AudioPlaylistStatus } from 'expo-audio';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { formatTime, playlist, previousOrRestart, togglePlay } from './player';
import { colors, fade } from './theme';
import type { Queue } from './useQueue';
import type { Translation } from './useTranslation';

type Props = {
  status: AudioPlaylistStatus;
  duration: number;
  queue: Queue;
  translation: Translation;
  visible: boolean;
  bottom: number;
};

/** Progress bar and buttons, over the end of the lyrics. */
export function Controls({ status, duration, queue, translation, visible, bottom }: Props) {
  const [barWidth, setBarWidth] = useState(0);
  const progress = duration > 0 ? Math.min(1, status.currentTime / duration) : 0;

  return (
    <Animated.View
      style={[styles.controls, fade, { paddingBottom: bottom + 20, opacity: visible ? 1 : 0 }]}
      pointerEvents={visible ? 'auto' : 'none'}>
      <Pressable
        style={styles.barHit}
        onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}
        onPress={(event) => {
          if (barWidth > 0 && duration > 0) {
            playlist.seekTo((event.nativeEvent.locationX / barWidth) * duration);
          }
        }}>
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${progress * 100}%` }]} />
        </View>
      </Pressable>
      <View style={styles.times}>
        <Text style={styles.time}>{formatTime(status.currentTime)}</Text>
        <Text style={styles.time}>{formatTime(duration)}</Text>
      </View>
      <View style={styles.buttons}>
        <Pressable
          style={[styles.toggle, styles.left, queue.shuffle && styles.toggleOn]}
          onPress={queue.toggleShuffle}
          hitSlop={10}
          accessibilityLabel={queue.shuffle ? 'Turn shuffle off' : 'Turn shuffle on'}>
          <SymbolView name="shuffle" size={20} tintColor={colors.text} />
        </Pressable>
        <Pressable onPress={previousOrRestart} hitSlop={12} accessibilityLabel="Previous">
          <SymbolView name="backward.fill" size={32} tintColor={colors.text} />
        </Pressable>
        <Pressable onPress={togglePlay} hitSlop={12} accessibilityLabel={status.playing ? 'Pause' : 'Play'}>
          <SymbolView name={status.playing ? 'pause.fill' : 'play.fill'} size={44} tintColor={colors.text} />
        </Pressable>
        <Pressable onPress={() => playlist.next()} hitSlop={12} accessibilityLabel="Next">
          <SymbolView name="forward.fill" size={32} tintColor={colors.text} />
        </Pressable>
        {translation.available ? (
          <Pressable
            style={[styles.toggle, styles.right, translation.on && styles.toggleOn]}
            onPress={translation.toggle}
            hitSlop={10}
            accessibilityLabel={translation.on ? 'Hide translation' : 'Show translation'}>
            {translation.working ? (
              <ActivityIndicator color={colors.text} />
            ) : (
              <SymbolView name="translate" size={20} tintColor={colors.text} />
            )}
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  controls: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 32,
    paddingTop: 72,
    experimental_backgroundImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0), black 32%)',
  },
  barHit: { paddingVertical: 12 },
  bar: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.25)', overflow: 'hidden' },
  barFill: { height: 6, backgroundColor: 'rgba(255, 255, 255, 0.85)' },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { color: colors.text, opacity: 0.6, fontSize: 12, fontWeight: '500', fontVariant: ['tabular-nums'] },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 44, marginTop: 10, height: 56 },
  toggle: {
    position: 'absolute',
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleOn: { backgroundColor: 'rgba(255, 255, 255, 0.22)' },
  left: { left: 0 },
  right: { right: 0 },
});
