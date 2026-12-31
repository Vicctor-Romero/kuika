import { NativeModule, requireNativeModule } from 'expo';

export type TranslationStatus = 'installed' | 'supported' | 'unsupported';

declare class LyricsTranslatorModule extends NativeModule<{}> {
  /** false before iOS 18. */
  readonly isSupported: boolean;
  /** Language of the text ("en", "ja"...), or null when it is not clear. */
  detectLanguage(text: string): string | null;
  /** "supported" means iOS will ask to download the language first. */
  status(source: string, target: string): Promise<TranslationStatus>;
  /** One translation per line, in the same order. Blank lines come back blank. */
  translate(lines: string[], source: string, target: string): Promise<string[]>;
}

export default requireNativeModule<LyricsTranslatorModule>('LyricsTranslator');
