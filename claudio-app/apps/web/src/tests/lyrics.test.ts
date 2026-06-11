import { describe, expect, it } from "vitest";
import { lyricIndex, pickLyricsTrackForPlayback } from "../lib/lyrics";
import type { ApiTrack, LyricsLine } from "../lib/api";

const primaryTrack = {
  id: "primary",
  title: "Primary",
  artist: "Artist",
  durationSec: 180,
  source: "local",
  tags: [],
  mood: []
} satisfies ApiTrack;

const secondaryTrack = {
  ...primaryTrack,
  id: "secondary",
  title: "Secondary"
} satisfies ApiTrack;

describe("lyrics helpers", () => {
  it("moves the active lyric line backward when playback progress rewinds", () => {
    const lyrics: LyricsLine[] = [
      { timeSec: 0, text: "first" },
      { timeSec: 5, text: "second" },
      { timeSec: 10, text: "third" }
    ];

    expect(lyricIndex(lyrics, 12)).toBe(2);
    expect(lyricIndex(lyrics, 4)).toBe(0);
  });

  it("keeps the lyrics panel attached to the selected playback track", () => {
    expect(pickLyricsTrackForPlayback(primaryTrack, secondaryTrack)).toBe(primaryTrack);
  });
});
