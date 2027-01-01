import { useCallback, useState, useSyncExternalStore } from 'react';

import type { Track } from '../modules/music-folder';
import { currentTrack, onTrackChange, playQueue, replaceUpcoming } from './player';
import { readSaved, save } from './saved';

const SETTING = 'shuffle';

export type Queue = {
  current: Track | undefined;
  shuffle: boolean;
  /** Plays one song, followed by the others of its folder. */
  play: (track: Track, songs: Track[]) => void;
  /** Plays all the songs: from the first one, or mixed. */
  playAll: (songs: Track[], mixed: boolean) => void;
  toggleShuffle: () => void;
};

/** What plays: a list of songs, in order or shuffled. */
export function useQueue(): Queue {
  const current = useSyncExternalStore(onTrackChange, currentTrack);
  const [source, setSource] = useState<Track[]>([]);
  const [shuffle, setShuffle] = useState(() => readSaved('settings', SETTING) === 'on');

  const changeShuffle = useCallback((on: boolean) => {
    save('settings', SETTING, on ? 'on' : 'off');
    setShuffle(on);
  }, []);

  const play = useCallback(
    (track: Track, songs: Track[]) => {
      setSource(songs);
      if (shuffle) playQueue([track, ...shuffled(without(songs, track))], 0);
      else playQueue(songs, songs.indexOf(track));
    },
    [shuffle]
  );

  const playAll = useCallback(
    (songs: Track[], mixed: boolean) => {
      changeShuffle(mixed);
      setSource(songs);
      playQueue(mixed ? shuffled(songs) : songs, 0);
    },
    [changeShuffle]
  );

  const toggleShuffle = useCallback(() => {
    changeShuffle(!shuffle);
    // The current song keeps playing and the ones before it stay, so "previous" still works.
    const track = currentTrack();
    if (track) {
      replaceUpcoming(shuffle ? source.slice(source.indexOf(track) + 1) : shuffled(without(source, track)));
    }
  }, [shuffle, changeShuffle, source]);

  return { current, shuffle, play, playAll, toggleShuffle };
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
