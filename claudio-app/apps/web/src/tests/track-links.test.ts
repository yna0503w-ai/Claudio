import { describe, expect, it } from "vitest";
import { sourceLinkLabel, trackSourceLabel } from "../lib/tracks";
import type { ApiTrack } from "../lib/api";

describe("track link helpers", () => {
  it("uses provider names for visible source links", () => {
    const track = {
      id: "netease-1",
      title: "晴天",
      artist: "周杰伦",
      durationSec: 180,
      source: "netease",
      sourceId: "1",
      providerUrl: "https://music.163.com/#/song?id=1",
      tags: [],
      mood: []
    } satisfies ApiTrack;

    expect(trackSourceLabel(track)).toBe("NETEASE");
    expect(sourceLinkLabel(track)).toBe("打开音源");
  });
});
