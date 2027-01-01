import { createAudioPlaylist, setAudioModeAsync } from 'expo-audio';

import type { Track } from '../modules/music-folder';

/** The one queue of the app. It lives outside React so it survives screen changes. */
export const playlist = createAudioPlaylist({ updateInterval: 250 });

// Keeps playing with the phone locked or silenced, and owns the lock screen controls.
setAudioModeAsync({
  playsInSilentMode: true,
  shouldPlayInBackground: true,
  interruptionMode: 'doNotMix',
}).catch(() => {});

// The player holds only the songs around the current one: with hundreds of them, starting a song takes seconds.
const BEFORE = 10;
const AFTER = 20;

/** The whole queue, in the order it plays. */
let order: Track[] = [];
/** Place of the current song in the queue. */
let position = 0;
/** Place in the queue of the first song the player holds. */
let first = 0;
let loading: ReturnType<typeof setTimeout> | undefined;
/** The current song was loaded to play, not paused. */
let started = false;
const listeners = new Set<() => void>();

/** True also in the moment a song takes to start, when the player says it is not playing. */
function isPlaying(): boolean {
  return playlist.playing || loading !== undefined || (started && playlist.isBuffering);
}

export function currentTrack(): Track | undefined {
  return order[position];
}

/** Calls `listener` each time another song becomes the current one. */
export function onTrackChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function moveTo(next: number) {
  position = next;
  listeners.forEach((listener) => listener());
}

playlist.addListener('trackChanged', () => {
  // With a song about to load, this is about the ones it replaces.
  if (loading === undefined) {
    moveTo(first + playlist.currentIndex);
    fill();
  }
});

/** Replaces the queue with `tracks` and starts playing the one at `index`. */
export function playQueue(tracks: Track[], index: number) {
  order = tracks;
  moveTo(index);
  // Loads after the screen shows the song, and only the last one of several quick taps.
  clearTimeout(loading);
  loading = setTimeout(() => load(true), 0);
}

/** Puts the current song in the player, with the ones around it. */
function load(play: boolean) {
  clearTimeout(loading);
  loading = undefined;
  started = play;
  first = Math.max(0, position - BEFORE);
  playlist.clear();
  order.slice(first, position + 1).forEach(add);
  playlist.skipTo(position - first);
  if (play) {
    playlist.play();
  }
  // No metadata passed: the lock screen shows the title, artist and cover of each file's tags.
  playlist.setActiveForLockScreen(true, undefined, {
    showNextTrack: true,
    showPreviousTrack: true,
    showSeekForward: false,
    showSeekBackward: false,
  });
  fill();
}

/** Adds the songs that are missing after the current one. */
function fill() {
  order.slice(first + playlist.trackCount, position + 1 + AFTER).forEach(add);
}

function add(track: Track) {
  playlist.add({ uri: track.uri, name: track.title });
}

/** Changes the songs after the current one, which keeps playing: the player allows it only there. */
export function replaceUpcoming(tracks: Track[]) {
  order = [...order.slice(0, position + 1), ...tracks];
  if (loading !== undefined) {
    return;
  }
  if (!isPlaying()) {
    playlist.pause();
  }
  for (let index = playlist.trackCount - 1; index > playlist.currentIndex; index--) {
    playlist.remove(index);
  }
  fill();
}

export function togglePlay() {
  if (playlist.playing) {
    playlist.pause();
    return;
  }
  // After the last song ends the queue is empty: load it again from the song it stopped on.
  if (playlist.duration === 0 && playlist.trackCount > 0) {
    playlist.skipTo(playlist.currentIndex);
  }
  playlist.play();
}

/** Back to the start of the song, or to the song before when it has barely started. */
export function previousOrRestart() {
  if (playlist.currentTime > 3 || position === 0) {
    playlist.seekTo(0);
  } else {
    const play = isPlaying();
    moveTo(position - 1);
    load(play);
  }
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
