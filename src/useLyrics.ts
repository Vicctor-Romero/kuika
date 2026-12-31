import { useCallback, useEffect, useState } from 'react';

import MusicFolder, { type Track } from '../modules/music-folder';
import { findLyrics } from './findLyrics';
import { detail, parseLyrics, type Lyrics } from './lrc';
import { readSaved, save } from './saved';

export type LyricsState =
  | { status: 'loading' | 'searching' | 'none' | 'unreachable' }
  | {
      status: 'ready';
      lyrics: Lyrics;
      fromWeb: boolean;
      /** false while a version with the time of each word may still replace this one. */
      settled: boolean;
    };

const LOADING: LyricsState = { status: 'loading' };

/** Songs LRCLIB had nothing better for, so it is asked once each time the app opens. */
const asked = new Set<string>();

/**
 * Lyrics of a song: the ones in its file or the ones saved before. When those do not have the
 * time of each word, or there are none, LRCLIB may have better ones, which are saved.
 */
export function useLyrics(track: Track): { state: LyricsState; retry: () => void } {
  const { uri, title, artist, folder, duration } = track;
  const [loaded, setLoaded] = useState({ uri, state: LOADING });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    const show = (state: LyricsState) => {
      if (current) setLoaded({ uri, state });
    };

    (async () => {
      show(LOADING);
      const key = [artist, title, Math.round(duration)].join('\n');
      const own = read(await MusicFolder.lyrics(uri).catch(() => null));
      const saved = read(readSaved('lyrics', key));
      const fromWeb = saved !== null && (own === null || detail(saved) > detail(own));
      const known = fromWeb ? saved : own;

      if (known && (detail(known) === 3 || asked.has(key))) {
        return show({ status: 'ready', lyrics: known, fromWeb, settled: true });
      }
      show(known ? { status: 'ready', lyrics: known, fromWeb, settled: false } : { status: 'searching' });

      try {
        const raw = await findLyrics({ title, artist, folder, duration }, known);
        const found = read(raw);
        if (raw && found) {
          save('lyrics', key, raw);
          return show({ status: 'ready', lyrics: found, fromWeb: true, settled: true });
        }
        asked.add(key);
        show(known ? { status: 'ready', lyrics: known, fromWeb, settled: true } : { status: 'none' });
      } catch {
        show(known ? { status: 'ready', lyrics: known, fromWeb, settled: true } : { status: 'unreachable' });
      }
    })();

    return () => {
      current = false;
    };
  }, [uri, title, artist, folder, duration, attempt]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  return { state: loaded.uri === uri ? loaded.state : LOADING, retry };
}

function read(raw: string | null): Lyrics | null {
  const lyrics = raw ? parseLyrics(raw) : null;
  return lyrics && lyrics.lines.length > 0 ? lyrics : null;
}
