<div align="center">
  <img src="assets/logo.svg" alt="Kuika logo: a song scroll with five golden petals" width="180">
  <h1>Kuika</h1>
  <p><strong>Your own music, with lyrics that follow along.</strong></p>
  <p>A small iPhone player for the songs you already have in a folder.</p>
</div>

<p align="center">
  <img src="docs/welcome.png" alt="Welcome screen with the Kuika logo and a button to choose a folder" width="23%">
  &nbsp;
  <img src="docs/library.png" alt="Library with a search field, buttons to play and shuffle, songs with their covers, and a bar with the song playing" width="23%">
  &nbsp;
  <img src="docs/player.png" alt="Player with a big cover and the line being sung under it" width="23%">
  &nbsp;
  <img src="docs/lyrics.png" alt="Lyrics on the whole screen, with the line being sung highlighted and its Spanish translation under it" width="23%">
</p>

## The name

*Kuika* (also written *cuica*) means **to sing** in Nahuatl.

The logo is a song scroll, the curl that Mesoamerican codices draw coming out of the mouth of someone who speaks or sings. Its petals come from *in xochitl in cuicatl*, "the flower and the song", the Nahuatl way of saying poetry.

## What it does

- **Plays a folder.** Pick one in Files, such as a folder in iCloud Drive, and Kuika remembers it. Each subfolder shows up as an album or playlist.
- **Finds a song as you type**, by title, artist or album, with or without accents.
- **Plays everything**, in order or shuffled, with one tap. Shuffle can also change while a song plays, without cutting it.
- **Shows the cover and the line being sung.** Tap the line, or the lyrics button, to read them on the whole screen.
- **Goes to any moment.** Slide the time bar, and the song jumps there when you let go.
- **Follows the lyrics.** Words fill in as they are sung, when their timing is known; otherwise the whole line lights up. Tap a line to jump there.
- **Translates them to Spanish**, under each line. It happens on the phone, and one button shows or hides it.
- **Finds missing lyrics** in [LRCLIB](https://lrclib.net), a free public library, and keeps them for offline use.
- **Keeps playing** in the background, with controls on the lock screen.
- **Reads what is in the file:** title, artist, album, cover and lyrics. No account and no tracking.

It looks for M4A, MP3, AAC, FLAC, WAV, AIFF and CAF files.

### Lyrics

Kuika reads the lyrics tag of each file. Lyrics in [LRC format](https://en.wikipedia.org/wiki/LRC_(file_format)) are synced with the song:

```
[00:04.00]The radio hums an old refrain
[00:08.00]We left the map on the kitchen table
```

Lyrics without times are shown as plain text.

The time of each word can also be there, as in enhanced LRC:

```
[00:04.00]<00:04.00>The <00:04.30>radio <00:04.90>hums
```

When a file has no lyrics, or does not say when each word is sung, Kuika asks LRCLIB with the song's title and artist, or with the file name when it has no tags. Nothing else is sent. Synced lyrics are used only if they belong to a recording of the same length, and they replace the ones in the file only if the words and times match.

The translation uses Apple's Translation framework, so it needs iOS 18 or later. The first time a language comes up, iOS asks to download it. To translate to another language, change `TARGET` in `src/useTranslation.ts`.

## Run it

You need a Mac with Xcode, Node.js and CocoaPods, and an iPhone or simulator with iOS 16.4 or later. Kuika has its own native code, so it does not run in Expo Go.

```sh
git clone https://github.com/Vicctor-Romero/kuika.git
cd kuika
npm install
npx expo run:ios
```

To install it on your own iPhone without a cable, use [EAS Build](https://docs.expo.dev/build/introduction/). It needs an Expo account and a paid Apple Developer account. First, in `app.json`, change `bundleIdentifier` to one of yours and remove `owner`, `extra.eas` and `updates`, which point to my Expo project.

```sh
npx eas-cli init
npx eas-cli update:configure
npx eas-cli device:create
npx eas-cli build --platform ios --profile preview
```

Changes that touch only TypeScript or images can then reach the phone without a new build:

```sh
npx eas-cli update --channel preview --environment preview
```

Changes to native code need a new build and a higher `version` in `app.json`.

## How it is built

Expo and React Native, in TypeScript, with two small Swift modules for what only iOS can do.

| Path | What is there |
| --- | --- |
| `App.tsx`, `src/LibraryHeader.tsx`, `src/search.ts` | Library, with its search and buttons |
| `src/MiniPlayer.tsx` | Bar with the song playing |
| `src/NowPlaying.tsx`, `src/Backdrop.tsx` | Player, with the cover or the lyrics |
| `src/Controls.tsx`, `src/ProgressBar.tsx` | Buttons and time bar |
| `src/Cover.tsx`, `src/useArtwork.ts` | Covers |
| `src/CurrentLine.tsx`, `src/useActiveLine.ts` | The line being sung |
| `src/LyricsView.tsx`, `src/LyricsRow.tsx`, `src/useClock.ts` | Synced lyrics, filled word by word |
| `src/lrc.ts`, `src/lyricsfile.ts` | Readers for LRC and for LRCLIB's own format |
| `src/useLyrics.ts`, `src/findLyrics.ts` | Where the lyrics come from: the file, the phone or LRCLIB |
| `src/useTranslation.ts` | Translation of the lyrics, done once per song |
| `src/saved.ts` | What the app keeps on the phone |
| `src/player.ts`, `src/useQueue.ts` | Playback on top of `expo-audio`, queue and shuffle |
| `modules/music-folder` | Swift module: folder access, tags, lyrics and covers |
| `modules/lyrics-translator` | Swift module: on-device translation (iOS 18 or later) |

## Next

- [ ] Read the tags of FLAC files: they play, but show only the file name

Kuika is a personal project in an early version, so expect rough edges.

## License

[MIT](LICENSE)
