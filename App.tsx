import { useAudioPlaylistStatus } from 'expo-audio';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Keyboard, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import MusicFolder, { type Track } from './modules/music-folder';
import { Cover } from './src/Cover';
import { LibraryHeader } from './src/LibraryHeader';
import { MINI_PLAYER_SPACE, MiniPlayer } from './src/MiniPlayer';
import { NowPlaying } from './src/NowPlaying';
import { formatTime, playlist } from './src/player';
import { searchTracks } from './src/search';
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

type Section = {
  title: string;
  /** Every song of the folder: what plays after the one tapped, also in a search. */
  songs: Track[];
  /** The ones on screen. */
  data: Track[];
};

function Library() {
  const insets = useSafeAreaInsets();
  const [folder, setFolder] = useState<string | null>(() => MusicFolder.restoreFolder());
  const [tracks, setTracks] = useState<Track[]>([]);
  const [scanning, setScanning] = useState(false);
  const [query, setQuery] = useState('');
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
      setQuery('');
      setFolder(picked);
      scan();
    }
  }, [scan]);

  const folders = useMemo(() => {
    const byFolder = new Map<string, Track[]>();
    for (const track of tracks) {
      const list = byFolder.get(track.folder);
      if (list) list.push(track);
      else byFolder.set(track.folder, [track]);
    }
    return [...byFolder];
  }, [tracks]);

  const sections = useMemo<Section[]>(
    () =>
      folders
        .map(([title, songs]) => ({ title: title || 'Songs', songs, data: searchTracks(songs, query) }))
        .filter((section) => section.data.length > 0),
    [folders, query]
  );

  // The songs still in iCloud are left out of the queue.
  const ready = useMemo(() => tracks.filter((track) => track.downloaded), [tracks]);
  const waiting = tracks.length - ready.length;
  const current: Track | undefined = queue.tracks[status.currentIndex];

  const { play } = queue;
  const playSong = useCallback(
    (track: Track, songs: Track[]) => {
      Keyboard.dismiss();
      play(
        track,
        songs.filter((song) => song.downloaded)
      );
    },
    [play]
  );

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
      <SectionList
        sections={sections}
        keyExtractor={(track) => track.uri}
        refreshing={false}
        onRefresh={scan}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + MINI_PLAYER_SPACE + 16 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        extraData={current?.uri}
        ListHeaderComponent={
          <LibraryHeader
            title={folder}
            count={
              `${tracks.length} ${tracks.length === 1 ? 'song' : 'songs'}` +
              (waiting > 0 ? `, ${waiting} still coming from iCloud` : '')
            }
            scanning={scanning}
            onChangeFolder={chooseFolder}
            query={query}
            onSearch={setQuery}
            playable={ready.length > 0}
            onPlayAll={(mixed) => queue.playAll(ready, mixed)}
          />
        }
        renderSectionHeader={({ section }) => <Text style={styles.sectionTitle}>{section.title}</Text>}
        windowSize={7}
        renderItem={({ item, section }) => (
          <TrackRow track={item} songs={section.songs} playing={item.uri === current?.uri} onPlay={playSong} />
        )}
        ListEmptyComponent={
          tracks.length > 0 ? (
            <Text style={styles.empty}>No songs match “{query.trim()}”.</Text>
          ) : scanning ? undefined : (
            <Text style={styles.empty}>No songs in this folder yet. Pull down to look again.</Text>
          )
        }
      />

      {current ? (
        <MiniPlayer track={current} playing={status.playing} bottom={insets.bottom} onOpen={() => setOpen(true)} />
      ) : null}
      {current && open ? <NowPlaying track={current} status={status} queue={queue} onClose={close} /> : null}
    </View>
  );
}

type TrackRowProps = {
  track: Track;
  /** The album or playlist the song is in. */
  songs: Track[];
  playing: boolean;
  onPlay: (track: Track, songs: Track[]) => void;
};

const TrackRow = memo(function TrackRow({ track, songs, playing, onPlay }: TrackRowProps) {
  const artwork = useArtwork(track.downloaded ? track.uri : undefined);
  return (
    <Pressable
      style={styles.row}
      disabled={!track.downloaded}
      onPress={() => onPlay(track, songs)}>
      <View style={!track.downloaded && styles.waiting}>
        <Cover artwork={artwork} size={48} radius={6} />
      </View>
      <View style={styles.rowTitles}>
        <Text
          style={[styles.rowTitle, !track.downloaded && styles.dim, playing && styles.playing]}
          numberOfLines={1}>
          {track.title}
        </Text>
        {track.artist ? (
          <Text style={[styles.rowArtist, !track.downloaded && styles.dim]} numberOfLines={1}>
            {track.artist}
          </Text>
        ) : null}
      </View>
      {track.downloaded ? (
        <Text style={styles.rowTime}>{formatTime(track.duration)}</Text>
      ) : (
        <SymbolView name="icloud.and.arrow.down" size={18} tintColor={colors.faint} />
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36 },
  logo: { width: 180, height: 180 },
  brand: { color: colors.text, fontSize: 40, fontWeight: '800' },
  hint: { color: colors.secondary, fontSize: 16, lineHeight: 22, textAlign: 'center', marginTop: 12 },
  primary: { marginTop: 28, backgroundColor: colors.accent, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 28 },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 6 },
  waiting: { opacity: 0.4 },
  rowTitles: { flex: 1 },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: '600' },
  rowArtist: { color: colors.secondary, fontSize: 13, marginTop: 2 },
  rowTime: { color: colors.faint, fontSize: 13, fontVariant: ['tabular-nums'] },
  dim: { color: colors.faint },
  playing: { color: colors.accent },
  empty: { color: colors.secondary, fontSize: 15, textAlign: 'center', marginTop: 60, paddingHorizontal: 36 },
});
