import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import MusicFolder from '../modules/music-folder';
import { activeLine, parseLyrics, type Lyrics } from './lrc';
import { playlist } from './player';
import { colors } from './theme';

/** How long the view stops following the song after the user scrolls it by hand. */
const HOLD_AFTER_DRAG_MS = 4000;

type Props = {
  uri: string;
  currentTime: number;
};

export function LyricsView({ uri, currentTime }: Props) {
  const [lyrics, setLyrics] = useState<Lyrics | null | undefined>(undefined);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<number[]>([]);
  const height = useRef(0);
  const holdUntil = useRef(0);

  useEffect(() => {
    let current = true;
    setLyrics(undefined);
    offsets.current = [];
    holdUntil.current = 0;
    scroll.current?.scrollTo({ y: 0, animated: false });
    MusicFolder.lyrics(uri)
      .then((raw) => {
        if (current) setLyrics(raw ? parseLyrics(raw) : null);
      })
      .catch(() => {
        if (current) setLyrics(null);
      });
    return () => {
      current = false;
    };
  }, [uri]);

  const active = useMemo(
    () => (lyrics?.timed ? activeLine(lyrics.lines, currentTime) : -1),
    [lyrics, currentTime]
  );

  useEffect(() => {
    if (active < 0 || Date.now() < holdUntil.current) {
      return;
    }
    const y = offsets.current[active];
    if (y !== undefined) {
      scroll.current?.scrollTo({ y: Math.max(0, y - height.current * 0.35), animated: true });
    }
  }, [active]);

  if (lyrics === undefined) {
    return <View style={styles.fill} />;
  }
  if (lyrics === null || lyrics.lines.length === 0) {
    return (
      <View style={[styles.fill, styles.empty]}>
        <Text style={styles.emptyText}>No lyrics in this file</Text>
      </View>
    );
  }

  return (
    <ScrollView
      ref={scroll}
      style={styles.fill}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      onLayout={(event) => {
        height.current = event.nativeEvent.layout.height;
      }}
      onScrollBeginDrag={() => {
        holdUntil.current = Date.now() + HOLD_AFTER_DRAG_MS;
      }}>
      {lyrics.timed
        ? lyrics.lines.map((line, index) => (
            <Pressable
              key={index}
              onLayout={(event) => {
                offsets.current[index] = event.nativeEvent.layout.y;
              }}
              onPress={() => {
                holdUntil.current = 0;
                playlist.seekTo(line.time);
              }}>
              {line.text === '' ? (
                <View style={styles.gap} />
              ) : (
                <Text style={[styles.line, index === active && styles.activeLine]}>{line.text}</Text>
              )}
            </Pressable>
          ))
        : lyrics.lines.map((line, index) =>
            line === '' ? (
              <View key={index} style={styles.gap} />
            ) : (
              <Text key={index} style={[styles.line, styles.plainLine]}>
                {line}
              </Text>
            )
          )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 160 },
  empty: { alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: colors.faint, fontSize: 15 },
  line: {
    color: colors.faint,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: '700',
    paddingVertical: 8,
  },
  activeLine: { color: colors.text },
  plainLine: { color: colors.text, fontSize: 19, lineHeight: 27, fontWeight: '600', paddingVertical: 3 },
  gap: { height: 28 },
});
