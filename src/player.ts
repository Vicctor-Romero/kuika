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

/** Replaces the queue with `tracks` and starts playing the one at `index`. */
export function playQueue(tracks: Track[], index: number) {
  playlist.clear();
  for (const track of tracks) {
    playlist.add({ uri: track.uri, name: track.title });
  }
  playlist.skipTo(index);
  playlist.play();
  // No metadata passed: the lock screen shows the title, artist and cover of each file's tags.
  playlist.setActiveForLockScreen(true, undefined, {
    showNextTrack: true,
    showPreviousTrack: true,
    showSeekForward: false,
    showSeekBackward: false,
  });
}

/** Changes the songs after the current one, which keeps playing: the player allows it only there. */
export function replaceUpcoming(tracks: Track[]) {
  if (!playlist.playing) {
    playlist.pause();
  }
  for (let index = playlist.trackCount - 1; index > playlist.currentIndex; index--) {
    playlist.remove(index);
  }
  for (const track of tracks) {
    playlist.add({ uri: track.uri, name: track.title });
  }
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
  if (playlist.currentTime > 3 || playlist.currentIndex === 0) {
    playlist.seekTo(0);
  } else {
    playlist.previous();
  }
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
