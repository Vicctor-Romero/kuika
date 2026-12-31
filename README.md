<div align="center">
  <img src="assets/logo.svg" alt="Kuika logo: a song scroll with five golden petals" width="180">
  <h1>Kuika</h1>
  <p><strong>Your own music, with lyrics that follow along.</strong></p>
  <p>A small iPhone player for the songs you already have in a folder.</p>
</div>

<p align="center">
  <img src="docs/welcome.png" alt="Welcome screen with the Kuika logo and a button to choose a folder" width="30%">
  &nbsp;
  <img src="docs/library.png" alt="Library with songs grouped by folder and a mini player at the bottom" width="30%">
  &nbsp;
  <img src="docs/lyrics.png" alt="Now playing screen with the line being sung highlighted" width="30%">
</p>

## The name

*Kuika* (also written *cuica*) means **to sing** in Nahuatl.

The logo is a song scroll, the curl that Mesoamerican codices draw coming out of the mouth of someone who speaks or sings. Its petals come from *in xochitl in cuicatl*, "the flower and the song", the Nahuatl way of saying poetry.

## What it does

- **Plays a folder.** Pick one in Files, such as a folder in iCloud Drive, and Kuika remembers it. Each subfolder shows up as an album or playlist.
- **Follows the lyrics.** The line being sung lights up and the screen scrolls with it. Tap a line to jump there.
- **Keeps playing** in the background, with controls on the lock screen.
- **Reads what is in the file:** title, artist, album, cover and lyrics. No account, no server, no tracking.

It looks for M4A, MP3, AAC, FLAC, WAV, AIFF and CAF files.

### Lyrics

Kuika reads the lyrics tag of each file. Lyrics in [LRC format](https://en.wikipedia.org/wiki/LRC_(file_format)) are synced with the song:

```
[00:04.00]The radio hums an old refrain
[00:08.00]We left the map on the kitchen table
```

Lyrics without times are shown as plain text.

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

Expo and React Native, in TypeScript, with a small Swift module for what only iOS can do.

| Path | What is there |
| --- | --- |
| `App.tsx` | Library and mini player |
| `src/NowPlaying.tsx` | Now playing screen |
| `src/LyricsView.tsx`, `src/lrc.ts` | Synced lyrics and the LRC parser |
| `src/player.ts` | Queue and playback, on top of `expo-audio` |
| `modules/music-folder` | Swift module: folder access, tags, lyrics and covers |
| `modules/lyrics-translator` | Swift module: on-device translation (iOS 18 or later), not used by the app yet |

## Next

- [ ] Translated lyrics under each line
- [ ] Look up lyrics online when the file has none

Kuika is a personal project in an early version, so expect rough edges.

## License

[MIT](LICENSE)
