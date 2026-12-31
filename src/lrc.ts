export type LyricLine = {
  /** Seconds from the start of the song. */
  time: number;
  /** Empty for a break nobody sings over. */
  text: string;
};

export type Lyrics =
  | { timed: true; lines: LyricLine[] }
  | { timed: false; lines: string[] };

const STAMP = /^\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/;
const WORD_STAMP = /<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g;
const INFO_TAG = /^\[[a-z#]+:.*\]$/i;

/**
 * Reads the lyrics tag of a file. LRC (`[mm:ss.xx]words`, as Aeri writes it) comes back
 * timed and sorted; anything else comes back as plain lines.
 */
export function parseLyrics(raw: string): Lyrics {
  const timed: LyricLine[] = [];
  const plain: string[] = [];

  for (const rawLine of raw.replace(/\r/g, '').split('\n')) {
    let rest = rawLine.trim();
    const times: number[] = [];
    // One line can carry several stamps when it is sung more than once.
    for (let match = STAMP.exec(rest); match; match = STAMP.exec(rest)) {
      const fraction = match[3] ? Number(`0.${match[3]}`) : 0;
      times.push(Number(match[1]) * 60 + Number(match[2]) + fraction);
      rest = rest.slice(match[0].length);
    }
    const text = rest.replace(WORD_STAMP, '').trim();

    if (times.length > 0) {
      for (const time of times) {
        timed.push({ time, text });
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

function trimBlankEdges(lines: string[]): string[] {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start] === '') start++;
  while (end > start && lines[end - 1] === '') end--;
  return lines.slice(start, end);
}

/** Index of the line being sung at `seconds`, or -1 before the first one. */
export function activeLine(lines: LyricLine[], seconds: number): number {
  let low = 0;
  let high = lines.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lines[middle].time <= seconds) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found;
}
