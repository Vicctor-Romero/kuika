import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useRef, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import type { Track } from '../modules/music-folder';
import { activeLine } from './lrc';
import { playlist } from './player';
import { colors } from './theme';
import { useLyrics } from './useLyrics';
import { useTranslation } from './useTranslation';

/** How long the view stops following the song after the user scrolls it by hand. */
const HOLD_AFTER_DRAG_MS = 4000;

type Props = {
  /** Give the view a `key` per song: its scroll position belongs to one. */
  track: Track;
  currentTime: number;
};

export function LyricsView({ track, currentTime }: Props) {
  const { state, retry } = useLyrics(track);
  const lyrics = state.status === 'ready' ? state.lyrics : null;
  const texts = useMemo(
    () => (lyrics?.timed ? lyrics.lines.map((line) => line.text) : (lyrics?.lines ?? null)),
    [lyrics]
  );
  const translation = useTranslation(texts);

  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<number[]>([]);
  const height = useRef(0);
  const holdUntil = useRef(0);

  const active = useMemo(
    () => (lyrics?.timed ? activeLine(lyrics.lines, currentTime) : -1),
    [lyrics, currentTime]
  );

  const follow = useCallback(() => {
    const y = offsets.current[active];
    if (y !== undefined && Date.now() >= holdUntil.current) {
      scroll.current?.scrollTo({ y: Math.max(0, y - height.current * 0.35), animated: true });
    }
  }, [active]);

  useEffect(follow, [follow]);

  if (state.status !== 'ready' || !texts) {
    return (
      <View style={[styles.fill, styles.empty]}>
        {state.status === 'searching' ? <Text style={styles.emptyText}>Looking for the lyrics...</Text> : null}
        {state.status === 'none' ? <Text style={styles.emptyText}>No lyrics found for this song</Text> : null}
        {state.status === 'unreachable' ? (
          <>
            <Text style={styles.emptyText}>Could not look for the lyrics</Text>
            <Pressable onPress={retry} hitSlop={12}>
              <Text style={styles.retry}>Try again</Text>
            </Pressable>
          </>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      <ScrollView
        ref={scroll}
        style={styles.fill}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        onLayout={(event) => {
          height.current = event.nativeEvent.layout.height;
        }}
        // The lines move when the lyrics or their translation appear: find the current one again.
        onContentSizeChange={() => requestAnimationFrame(follow)}
        onScrollBeginDrag={() => {
          holdUntil.current = Date.now() + HOLD_AFTER_DRAG_MS;
        }}>
        {texts.map((text, index) => {
          const keepOffset = (event: LayoutChangeEvent) => {
            offsets.current[index] = event.nativeEvent.layout.y;
          };
          if (text === '') {
            return <View key={index} style={styles.gap} onLayout={keepOffset} />;
          }
          const translated = translation.lines?.[index];
          const words = (
            <>
              <Text
                style={[styles.line, !lyrics?.timed && styles.plainLine, index === active && styles.activeLine]}>
                {text}
              </Text>
              {translated && translated.toLowerCase() !== text.toLowerCase() ? (
                <Text style={[styles.translation, index === active && styles.activeTranslation]}>{translated}</Text>
              ) : null}
            </>
          );
          if (!lyrics?.timed) {
            return (
              <View key={index} style={styles.plainBlock}>
                {words}
              </View>
            );
          }
          const { time } = lyrics.lines[index];
          return (
            <Pressable
              key={index}
              style={styles.block}
              onLayout={keepOffset}
              onPress={() => {
                holdUntil.current = 0;
                playlist.seekTo(time);
              }}>
              {words}
            </Pressable>
          );
        })}
        {state.fromWeb ? <Text style={styles.credit}>Lyrics from LRCLIB</Text> : null}
      </ScrollView>

      {translation.available ? (
        <Pressable
          style={styles.translate}
          onPress={translation.toggle}
          hitSlop={8}
          accessibilityLabel={translation.on ? 'Hide translation' : 'Show translation'}>
          {translation.working ? (
            <ActivityIndicator color={colors.secondary} />
          ) : (
            <SymbolView name="translate" size={22} tintColor={translation.on ? colors.accent : colors.secondary} />
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 160 },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyText: { color: colors.faint, fontSize: 15 },
  retry: { color: colors.accent, fontSize: 15, fontWeight: '600' },
  block: { paddingVertical: 8 },
  plainBlock: { paddingVertical: 3 },
  line: { color: colors.faint, fontSize: 24, lineHeight: 32, fontWeight: '700' },
  activeLine: { color: colors.text },
  plainLine: { color: colors.text, fontSize: 19, lineHeight: 27, fontWeight: '600' },
  translation: { color: colors.faint, fontSize: 16, lineHeight: 22, fontWeight: '500', marginTop: 2 },
  activeTranslation: { color: colors.accent },
  gap: { height: 28 },
  credit: { color: colors.faint, fontSize: 12, marginTop: 28 },
  translate: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
});
