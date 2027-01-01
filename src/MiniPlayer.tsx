import { SymbolView } from 'expo-symbols';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import type { Track } from '../modules/music-folder';
import { Cover } from './Cover';
import { playlist, togglePlay } from './player';
import { colors } from './theme';
import { useArtwork } from './useArtwork';

/** Space the bar takes above the bottom inset. */
export const MINI_PLAYER_SPACE = 76;

type Props = { track: Track; playing: boolean; bottom: number; onOpen: () => void };

/** What is playing, in a bar that floats over the list with the colors of the cover. */
export function MiniPlayer({ track, playing, bottom, onOpen }: Props) {
  const artwork = useArtwork(track.uri);
  return (
    <>
      <View style={[styles.fade, { height: bottom + MINI_PLAYER_SPACE + 24 }]} pointerEvents="none" />
      <View style={[styles.bar, { bottom: bottom + 4 }]}>
        <View style={styles.tint} pointerEvents="none">
          {artwork ? <Image source={{ uri: artwork }} blurRadius={90} style={StyleSheet.absoluteFill} /> : null}
          <View style={[StyleSheet.absoluteFill, styles.veil]} />
        </View>
        <Pressable style={styles.song} onPress={onOpen}>
          <Cover artwork={artwork} size={44} radius={10} />
          <View style={styles.titles}>
            <Text style={styles.title} numberOfLines={1}>
              {track.title}
            </Text>
            {track.artist ? (
              <Text style={styles.artist} numberOfLines={1}>
                {track.artist}
              </Text>
            ) : null}
          </View>
        </Pressable>
        <Pressable onPress={togglePlay} hitSlop={10} accessibilityLabel={playing ? 'Pause' : 'Play'}>
          <SymbolView name={playing ? 'pause.fill' : 'play.fill'} size={26} tintColor={colors.text} />
        </Pressable>
        <Pressable onPress={() => playlist.next()} hitSlop={10} accessibilityLabel="Next">
          <SymbolView name="forward.fill" size={24} tintColor={colors.text} />
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  // The songs go dark before they pass behind the bar.
  fade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    experimental_backgroundImage: `linear-gradient(to bottom, rgba(11, 11, 13, 0), ${colors.background} 70%)`,
  },
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingRight: 22,
    borderRadius: 32,
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
  },
  song: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingLeft: 16 },
  tint: {
    ...StyleSheet.absoluteFill,
    borderRadius: 32,
    overflow: 'hidden',
    // Seen through the veil when the song has no cover.
    backgroundColor: '#7a7a84',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  // Gray, so the bar stands out of the list with a black cover and reads well with a white one.
  veil: { backgroundColor: 'rgba(62, 62, 70, 0.7)' },
  titles: { flex: 1 },
  title: { color: colors.text, fontSize: 15, fontWeight: '700' },
  artist: { color: 'rgba(255, 255, 255, 0.75)', fontSize: 13, marginTop: 2 },
});
