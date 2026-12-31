import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import { LyricsRow } from './LyricsRow';
import { colors } from './theme';
import { useActiveLine } from './useActiveLine';
import type { LyricsState } from './useLyrics';

/** How long the view stops following the song after the user scrolls it by hand. */
const HOLD_AFTER_DRAG_MS = 4000;
const OPENING_MS = 500;
/** The height of a line that fits in one row, without translation. */
const LINE = 69;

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
  const active = useActiveLine(times, clock);
  const [browsing, setBrowsing] = useState(false);
  const [height, setHeight] = useState(0);

  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const places = useRef<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [openedAt] = useState(() => Date.now());

  const follow = useCallback(() => {
    // Lyrics without times stay where the user leaves them.
    if (browsing || times.length === 0) {
      return;
    }
    // The line before the one being sung stays in view, above it.
    const y = active < 1 ? 0 : places.current[active - 1];
    if (y !== undefined) {
      // Opened in the middle of a song, it starts there instead of traveling from the top.
      scroll.current?.scrollTo({ y, animated: Date.now() - openedAt > OPENING_MS });
    }
  }, [active, browsing, openedAt, times]);

  // The lines get this instead of `follow`, which would draw all of them again on every line.
  const latestFollow = useRef(follow);
  useEffect(() => {
    latestFollow.current = follow;
    follow();
  }, [follow]);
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
      // A touch stops the lines if they were moving.
      latestFollow.current();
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
      // Room for the first line and the last one to be second from the top too.
      contentContainerStyle={[styles.content, { paddingTop: LINE, paddingBottom: Math.max(0, height - LINE * 2) }]}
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
