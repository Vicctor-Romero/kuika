import type { AudioPlaylistStatus } from 'expo-audio';
import { SymbolView, type SFSymbol } from 'expo-symbols';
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
  /** The lyrics fill the screen, behind the controls. */
  reading: boolean;
  onToggleLyrics: () => void;
  visible: boolean;
  bottom: number;
  onHeight: (height: number) => void;
};

/** Progress bar and buttons, at the bottom of the player. */
export function Controls(props: Props) {
  const { status, duration, queue, translation, reading, onToggleLyrics, visible, bottom, onHeight } = props;
  const [barWidth, setBarWidth] = useState(0);
  const progress = duration > 0 ? Math.min(1, status.currentTime / duration) : 0;

  return (
    <Animated.View
      style={[styles.controls, fade, { paddingBottom: bottom + 6, opacity: visible ? 1 : 0 }]}
      onLayout={(event) => onHeight(event.nativeEvent.layout.height)}
      pointerEvents={visible ? 'auto' : 'none'}>
      <Animated.View style={[styles.shade, fade, { opacity: reading ? 1 : 0 }]} pointerEvents="none" />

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
        <Pressable onPress={previousOrRestart} hitSlop={12} accessibilityLabel="Previous">
          <SymbolView name="backward.fill" size={34} tintColor={colors.text} />
        </Pressable>
        <Pressable onPress={togglePlay} hitSlop={12} accessibilityLabel={status.playing ? 'Pause' : 'Play'}>
          <SymbolView name={status.playing ? 'pause.fill' : 'play.fill'} size={46} tintColor={colors.text} />
        </Pressable>
        <Pressable onPress={() => playlist.next()} hitSlop={12} accessibilityLabel="Next">
          <SymbolView name="forward.fill" size={34} tintColor={colors.text} />
        </Pressable>
      </View>

      <View style={styles.toggles}>
        <Toggle
          icon="shuffle"
          on={queue.shuffle}
          onPress={queue.toggleShuffle}
          label={queue.shuffle ? 'Turn shuffle off' : 'Turn shuffle on'}
        />
        {reading && translation.available ? (
          <Toggle
            icon="translate"
            on={translation.on}
            working={translation.working}
            onPress={translation.toggle}
            label={translation.on ? 'Hide translation' : 'Show translation'}
          />
        ) : null}
        <Toggle
          icon="quote.bubble"
          on={reading}
          onPress={onToggleLyrics}
          label={reading ? 'Hide lyrics' : 'Show lyrics'}
        />
      </View>
    </Animated.View>
  );
}

type ToggleProps = { icon: SFSymbol; on: boolean; working?: boolean; onPress: () => void; label: string };

function Toggle({ icon, on, working, onPress, label }: ToggleProps) {
  return (
    <Pressable style={[styles.toggle, on && styles.toggleOn]} onPress={onPress} hitSlop={10} accessibilityLabel={label}>
      {working ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <SymbolView name={icon} size={21} tintColor={colors.text} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  controls: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 32 },
  shade: {
    position: 'absolute',
    top: -72,
    left: 0,
    right: 0,
    bottom: 0,
    experimental_backgroundImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0), black 32%)',
  },
  barHit: { paddingVertical: 12 },
  bar: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.25)', overflow: 'hidden' },
  barFill: { height: 6, backgroundColor: 'rgba(255, 255, 255, 0.85)' },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { color: colors.text, opacity: 0.6, fontSize: 12, fontWeight: '500', fontVariant: ['tabular-nums'] },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 56, marginTop: 6, height: 64 },
  toggles: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, height: 44 },
  toggle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  toggleOn: { backgroundColor: 'rgba(255, 255, 255, 0.22)' },
});
