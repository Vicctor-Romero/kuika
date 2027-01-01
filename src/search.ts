import type { Track } from '../modules/music-folder';

/** The songs with every word of the query in their title, artist or album. */
export function searchTracks(tracks: Track[], query: string): Track[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return tracks;
  }
  return tracks.filter((track) => {
    const text = plain(`${track.title} ${track.artist} ${track.album}`);
    return words.every((word) => text.includes(word));
  });
}

/** The letters people type: "cancion" finds "Canción", "borns" finds "BØRNS" and "dont" finds "Don’t". */
function plain(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’‘´`]/g, '')
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae');
}
