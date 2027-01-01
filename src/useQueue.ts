import { useCallback, useState } from 'react';

import type { Track } from '../modules/music-folder';
import { playlist, playQueue, replaceUpcoming } from './player';
import { readSaved, save } from './saved';

const SETTING = 'shuffle';

export type Queue = {
  /** The songs in the player, in the order they play. */
  tracks: Track[];
  shuffle: boolean;
  /** Plays one song, followed by the others of its folder. */
  play: (track: Track, songs: Track[]) => void;
  /** Plays all the songs: from the first one, or mixed. */
  playAll: (songs: Track[], mixed: boolean) => void;
  toggleShuffle: () => void;
};

/** What plays: a list of songs, in order or shuffled. */
export function useQueue(): Queue {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [source, setSource] = useState<Track[]>([]);
  const [shuffle, setShuffle] = useState(() => readSaved('settings', SETTING) === 'on');

  const start = useCallback((songs: Track[], order: Track[], index: number) => {
    setSource(songs);
    setTracks(order);
    playQueue(order, index);
  }, []);

  const changeShuffle = useCallback((on: boolean) => {
    save('settings', SETTING, on ? 'on' : 'off');
    setShuffle(on);
  }, []);

  const play = useCallback(
    (track: Track, songs: Track[]) => {
      if (shuffle) start(songs, [track, ...shuffled(without(songs, track))], 0);
      else start(songs, songs, songs.indexOf(track));
    },
    [shuffle, start]
  );

  const playAll = useCallback(
    (songs: Track[], mixed: boolean) => {
      changeShuffle(mixed);
      start(songs, mixed ? shuffled(songs) : songs, 0);
    },
    [changeShuffle, start]
  );

  const toggleShuffle = useCallback(() => {
    changeShuffle(!shuffle);

    // The songs up to the current one stay, so it keeps playing and "previous" still works.
    const played = tracks.slice(0, playlist.currentIndex + 1);
    const current = played[played.length - 1];
    if (!current) {
      return;
    }
    const upcoming = shuffle ? source.slice(source.indexOf(current) + 1) : shuffled(without(source, current));
    replaceUpcoming(upcoming);
    setTracks([...played, ...upcoming]);
  }, [shuffle, changeShuffle, tracks, source]);

  return { tracks, shuffle, play, playAll, toggleShuffle };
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
