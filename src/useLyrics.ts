import { useCallback, useEffect, useState } from 'react';

import MusicFolder, { type Track } from '../modules/music-folder';
import { findLyrics } from './findLyrics';
import { parseLyrics, type Lyrics } from './lrc';
import { readSaved, save } from './saved';

export type LyricsState =
  | { status: 'loading' | 'searching' | 'none' | 'unreachable' }
  | { status: 'ready'; lyrics: Lyrics; fromWeb: boolean };

/** Lyrics of a song: the ones in its file, else the ones saved before, else the ones in LRCLIB. */
export function useLyrics(track: Track): { state: LyricsState; retry: () => void } {
  const [state, setState] = useState<LyricsState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const { uri, title, artist, folder, duration } = track;

  useEffect(() => {
    let current = true;
    const show = (next: LyricsState) => {
      if (current) setState(next);
    };

    (async () => {
      show({ status: 'loading' });
      const own = read(await MusicFolder.lyrics(uri).catch(() => null));
      if (own) {
        return show({ status: 'ready', lyrics: own, fromWeb: false });
      }

      const key = [artist, title, Math.round(duration)].join('\n');
      const saved = read(readSaved('lyrics', key));
      if (saved) {
        return show({ status: 'ready', lyrics: saved, fromWeb: true });
      }

      show({ status: 'searching' });
      try {
        const raw = await findLyrics({ title, artist, folder, duration });
        const found = read(raw);
        if (raw && found) {
          save('lyrics', key, raw);
          show({ status: 'ready', lyrics: found, fromWeb: true });
        } else {
          show({ status: 'none' });
        }
      } catch {
        show({ status: 'unreachable' });
      }
    })();

    return () => {
      current = false;
    };
  }, [uri, title, artist, folder, duration, attempt]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  return { state, retry };
}

function read(raw: string | null): Lyrics | null {
  const lyrics = raw ? parseLyrics(raw) : null;
  return lyrics && lyrics.lines.length > 0 ? lyrics : null;
}
