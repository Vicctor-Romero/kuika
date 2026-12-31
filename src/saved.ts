import { Directory, File, Paths } from 'expo-file-system';

type Kind = 'lyrics' | 'translations' | 'settings';

/** Small text kept on the phone, so what was looked up or translated once works offline. */
export function readSaved(kind: Kind, key: string): string | null {
  try {
    const file = fileFor(kind, key);
    return file.exists ? file.textSync() : null;
  } catch {
    return null;
  }
}

/** Failing to save is not worth an error: the app only has to do the work again. */
export async function save(kind: Kind, key: string, text: string): Promise<void> {
  try {
    new Directory(Paths.document, kind).create({ intermediates: true, idempotent: true });
    await fileFor(kind, key).write(text);
  } catch {}
}

function fileFor(kind: Kind, key: string): File {
  return new File(Paths.document, kind, `${hash(key)}.txt`);
}

/** Two 32-bit FNV-1a runs: a short, safe file name for a key of any length. */
function hash(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x9747b28c;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    a = Math.imul(a ^ code, 0x01000193);
    b = Math.imul(b ^ code, 0x85ebca6b);
  }
  return [a, b].map((part) => (part >>> 0).toString(16).padStart(8, '0')).join('');
}
