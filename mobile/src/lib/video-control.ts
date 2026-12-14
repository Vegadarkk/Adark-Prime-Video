import type { VideoPlayer } from 'expo-video';

// Le lecteur expo-video est un objet natif dont on modifie les propriétés.
// Ces petites fonctions isolent ces modifications des composants React.

export function seekTo(player: VideoPlayer, seconds: number) {
  player.currentTime = Math.max(0, seconds);
}

export function setRate(player: VideoPlayer, rate: number) {
  player.playbackRate = rate;
}

export function togglePlayback(player: VideoPlayer) {
  if (player.playing) player.pause();
  else player.play();
}
