import { describe, expect, it } from "vitest";
import { createNeteaseStreamUrl, rankNeteaseTracks } from "../providers/neteaseProvider";
import type { Track } from "../schemas";

describe("netease provider", () => {
  it("exposes a same-origin stream URL for browser playback", () => {
    expect(createNeteaseStreamUrl("347230")).toBe("/api/music/stream/347230");
  });

  it("prefers tracks with synced lyrics while preserving search order otherwise", () => {
    const baseTrack = {
      id: "a",
      title: "A",
      artist: "Artist",
      durationSec: 180,
      source: "netease",
      sourceId: "1",
      audioUrl: "/api/music/stream/1",
      tags: [],
      mood: []
    } satisfies Track;
    const ranked = rankNeteaseTracks([
      baseTrack,
      { ...baseTrack, id: "b", title: "B", sourceId: "2", lyrics: [{ timeSec: 0, text: "line" }] },
      { ...baseTrack, id: "c", title: "C", sourceId: "3" }
    ]);

    expect(ranked.map((track) => track.id)).toEqual(["b", "a", "c"]);
  });

  it("prefers the requested original singer over cover tracks that only mention the original in the title", () => {
    const original = {
      id: "original",
      title: "晴天",
      artist: "周杰伦",
      durationSec: 180,
      source: "netease",
      sourceId: "1",
      audioUrl: "/api/music/stream/1",
      tags: [],
      mood: []
    } satisfies Track;
    const cover = {
      ...original,
      id: "cover",
      title: "晴天 (原唱 周杰伦)",
      artist: "RyaVocal",
      sourceId: "2",
      lyrics: [{ timeSec: 0, text: "line" }]
    } satisfies Track;

    const ranked = rankNeteaseTracks([cover, original], "晴天 周杰伦");

    expect(ranked.map((track) => track.id)).toEqual(["original", "cover"]);
  });

  it("keeps search-order accuracy ahead of lyric availability for the same requested singer", () => {
    const firstExactMatch = {
      id: "first",
      title: "晴天",
      artist: "周杰伦- / A-LNK",
      durationSec: 180,
      source: "netease",
      sourceId: "1",
      audioUrl: "/api/music/stream/1",
      tags: [],
      mood: []
    } satisfies Track;
    const laterLyricMatch = {
      ...firstExactMatch,
      id: "later",
      artist: "周杰伦、 / B-KLl",
      sourceId: "2",
      lyrics: [{ timeSec: 0, text: "line" }]
    } satisfies Track;

    const ranked = rankNeteaseTracks([firstExactMatch, laterLyricMatch], "晴天 周杰伦");

    expect(ranked.map((track) => track.id)).toEqual(["first", "later"]);
  });
});
