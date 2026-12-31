import { useCallback, useEffect, useState } from 'react';

import LyricsTranslator from '../modules/lyrics-translator';
import { readSaved, save } from './saved';

/** The language lyrics are translated to. */
const TARGET = 'es';
const SETTING = 'translation';

export type Translation = {
  /** false when there is nothing to translate: already in Spanish, or a language iOS does not know. */
  available: boolean;
  on: boolean;
  working: boolean;
  /** One per line of the lyrics, or null while there is nothing to show. */
  lines: string[] | null;
  toggle: () => void;
};

/** Translates the lines on the phone, once per song: the result is saved. */
export function useTranslation(lines: string[] | null): Translation {
  const [on, setOn] = useState(() => readSaved('settings', SETTING) !== 'off');
  const [source, setSource] = useState<{ language: string; installed: boolean } | null>(null);
  const [translated, setTranslated] = useState<string[] | null>(null);

  useEffect(() => {
    let current = true;
    setSource(null);
    setTranslated(null);
    if (!lines) {
      return;
    }
    const saved = readTranslation(lines);
    if (saved) {
      setTranslated(saved);
      return;
    }
    const language = LyricsTranslator.detectLanguage(lines.join('\n'));
    if (!LyricsTranslator.isSupported || !language || language === TARGET) {
      return;
    }
    LyricsTranslator.status(language, TARGET)
      .then((status) => {
        if (current && status !== 'unsupported') {
          setSource({ language, installed: status === 'installed' });
        }
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [lines]);

  const pending = on && lines !== null && source !== null && translated === null;

  useEffect(() => {
    if (!pending || !lines || !source) {
      return;
    }
    let current = true;
    LyricsTranslator.translate(lines, source.language, TARGET)
      .then((result) => {
        save('translations', keyFor(lines), JSON.stringify(result));
        if (current) setTranslated(result);
      })
      .catch(() => {
        if (!current) {
          return;
        }
        // Tapping the button tries again. When the language was not downloaded it stays off for
        // the next songs too, so iOS does not ask on every one.
        setOn(false);
        if (!source.installed) save('settings', SETTING, 'off');
      });
    return () => {
      current = false;
    };
  }, [pending, lines, source]);

  const toggle = useCallback(() => {
    save('settings', SETTING, on ? 'off' : 'on');
    setOn(!on);
  }, [on]);

  return {
    available: source !== null || translated !== null,
    on,
    working: pending,
    lines: on ? translated : null,
    toggle,
  };
}

function keyFor(lines: string[]): string {
  return [TARGET, ...lines].join('\n');
}

function readTranslation(lines: string[]): string[] | null {
  try {
    const saved: unknown = JSON.parse(readSaved('translations', keyFor(lines)) ?? 'null');
    return Array.isArray(saved) && saved.length === lines.length ? saved : null;
  } catch {
    return null;
  }
}
