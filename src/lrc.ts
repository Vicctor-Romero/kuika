export type Word = {
  /** Seconds from the start of the song. */
  start: number;
  end: number;
  /** Ends in a space when one follows it. */
  text: string;
};

export type LyricLine = {
  /** Seconds from the start of the song. */
  time: number;
  /** Empty for a break nobody sings over. */
  text: string;
  /** When each word is sung, if the lyrics say so. */
  words?: Word[];
};

export type Lyrics =
  | { timed: true; lines: LyricLine[] }
  | { timed: false; lines: string[] };

const STAMP = /^\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/;
const WORD = /<(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?>([^<]*)/g;
const INFO_TAG = /^\[[a-z#]+:.*\]$/i;

/** How long the last word of a line lasts when the lyrics do not say it. */
const LAST_WORD_SECONDS = 1;

/**
 * Reads lyrics. LRC (`[mm:ss.xx]words`, as Aeri writes it) comes back timed and sorted, with
 * the time of each word if it is enhanced LRC (`<mm:ss.xx>word`). Anything else comes back as
 * plain lines.
 */
export function parseLyrics(raw: string): Lyrics {
  const timed: LyricLine[] = [];
  const plain: string[] = [];

  for (const rawLine of raw.replace(/\r/g, '').split('\n')) {
    let rest = rawLine.trim();
    const times: number[] = [];
    // One line can carry several stamps when it is sung more than once.
    for (let match = STAMP.exec(rest); match; match = STAMP.exec(rest)) {
      times.push(seconds(match));
      rest = rest.slice(match[0].length);
    }
    const words = parseWords(rest);
    const text = (words ? words.map((word) => word.text).join('') : rest.replace(WORD, '$4')).trim();

    if (times.length > 0) {
      for (const time of times) {
        timed.push(words && times.length === 1 ? { time, text, words } : { time, text });
      }
    } else if (!INFO_TAG.test(text)) {
      plain.push(text);
    }
  }

  if (timed.length > 0) {
    timed.sort((a, b) => a.time - b.time);
    return { timed: true, lines: timed };
  }
  return { timed: false, lines: trimBlankEdges(plain) };
}

/** 3 with the time of each word, 2 with the time of each line, 1 for plain text. */
export function detail(lyrics: Lyrics): 1 | 2 | 3 {
  if (!lyrics.timed) {
    return 1;
  }
  return lyrics.lines.some((line) => line.words) ? 3 : 2;
}

function parseWords(text: string): Word[] | null {
  if (!text.trimStart().startsWith('<')) {
    return null;
  }
  const words: Word[] = [];
  let open = false;
  for (const match of text.matchAll(WORD)) {
    const start = seconds(match);
    const previous = words[words.length - 1];
    if (previous && open) {
      previous.end = Math.max(previous.start, start);
    }
    // Some files put the space before the word instead of after it.
    if (previous && /^\s/.test(match[4]) && !previous.text.endsWith(' ')) {
      previous.text += ' ';
    }
    const word = match[4].trim();
    // A stamp with no word marks where the one before it stops.
    open = word !== '';
    if (open) {
      words.push({ start, end: start + LAST_WORD_SECONDS, text: /\s$/.test(match[4]) ? `${word} ` : word });
    }
  }
  return words.length > 0 ? words : null;
}

function seconds(match: RegExpExecArray | RegExpMatchArray): number {
  return Number(match[1]) * 60 + Number(match[2]) + (match[3] ? Number(`0.${match[3]}`) : 0);
}

function trimBlankEdges(lines: string[]): string[] {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start] === '') start++;
  while (end > start && lines[end - 1] === '') end--;
  return lines.slice(start, end);
}

/** Index of the line being sung at `now`, given when each one starts, or -1 before the first. */
export function activeLine(times: number[], now: number): number {
  'worklet';
  let low = 0;
  let high = times.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (times[middle] <= now) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found;
}
