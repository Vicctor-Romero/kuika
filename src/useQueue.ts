import { useCallback, useState } from 'react';

import type { Track } from '../modules/music-folder';
import { playlist, playQueue, replaceUpcoming } from './player';
import { readSaved, save } from './saved';

const SETTING = 'shuffle';

export type Queue = {
  /** The songs in the player, in the order they play. */
  tracks: Track[];
  shuffle: boolean;
  play: (track: Track, folder: Track[]) => void;
  toggleShuffle: () => void;
};

/** What plays: the songs of one folder, in order or shuffled. */
export function useQueue(): Queue {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [folder, setFolder] = useState<Track[]>([]);
  const [shuffle, setShuffle] = useState(() => readSaved('settings', SETTING) === 'on');

  const play = useCallback(
    (track: Track, songs: Track[]) => {
      const order = shuffle ? [track, ...shuffled(without(songs, track))] : songs;
      setFolder(songs);
      setTracks(order);
      playQueue(order, order.indexOf(track));
    },
    [shuffle]
  );

  const toggleShuffle = useCallback(() => {
    save('settings', SETTING, shuffle ? 'off' : 'on');
    setShuffle(!shuffle);

    // The songs up to the current one stay, so it keeps playing and "previous" still works.
    const played = tracks.slice(0, playlist.currentIndex + 1);
    const current = played[played.length - 1];
    if (!current) {
      return;
    }
    const upcoming = shuffle ? folder.slice(folder.indexOf(current) + 1) : shuffled(without(folder, current));
    replaceUpcoming(upcoming);
    setTracks([...played, ...upcoming]);
  }, [shuffle, tracks, folder]);

  return { tracks, shuffle, play, toggleShuffle };
}

function without(tracks: Track[], track: Track): Track[] {
  return tracks.filter((item) => item !== track);
}

function shuffled(tracks: Track[]): Track[] {
  const mixed = [...tracks];
  for (let index = mixed.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [mixed[index], mixed[other]] = [mixed[other], mixed[index]];
  }
  return mixed;
}
