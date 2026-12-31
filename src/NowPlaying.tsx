import type { AudioPlaylistStatus } from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import type { Track } from '../modules/music-folder';
import { Backdrop } from './Backdrop';
import { Controls } from './Controls';
import { LyricsView } from './LyricsView';
import { playlist } from './player';
import { colors } from './theme';
import { useArtwork } from './useArtwork';
import { useClock } from './useClock';
import { useLyrics } from './useLyrics';
import type { Queue } from './useQueue';
import { useTranslation } from './useTranslation';

/** The controls go away after this long without a touch, to leave the lyrics alone. */
const HIDE_CONTROLS_MS = 4000;
const SLIDE_MS = 320;
/** Dragging down this far, or this fast, closes the screen. */
const CLOSE_DISTANCE = 120;
const CLOSE_VELOCITY = 800;

type Props = {
  track: Track;
  status: AudioPlaylistStatus;
  queue: Queue;
  /** Called when the screen has already slid away. */
  onClose: () => void;
};

export function NowPlaying({ track, status, queue, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const artwork = useArtwork(track.uri);
  const clock = useClock(status);

  const { state, retry } = useLyrics(track);
  const lyrics = state.status === 'ready' ? state.lyrics : null;
  const settled = state.status === 'ready' && state.settled;
  const texts = useMemo(() => {
    if (!lyrics || !settled) {
      return null;
    }
    return lyrics.timed ? lyrics.lines.map((line) => line.text) : lyrics.lines;
  }, [lyrics, settled]);
  const translation = useTranslation(texts);

  // Nothing to read, or nothing moving: the controls stay.
  const canHide = status.playing && lyrics !== null && lyrics.timed;
  const [touches, setTouches] = useState(0);
  const [idle, setIdle] = useState(false);
  const controls = !idle || !canHide;
  useEffect(() => {
    setIdle(false);
    if (!canHide) {
      return;
    }
    const timer = setTimeout(() => setIdle(true), HIDE_CONTROLS_MS);
    return () => clearTimeout(timer);
  }, [canHide, touches]);

  // A tap that brings the controls back does nothing else, even if it lands on a line.
  const woke = useRef(false);
  const touch = useCallback(() => {
    woke.current = !controls;
    setTouches((count) => count + 1);
  }, [controls]);
  const canSeek = useCallback(() => !woke.current, []);
  const seek = useCallback((seconds: number) => {
    playlist.seekTo(seconds);
  }, []);

  const slide = useSharedValue(height);
  useEffect(() => {
    slide.set(withTiming(0, { duration: SLIDE_MS }));
  }, [slide]);
  const close = useCallback(() => {
    slide.set(
      withTiming(height, { duration: SLIDE_MS }, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(onClose);
      })
    );
  }, [slide, height, onClose]);
  const drag = usePanGesture({
    activeOffsetY: [-10, 10],
    onUpdate: (event) => {
      'worklet';
      slide.set(Math.max(0, event.translationY));
    },
    onDeactivate: (event) => {
      'worklet';
      if (event.translationY > CLOSE_DISTANCE || event.velocityY > CLOSE_VELOCITY) {
        scheduleOnRN(close);
      } else {
        slide.set(withTiming(0));
      }
    },
  });
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: slide.get() }] }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.sheet, sheet]} onTouchStart={touch} accessibilityViewIsModal>
      <Backdrop artwork={artwork} />

      <GestureDetector gesture={drag}>
        <View style={{ paddingTop: insets.top }}>
          <Pressable style={styles.grabberHit} onPress={close} hitSlop={12} accessibilityLabel="Close">
            <View style={styles.grabber} />
          </Pressable>
          <View style={styles.header}>
            {artwork ? <Image source={{ uri: artwork }} style={styles.cover} /> : <View style={styles.cover} />}
            <View style={styles.titles}>
              <Text style={styles.title} numberOfLines={1}>
                {track.title}
              </Text>
              <Text style={styles.artist} numberOfLines={1}>
                {track.artist || track.album || track.fileName}
              </Text>
            </View>
          </View>
        </View>
      </GestureDetector>

      <LyricsView
        key={track.uri}
        state={state}
        translation={translation.lines}
        clock={clock}
        onRetry={retry}
        onSeek={seek}
        canSeek={canSeek}
      />

      <Controls
        status={status}
        duration={status.duration || track.duration}
        queue={queue}
        translation={translation}
        visible={controls}
        bottom={insets.bottom}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: { borderTopLeftRadius: 40, borderTopRightRadius: 40, borderCurve: 'continuous', overflow: 'hidden' },
  grabberHit: { alignItems: 'center', paddingTop: 8, paddingBottom: 14 },
  grabber: { width: 56, height: 5, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.35)' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 32, paddingBottom: 12 },
  cover: { width: 72, height: 72, borderRadius: 10, backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  titles: { flex: 1 },
  title: { color: colors.text, fontSize: 17, fontWeight: '600' },
  artist: { color: colors.text, opacity: 0.6, fontSize: 16, marginTop: 1 },
});
