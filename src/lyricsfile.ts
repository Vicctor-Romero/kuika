type Cue = { text: string; start: number; end: number | null };
type Line = Cue & { words: Cue[] };

/** A silence longer than this after a line gets a blank line of its own. */
const QUIET_MS = 5000;

const FIELD = /^( *)(- )?(text|start_ms|end_ms): ?(.*)$/;

/**
 * Turns LRCLIB's own format, which has the time of each word, into enhanced LRC. The format is
 * YAML, but always written by the same program: this reads that layout and nothing else.
 */
export function lyricsfileToLrc(file: string): string | null {
  const lines: Line[] = [];
  let inside = false;

  for (const row of file.split('\n')) {
    if (/^[a-z_]+:/.test(row)) {
      inside = row.startsWith('lines:');
      continue;
    }
    const match = inside ? FIELD.exec(row) : null;
    if (!match) {
      continue;
    }
    // "- text" opens a line and "  - text" a word; their other fields sit two spaces deeper.
    const isWord = match[1].length + (match[2] ? 2 : 0) > 2;
    const line = lines[lines.length - 1];
    if (match[2] && isWord) {
      line?.words.push({ text: '', start: 0, end: null });
    } else if (match[2]) {
      lines.push({ text: '', start: 0, end: null, words: [] });
    }
    const owner = lines[lines.length - 1];
    const cue = isWord ? owner?.words[owner.words.length - 1] : owner;
    if (!cue) {
      return null;
    }
    if (match[3] === 'text') cue.text = unquote(match[4]);
    else if (match[3] === 'start_ms') cue.start = Number(match[4]);
    else cue.end = match[4] === '' || match[4] === 'null' ? null : Number(match[4]);
  }

  const times = lines.flatMap((line) => [line, ...line.words]).flatMap((cue) => [cue.start, cue.end ?? 0]);
  if (lines.length === 0 || times.some((time) => !Number.isFinite(time) || time < 0)) {
    return null;
  }

  lines.sort((a, b) => a.start - b.start);
  return lines
    .flatMap((line, index) => {
      const words = line.words.map((word) => `<${stamp(word.start)}>${word.text}`).join('');
      const close = words && line.end !== null ? `<${stamp(line.end)}>` : '';
      const next = lines[index + 1];
      const quiet = next && line.end !== null && next.start - line.end > QUIET_MS;
      return [
        `[${stamp(line.start)}]${words ? words + close : line.text}`,
        ...(quiet && line.end !== null ? [`[${stamp(line.end)}]`] : []),
      ];
    })
    .join('\n');
}

function stamp(ms: number): string {
  const whole = Math.round(ms);
  const pad = (value: number, size: number) => String(value).padStart(size, '0');
  return `${pad(Math.floor(whole / 60000), 2)}:${pad(Math.floor(whole / 1000) % 60, 2)}.${pad(whole % 1000, 3)}`;
}

function unquote(value: string): string {
  if (value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replace(/''/g, "'");
  }
  if (value.startsWith('"') && value.endsWith('"')) {
    try {
      return JSON.parse(value) as string;
    } catch {
      return value.slice(1, -1);
    }
  }
  return value;
}
