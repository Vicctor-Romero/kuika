import type { Track } from '../modules/music-folder';
import { detail, parseLyrics, type Lyrics } from './lrc';
import { lyricsfileToLrc } from './lyricsfile';

const SEARCH_URL = 'https://lrclib.net/api/search';
const TIMEOUT_MS = 12000;

/** Timed lyrics only fit a recording of the same length. */
const SAME_RECORDING_SECONDS = 2;

/** How far apart two versions of the lyrics can start a line and still follow the same song. */
const SAME_TIMING_SECONDS = 1;

export type Candidate = {
  trackName: string;
  artistName: string;
  duration: number;
  hasWordSync?: boolean;
  /** LRCLIB's own format, the only one with the time of each word. */
  lyricsfile?: string | null;
  syncedLyrics: string | null;
  plainLyrics: string | null;
};

type Song = Pick<Track, 'title' | 'artist' | 'folder' | 'duration'>;

/**
 * Looks for the lyrics of a song in LRCLIB, a free public library. Only the title and the
 * artist leave the phone. When some are `known` already, it only returns the same ones timed
 * in more detail. Returns null when there is nothing; throws when it cannot be reached.
 */
export async function findLyrics(song: Song, known: Lyrics | null = null): Promise<string | null> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${SEARCH_URL}?${searchFor(song)}`, { signal: abort.signal });
    if (!response.ok) {
      throw new Error(`LRCLIB answered ${response.status}`);
    }
    return bestLyrics(song, (await response.json()) as Candidate[], known);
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

/** The most detailed lyrics: timed by word, then by line, then plain. */
export function bestLyrics(song: Song, candidates: Candidate[], known: Lyrics | null = null): string | null {
  const distance = (candidate: Candidate) => Math.abs(candidate.duration - song.duration);
  const ranked = candidates
    .filter((candidate) => song.artist !== '' || isNamedIn(song, candidate))
    .sort((a, b) => distance(a) - distance(b));
  const same = ranked.filter((candidate) => distance(candidate) <= SAME_RECORDING_SECONDS);

  // Read one at a time: the first that works is the answer.
  const options: (() => string | null | undefined)[] = [
    ...same.map((candidate) => () => candidate.hasWordSync && candidate.lyricsfile ? lyricsfileToLrc(candidate.lyricsfile) : null),
    ...same.map((candidate) => () => candidate.syncedLyrics),
    ...ranked.map((candidate) => () => candidate.plainLyrics),
  ];
  for (const option of options) {
    const raw = option();
    const lyrics = raw ? parseLyrics(raw) : null;
    if (raw && lyrics && lyrics.lines.length > 0 && (!known || improves(known, lyrics))) {
      return raw;
    }
  }
  return null;
}

/** More detailed than the known lyrics, with the same words at the same moments. */
function improves(known: Lyrics, found: Lyrics): boolean {
  if (detail(found) <= detail(known)) {
    return false;
  }
  const words = new Set(textsOf(found).flatMap(wordsOf));
  const expected = textsOf(known).flatMap(wordsOf);
  if (expected.filter((word) => words.has(word)).length < expected.length * 0.7) {
    return false;
  }
  if (!known.timed || !found.timed) {
    return true;
  }
  const starts = new Map<string, number[]>();
  for (const line of found.lines) {
    const text = simplify(line.text);
    starts.set(text, [...(starts.get(text) ?? []), line.time]);
  }
  const gaps = known.lines
    .filter((line) => line.text !== '')
    .map((line) => (starts.get(simplify(line.text)) ?? []).map((time) => Math.abs(time - line.time)))
    .filter((options) => options.length > 0)
    .map((options) => Math.min(...options));
  return gaps.length > 0 && gaps.filter((gap) => gap <= SAME_TIMING_SECONDS).length > gaps.length / 2;
}

function textsOf(lyrics: Lyrics): string[] {
  return lyrics.timed ? lyrics.lines.map((line) => line.text) : lyrics.lines;
}

function wordsOf(text: string): string[] {
  return simplify(text).split(' ').filter(Boolean);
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

/** Lowercase words without accents or punctuation, with a space on each side to match whole words. */
function simplify(text: string): string {
  const words = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return words && ` ${words} `;
}
