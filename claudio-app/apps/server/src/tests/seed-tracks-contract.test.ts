import { describe, expect, it } from "vitest";
import { readSeedTracks } from "../providers/mockMusicProvider";

describe("seed track contract", () => {
  it("provides playable demo audio and synced lyric lines for every fallback track", async () => {
    const tracks = await readSeedTracks();

    expect(tracks.length).toBeGreaterThanOrEqual(5);

    for (const track of tracks) {
      expect(track.audioUrl).toMatch(/^\/api\/music\/demo\//);
      expect(track.lyrics?.length).toBeGreaterThanOrEqual(4);
      expect(track.lyrics?.[0]).toMatchObject({
        timeSec: 0,
        text: expect.any(String)
      });
    }
  });
});
