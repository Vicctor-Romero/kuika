import { NativeModule, requireNativeModule } from 'expo';

import type { Track } from './MusicFolder.types';

declare class MusicFolderModule extends NativeModule<{}> {
  /** Opens the Files picker. Resolves with the folder's name, or null when canceled. */
  pickFolder(): Promise<string | null>;
  /** Opens the folder picked in an earlier launch. Its name, or null when there is none. */
  restoreFolder(): string | null;
  /** Every audio file under the folder, sorted by folder and file name. */
  scan(): Promise<Track[]>;
  /** Lyrics stored in the file's tags: LRC or plain words. */
  lyrics(uri: string): Promise<string | null>;
  /** File URI of the cover stored in the file's tags. */
  artwork(uri: string): Promise<string | null>;
}

export default requireNativeModule<MusicFolderModule>('MusicFolder');
