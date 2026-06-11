import type { ApiTrack, LyricsLine } from "./api";

export function lyricIndex(lyrics: LyricsLine[], progress: number) {
  if (lyrics.length === 0) return -1;
  let active = 0;
  for (let index = 0; index < lyrics.length; index += 1) {
    if (lyrics[index].timeSec <= progress) active = index;
  }
  return active;
}

export function pickLyricsTrackForPlayback(primaryTrack?: ApiTrack, fallbackTrack?: ApiTrack) {
  return primaryTrack ?? fallbackTrack;
}
