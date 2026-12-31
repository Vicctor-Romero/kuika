export type Track = {
  /** File URI, ready for the audio player. */
  uri: string;
  /** Folder of the file inside the music folder ("" for the top level). An album or playlist. */
  folder: string;
  fileName: string;
  /** From the file's tags; the file name when it has none. */
  title: string;
  artist: string;
  album: string;
  /** Seconds. 0 while the file is not on this device. */
  duration: number;
  /** false while iCloud has not brought the file to this device yet. */
  downloaded: boolean;
};
