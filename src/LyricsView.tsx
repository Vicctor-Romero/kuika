import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { activeLine } from './lrc';
import { LyricsRow } from './LyricsRow';
import { colors } from './theme';
import type { LyricsState } from './useLyrics';

/** How long the view stops following the song after the user scrolls it by hand. */
const HOLD_AFTER_DRAG_MS = 4000;
/** The next line comes up a moment before it is sung. */
const LEAD_SECONDS = 0.15;
/** Where the line being sung sits, from the top. */
const ANCHOR = 0.1;

/** Give the view a `key` per song: its scroll position belongs to one. */
type Props = {
  state: LyricsState;
  translation: string[] | null;
  clock: SharedValue<number>;
  onRetry: () => void;
  onSeek: (seconds: number) => void;
  /** false to ignore a tap on a line. */
  canSeek: () => boolean;
};

export function LyricsView({ state, translation, clock, onRetry, onSeek, canSeek }: Props) {
  const lyrics = state.status === 'ready' ? state.lyrics : null;
  const times = useMemo(() => (lyrics?.timed ? lyrics.lines.map((line) => line.time) : []), [lyrics]);
  const [active, setActive] = useState(-1);
  const [browsing, setBrowsing] = useState(false);
  const [height, setHeight] = useState(0);

  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const places = useRef<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useAnimatedReaction(
    () => activeLine(times, clock.get() + LEAD_SECONDS),
    (now, before) => {
      if (now !== before) scheduleOnRN(setActive, now);
    }
  );

  const follow = useCallback(() => {
    const y = active < 0 ? 0 : places.current[active];
    if (y !== undefined && !browsing) {
      scroll.current?.scrollTo({ y, animated: true });
    }
  }, [active, browsing]);

  useEffect(follow, [follow]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const hold = useCallback(() => {
    clearTimeout(timer.current);
    setBrowsing(true);
  }, []);
  const release = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setBrowsing(false), HOLD_AFTER_DRAG_MS);
  }, []);

  const place = useCallback((index: number, y: number) => {
    places.current[index] = y;
  }, []);
  const press = useCallback(
    (index: number) => {
      if (canSeek()) {
        clearTimeout(timer.current);
        setBrowsing(false);
        onSeek(times[index]);
      }
    },
    [canSeek, onSeek, times]
  );

  if (!lyrics) {
    return (
      <View style={[styles.fill, styles.empty]}>
        {state.status === 'searching' ? <Text style={styles.emptyText}>Looking for the lyrics...</Text> : null}
        {state.status === 'none' ? <Text style={styles.emptyText}>No lyrics found for this song</Text> : null}
        {state.status === 'unreachable' ? (
          <>
            <Text style={styles.emptyText}>Could not look for the lyrics</Text>
            <Pressable onPress={onRetry} hitSlop={12}>
              <Text style={styles.retry}>Try again</Text>
            </Pressable>
          </>
        ) : null}
      </View>
    );
  }

  const translate = (text: string, index: number) => {
    const translated = translation?.[index];
    return translated && translated.toLowerCase() !== text.toLowerCase() ? translated : null;
  };

  return (
    <ScrollView
      ref={scroll}
      style={styles.fill}
      // Room for the first line to start, and the last one to end, where the song is followed.
      contentContainerStyle={[styles.content, { paddingTop: height * ANCHOR, paddingBottom: height * 0.7 }]}
      scrollIndicatorInsets={{ right: 1 }}
      showsVerticalScrollIndicator={false}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      // The lines move when the lyrics or their translation appear: find the current one again.
      onContentSizeChange={() => requestAnimationFrame(follow)}
      onScrollBeginDrag={hold}
      onScrollEndDrag={release}
      onMomentumScrollEnd={release}>
      {lyrics.timed
        ? lyrics.lines.map((line, index) => (
            <LyricsRow
              key={index}
              index={index}
              line={line}
              translation={translate(line.text, index)}
              // Beyond these every line looks the same, so it does not have to be drawn again.
              distance={Math.max(-2, Math.min(5, index - active))}
              browsing={browsing}
              clock={clock}
              onPress={press}
              onPlace={place}
            />
          ))
        : lyrics.lines.map((line, index) => (
            <View key={index} style={styles.plainRow}>
              <Text style={styles.plain}>{line}</Text>
              {translate(line, index) ? <Text style={styles.plainTranslation}>{translate(line, index)}</Text> : null}
            </View>
          ))}
      {state.status === 'ready' && state.fromWeb ? <Text style={styles.credit}>Lyrics from LRCLIB</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 32 },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 12, paddingBottom: 180 },
  emptyText: { color: colors.text, opacity: 0.6, fontSize: 16 },
  retry: { color: colors.text, fontSize: 16, fontWeight: '700' },
  plainRow: { paddingVertical: 4 },
  plain: { color: colors.text, fontSize: 21, lineHeight: 29, fontWeight: '700' },
  plainTranslation: { color: colors.text, opacity: 0.55, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  credit: { color: colors.text, opacity: 0.4, fontSize: 12, marginTop: 28 },
});
