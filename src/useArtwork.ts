import { useEffect, useState } from 'react';

import MusicFolder from '../modules/music-folder';

/** File URI of the cover stored in the song's tags, or null while loading or when it has none. */
export function useArtwork(uri: string | undefined): string | null {
  const [artwork, setArtwork] = useState<string | null>(null);

  useEffect(() => {
    setArtwork(null);
    if (!uri) {
      return;
    }
    let current = true;
    MusicFolder.artwork(uri)
      .then((file) => {
        if (current) setArtwork(file);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [uri]);

  return artwork;
}
