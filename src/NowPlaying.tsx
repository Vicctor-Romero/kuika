import type { AudioPlaylistStatus } from 'expo-audio';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import type { Track } from '../modules/music-folder';
import { LyricsView } from './LyricsView';
import { formatTime, playlist, previousOrRestart, togglePlay } from './player';
import { colors } from './theme';
import { useArtwork } from './useArtwork';

type Props = {
  track: Track;
  status: AudioPlaylistStatus;
  visible: boolean;
  onClose: () => void;
};

export function NowPlaying({ track, status, visible, onClose }: Props) {
  const artwork = useArtwork(track.uri);
  const [barWidth, setBarWidth] = useState(0);
  const duration = status.duration || track.duration;
  const progress = duration > 0 ? Math.min(1, status.currentTime / duration) : 0;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.sheet}>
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
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close">
            <SymbolView name="chevron.down" size={22} tintColor={colors.secondary} />
          </Pressable>
        </View>

        <LyricsView key={track.uri} track={track} currentTime={status.currentTime} />

        <View style={styles.controls}>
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
              <SymbolView name="backward.fill" size={30} tintColor={colors.text} />
            </Pressable>
            <Pressable
              onPress={togglePlay}
              hitSlop={12}
              accessibilityLabel={status.playing ? 'Pause' : 'Play'}>
              <SymbolView name={status.playing ? 'pause.fill' : 'play.fill'} size={42} tintColor={colors.text} />
            </Pressable>
            <Pressable onPress={() => playlist.next()} hitSlop={12} accessibilityLabel="Next">
              <SymbolView name="forward.fill" size={30} tintColor={colors.text} />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 },
  cover: { width: 52, height: 52, borderRadius: 8, backgroundColor: colors.surface },
  titles: { flex: 1 },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  artist: { color: colors.secondary, fontSize: 14, marginTop: 2 },
  controls: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 36,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  barHit: { paddingVertical: 12 },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' },
  barFill: { height: 4, backgroundColor: colors.text },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { color: colors.secondary, fontSize: 12, fontVariant: ['tabular-nums'] },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 48, marginTop: 10 },
});
