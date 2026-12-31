import { useAudioPlaylistStatus } from 'expo-audio';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import MusicFolder, { type Track } from './modules/music-folder';
import { NowPlaying } from './src/NowPlaying';
import { formatTime, playlist, togglePlay } from './src/player';
import { colors } from './src/theme';
import { useArtwork } from './src/useArtwork';
import { useQueue } from './src/useQueue';

export default function App() {
  return (
    <GestureHandlerRootView style={styles.screen}>
      <SafeAreaProvider>
        <Library />
        <StatusBar style="light" />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

type Section = { title: string; data: Track[] };

function Library() {
  const insets = useSafeAreaInsets();
  const [folder, setFolder] = useState<string | null>(() => MusicFolder.restoreFolder());
  const [tracks, setTracks] = useState<Track[]>([]);
  const [scanning, setScanning] = useState(false);
  const queue = useQueue();
  const [open, setOpen] = useState(false);
  const status = useAudioPlaylistStatus(playlist);
  const close = useCallback(() => setOpen(false), []);

  const scan = useCallback(async () => {
    setScanning(true);
    try {
      setTracks(await MusicFolder.scan());
    } finally {
      setScanning(false);
    }
  }, []);

  useEffect(() => {
    // The folder kept from an earlier launch. One picked later is scanned by chooseFolder.
    if (MusicFolder.restoreFolder()) {
      scan();
    }
  }, [scan]);

  const chooseFolder = useCallback(async () => {
    const picked = await MusicFolder.pickFolder();
    if (picked) {
      setTracks([]);
      setFolder(picked);
      scan();
    }
  }, [scan]);

  const sections = useMemo<Section[]>(() => {
    const byFolder = new Map<string, Track[]>();
    for (const track of tracks) {
      const list = byFolder.get(track.folder);
      if (list) list.push(track);
      else byFolder.set(track.folder, [track]);
    }
    return [...byFolder].map(([title, data]) => ({ title: title || 'Songs', data }));
  }, [tracks]);

  const waiting = useMemo(() => tracks.filter((track) => !track.downloaded).length, [tracks]);
  const current: Track | undefined = queue.tracks[status.currentIndex];

  if (!folder) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <Image source={require('./assets/splash-icon.png')} style={styles.logo} />
        <Text style={styles.brand}>Kuika</Text>
        <Text style={styles.hint}>Choose the folder where your music lives. A folder in iCloud Drive works.</Text>
        <Pressable style={styles.primary} onPress={chooseFolder}>
          <Text style={styles.primaryText}>Choose folder</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerTitles}>
          <Text style={styles.heading} numberOfLines={1}>
            {folder}
          </Text>
          <Text style={styles.count}>
            {tracks.length} {tracks.length === 1 ? 'song' : 'songs'}
            {waiting > 0 ? `, ${waiting} still coming from iCloud` : ''}
          </Text>
        </View>
        {scanning ? <ActivityIndicator color={colors.secondary} /> : null}
        <Pressable onPress={chooseFolder} hitSlop={12} accessibilityLabel="Change folder">
          <SymbolView name="folder" size={24} tintColor={colors.secondary} />
        </Pressable>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(track) => track.uri}
        refreshing={false}
        onRefresh={scan}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 96 }}
        extraData={current?.uri}
        renderSectionHeader={({ section }) => <Text style={styles.sectionTitle}>{section.title}</Text>}
        renderItem={({ item, section }) => (
          <Pressable
            style={styles.row}
            disabled={!item.downloaded}
            // The queue is the album or playlist the song is in, without the songs still in iCloud.
            onPress={() => queue.play(item, section.data.filter((track) => track.downloaded))}>
            <View style={styles.rowTitles}>
              <Text
                style={[styles.rowTitle, !item.downloaded && styles.dim, item.uri === current?.uri && styles.playing]}
                numberOfLines={1}>
                {item.title}
              </Text>
              {item.artist ? (
                <Text style={[styles.rowArtist, !item.downloaded && styles.dim]} numberOfLines={1}>
                  {item.artist}
                </Text>
              ) : null}
            </View>
            {item.downloaded ? (
              <Text style={styles.rowTime}>{formatTime(item.duration)}</Text>
            ) : (
              <SymbolView name="icloud.and.arrow.down" size={18} tintColor={colors.faint} />
            )}
          </Pressable>
        )}
        ListEmptyComponent={
          scanning ? undefined : <Text style={styles.empty}>No songs in this folder yet. Pull down to look again.</Text>
        }
      />

      {current ? (
        <MiniPlayer track={current} playing={status.playing} bottom={insets.bottom} onOpen={() => setOpen(true)} />
      ) : null}
      {current && open ? <NowPlaying track={current} status={status} queue={queue} onClose={close} /> : null}
    </View>
  );
}

type MiniPlayerProps = { track: Track; playing: boolean; bottom: number; onOpen: () => void };

function MiniPlayer({ track, playing, bottom, onOpen }: MiniPlayerProps) {
  const artwork = useArtwork(track.uri);
  return (
    <Pressable style={[styles.mini, { bottom: bottom + 8 }]} onPress={onOpen}>
      {artwork ? <Image source={{ uri: artwork }} style={styles.miniCover} /> : <View style={styles.miniCover} />}
      <View style={styles.rowTitles}>
        <Text style={styles.miniTitle} numberOfLines={1}>
          {track.title}
        </Text>
        {track.artist ? (
          <Text style={styles.rowArtist} numberOfLines={1}>
            {track.artist}
          </Text>
        ) : null}
      </View>
      <Pressable
        onPress={togglePlay}
        hitSlop={10}
        accessibilityLabel={playing ? 'Pause' : 'Play'}>
        <SymbolView name={playing ? 'pause.fill' : 'play.fill'} size={26} tintColor={colors.text} />
      </Pressable>
      <Pressable onPress={() => playlist.next()} hitSlop={10} accessibilityLabel="Next">
        <SymbolView name="forward.fill" size={24} tintColor={colors.text} />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36 },
  logo: { width: 180, height: 180 },
  brand: { color: colors.text, fontSize: 40, fontWeight: '800' },
  hint: { color: colors.secondary, fontSize: 16, lineHeight: 22, textAlign: 'center', marginTop: 12 },
  primary: { marginTop: 28, backgroundColor: colors.accent, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 28 },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  headerTitles: { flex: 1 },
  heading: { color: colors.text, fontSize: 30, fontWeight: '800' },
  count: { color: colors.secondary, fontSize: 13, marginTop: 2 },
  sectionTitle: {
    color: colors.secondary,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 6,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 10 },
  rowTitles: { flex: 1 },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: '600' },
  rowArtist: { color: colors.secondary, fontSize: 13, marginTop: 2 },
  rowTime: { color: colors.faint, fontSize: 13, fontVariant: ['tabular-nums'] },
  dim: { color: colors.faint },
  playing: { color: colors.accent },
  empty: { color: colors.secondary, fontSize: 15, textAlign: 'center', marginTop: 60, paddingHorizontal: 36 },
  mini: {
    position: 'absolute',
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 10,
    paddingRight: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  miniCover: { width: 44, height: 44, borderRadius: 8, backgroundColor: colors.border },
  miniTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
});
