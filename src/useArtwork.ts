import { useEffect, useState } from 'react';

import MusicFolder from '../modules/music-folder';

/** Covers found since the app opened, so a list does not ask for them again while it scrolls. */
const known = new Map<string, string | null>();

/** File URI of the cover stored in the song's tags, or null while loading or when it has none. */
export function useArtwork(uri: string | undefined): string | null {
  const [, setLoaded] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!uri || known.has(uri)) {
      return;
    }
    let current = true;
    MusicFolder.artwork(uri)
      .then((file) => {
        known.set(uri, file);
        if (current) setLoaded(uri);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [uri]);

  return uri ? (known.get(uri) ?? null) : null;
}
