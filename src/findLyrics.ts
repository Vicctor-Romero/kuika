import type { Track } from '../modules/music-folder';

const SEARCH_URL = 'https://lrclib.net/api/search';
const TIMEOUT_MS = 12000;

/** Timed lyrics only fit a recording of the same length. */
const SAME_RECORDING_SECONDS = 2;

export type Candidate = {
  trackName: string;
  artistName: string;
  duration: number;
  syncedLyrics: string | null;
  plainLyrics: string | null;
};

type Song = Pick<Track, 'title' | 'artist' | 'folder' | 'duration'>;

/**
 * Looks for the lyrics of a song in LRCLIB, a free public library. Only the title and the
 * artist leave the phone. Returns null when it has none; throws when it cannot be reached.
 */
export async function findLyrics(song: Song): Promise<string | null> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${SEARCH_URL}?${searchFor(song)}`, { signal: abort.signal });
    if (!response.ok) {
      throw new Error(`LRCLIB answered ${response.status}`);
    }
    return bestLyrics(song, (await response.json()) as Candidate[]);
  } finally {
    clearTimeout(timer);
  }
}

export function searchFor(song: Song): string {
  const title = cleanTitle(song.title);
  const fields = song.artist
    ? { track_name: title, artist_name: firstArtist(song.artist) }
    : { q: title };
  return Object.entries(fields)
    .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
    .join('&');
}

/** Timed lyrics of the same recording if there are any, otherwise plain ones of the song. */
export function bestLyrics(song: Song, candidates: Candidate[]): string | null {
  const distance = (candidate: Candidate) => Math.abs(candidate.duration - song.duration);
  const ranked = candidates
    .filter((candidate) => song.artist !== '' || isNamedIn(song, candidate))
    .sort((a, b) => distance(a) - distance(b));

  const timed = ranked.find((candidate) => candidate.syncedLyrics && distance(candidate) <= SAME_RECORDING_SECONDS);
  return timed?.syncedLyrics ?? ranked.find((candidate) => candidate.plainLyrics)?.plainLyrics ?? null;
}

/** Without tags, a result counts only if the file or its folder name both the song and the artist. */
function isNamedIn(song: Song, candidate: Candidate): boolean {
  const names = simplify(`${song.folder} ${song.title}`);
  const track = simplify(candidate.trackName);
  const artist = simplify(firstArtist(candidate.artistName));
  return track !== '' && artist !== '' && names.includes(track) && names.includes(artist);
}

/** "01 - Song (Official Video) [HD]" becomes "Song". */
function cleanTitle(title: string): string {
  const cleaned = title
    .replace(/^\d{1,3}\s*[-._]\s*|^0\d\s+/, '')
    .replace(/\s*[([][^)\]]*[)\]]/g, '')
    .replace(/\s+(?:feat|ft)\.?\s.*$/i, '')
    .replace(/\s+-\s+[^-]*remaster[^-]*$/i, '')
    .trim();
  return cleaned || title;
}

function firstArtist(artist: string): string {
  return artist.split(/\s*(?:[,;&]|\sfeat\.?\s|\sft\.?\s)\s*/i)[0].trim() || artist;
}

function simplify(text: string): string {
  return ` ${text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()} `.replace(/^ +$/, '');
}
