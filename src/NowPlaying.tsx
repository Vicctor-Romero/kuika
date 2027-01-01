import type { AudioPlaylistStatus } from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type LayoutRectangle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import type { Track } from '../modules/music-folder';
import { Backdrop } from './Backdrop';
import { Controls } from './Controls';
import { Cover } from './Cover';
import { CurrentLine } from './CurrentLine';
import { LyricsView } from './LyricsView';
import { playlist } from './player';
import { colors, fade } from './theme';
import { useArtwork } from './useArtwork';
import { useClock } from './useClock';
import { useLyrics } from './useLyrics';
import type { Queue } from './useQueue';
import { useTranslation } from './useTranslation';

/** Over the lyrics, the controls go away after this long without a touch. */
const HIDE_CONTROLS_MS = 4000;
const SLIDE_MS = 320;
/** Dragging down this far, or this fast, closes the screen. */
const CLOSE_DISTANCE = 120;
const CLOSE_VELOCITY = 800;

const MARGIN = 32;
const GRABBER_HEIGHT = 27;
const SMALL_COVER = 72;
/** The lyrics fade out over this space, above the controls. */
const FADE_HEIGHT = 80;

type Props = {
  track: Track;
  status: AudioPlaylistStatus;
  queue: Queue;
  /** Called when the screen has already slid away. */
  onClose: () => void;
};

/** The player: the cover with the line being sung, or the lyrics on the whole screen. */
export function NowPlaying({ track, status, queue, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const artwork = useArtwork(track.uri);
  const clock = useClock(status);
  const artist = track.artist || track.album || track.fileName;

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

  const [reading, setReading] = useState(false);
  const toggleLyrics = useCallback(() => setReading((now) => !now), []);

  // Without lyrics that move, or with a finger on the progress bar, the controls stay.
  const [sliding, setSliding] = useState(false);
  const canHide = reading && status.playing && lyrics !== null && lyrics.timed && !sliding;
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
  const dragHeader = useDragToClose(slide, close);
  const dragCover = useDragToClose(slide, close);
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: slide.get() }] }));

  const [controlsHeight, setControlsHeight] = useState(0);
  const [coverSpace, setCoverSpace] = useState<LayoutRectangle | null>(null);
  const top = insets.top + GRABBER_HEIGHT;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.sheet, sheet]} onTouchStart={touch} accessibilityViewIsModal>
      <Backdrop artwork={artwork} />

      <Animated.View
        style={[StyleSheet.absoluteFill, fade, { opacity: reading ? 0 : 1, paddingTop: top, paddingBottom: controlsHeight }]}
        pointerEvents={reading ? 'none' : 'auto'}>
        <GestureDetector gesture={dragCover}>
          <View style={styles.fill}>
            <View style={styles.stage}>
              {/* The cover is drawn over this space, as it also moves to the header of the lyrics. */}
              <View
                style={[styles.coverSpace, { flexBasis: width - MARGIN * 2 }]}
                onLayout={(event) => setCoverSpace(event.nativeEvent.layout)}
              />
              <CurrentLine key={track.uri} lyrics={lyrics} clock={clock} onPress={toggleLyrics} />
            </View>
            <View style={styles.bigTitles}>
              <Text style={styles.bigTitle} numberOfLines={1}>
                {track.title}
              </Text>
              <Text style={styles.bigArtist} numberOfLines={1}>
                {artist}
              </Text>
            </View>
          </View>
        </GestureDetector>
      </Animated.View>

      {reading ? (
        <Animated.View
          entering={FadeIn.duration(300)}
          exiting={FadeOut.duration(200)}
          style={[StyleSheet.absoluteFill, styles.lyrics, { paddingTop: top + SMALL_COVER + 12 }]}>
          <LyricsView
            key={track.uri}
            state={state}
            translation={translation.lines}
            clock={clock}
            onRetry={retry}
            onSeek={seek}
            canSeek={canSeek}
          />
          <Animated.View
            style={[styles.eraser, fade, { height: controlsHeight + FADE_HEIGHT, opacity: controls ? 1 : 0 }]}
            pointerEvents="none">
            <View style={styles.eraserEdge} />
            <View style={styles.eraserBody} />
          </Animated.View>
        </Animated.View>
      ) : null}

      <GestureDetector gesture={dragHeader}>
        <View style={[styles.header, { paddingTop: insets.top }]}>
          <Pressable style={styles.grabberHit} onPress={close} hitSlop={12} accessibilityLabel="Close">
            <View style={styles.grabber} />
          </Pressable>
          {reading ? (
            <Animated.View entering={FadeIn.duration(300)} exiting={FadeOut.duration(150)}>
              <Pressable style={styles.smallTitles} onPress={toggleLyrics} accessibilityLabel="Show cover">
                <Text style={styles.title} numberOfLines={1}>
                  {track.title}
                </Text>
                <Text style={styles.artist} numberOfLines={1}>
                  {artist}
                </Text>
              </Pressable>
            </Animated.View>
          ) : null}
        </View>
      </GestureDetector>

      {coverSpace ? (
        <MovingCover
          artwork={artwork}
          small={reading}
          size={Math.min(width - MARGIN * 2, coverSpace.height)}
          center={{ x: width / 2, y: top + coverSpace.y + coverSpace.height / 2 }}
          smallCenter={{ x: MARGIN + SMALL_COVER / 2, y: top + SMALL_COVER / 2 }}
        />
      ) : null}

      <Controls
        status={status}
        duration={status.duration || track.duration}
        queue={queue}
        translation={translation}
        reading={reading}
        onToggleLyrics={toggleLyrics}
        onSliding={setSliding}
        visible={controls}
        bottom={insets.bottom}
        onHeight={setControlsHeight}
      />
    </Animated.View>
  );
}

function useDragToClose(slide: SharedValue<number>, close: () => void) {
  return usePanGesture({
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
}

type Point = { x: number; y: number };
type MovingCoverProps = { artwork: string | null; small: boolean; size: number; center: Point; smallCenter: Point };

/** The big cover, which shrinks into the corner when the lyrics open. */
function MovingCover({ artwork, small, size, center, smallCenter }: MovingCoverProps) {
  const progress = useSharedValue(small ? 1 : 0);
  useEffect(() => {
    progress.set(withTiming(small ? 1 : 0, { duration: SLIDE_MS }));
  }, [progress, small]);

  const move = useAnimatedStyle(() => {
    const amount = progress.get();
    return {
      transform: [
        { translateX: (smallCenter.x - center.x) * amount },
        { translateY: (smallCenter.y - center.y) * amount },
        { scale: 1 + (SMALL_COVER / size - 1) * amount },
      ],
    };
  });

  return (
    <Animated.View
      style={[styles.moving, { left: center.x - size / 2, top: center.y - size / 2, borderRadius: size * 0.05 }, move]}
      pointerEvents="none">
      <Cover artwork={artwork} size={size} radius={size * 0.05} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sheet: { borderTopLeftRadius: 40, borderTopRightRadius: 40, borderCurve: 'continuous', overflow: 'hidden' },
  // Blended this way black is transparent, so black over the lyrics erases them and the backdrop stays.
  lyrics: { backgroundColor: 'black', mixBlendMode: 'screen' },
  eraser: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  eraserEdge: {
    height: FADE_HEIGHT,
    experimental_backgroundImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0), black)',
  },
  eraserBody: { flex: 1, backgroundColor: 'black' },
  header: { position: 'absolute', top: 0, left: 0, right: 0 },
  grabberHit: { alignItems: 'center', height: GRABBER_HEIGHT, paddingTop: 8 },
  grabber: { width: 56, height: 5, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.35)' },
  smallTitles: {
    height: SMALL_COVER,
    justifyContent: 'center',
    paddingLeft: MARGIN + SMALL_COVER + 13,
    paddingRight: MARGIN,
  },
  title: { color: colors.text, fontSize: 17, fontWeight: '600' },
  artist: { color: colors.text, opacity: 0.6, fontSize: 16, marginTop: 1 },
  stage: { flex: 1, justifyContent: 'center', gap: 10, paddingHorizontal: MARGIN },
  coverSpace: { flexShrink: 1 },
  bigTitles: { paddingHorizontal: MARGIN, paddingTop: 10, paddingBottom: 14 },
  bigTitle: { color: colors.text, fontSize: 23, fontWeight: '700' },
  bigArtist: { color: colors.text, opacity: 0.6, fontSize: 18, marginTop: 2 },
  moving: { position: 'absolute', boxShadow: '0 12px 36px rgba(0, 0, 0, 0.45)' },
});
