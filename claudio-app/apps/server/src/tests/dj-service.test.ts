import { describe, expect, it } from "vitest";
import { createMockLlmProvider } from "../providers/mockLlmProvider";
import { createMockMusicProvider } from "../providers/mockMusicProvider";
import { createContextService } from "../services/contextService";
import { createDjSession } from "../services/djService";
import type { LlmProvider, MusicProvider } from "../services/providerTypes";

describe("createDjSession", () => {
  it("returns Chinese DJ copy, five tracks, and narration", async () => {
    const session = await createDjSession({
      request: {
        message: "今夜の作業に合う、入った瞬間に夜の空気になるBGMを選んで",
        mode: "bgm"
      },
      contextService: createContextService(),
      musicProvider: createMockMusicProvider(),
      llmProvider: createMockLlmProvider()
    });

    expect(session.queue).toHaveLength(5);
    expect(session.selectedTrackId).toBe(session.queue[0].id);
    expect(session.reply).toContain("收到");
    expect(session.narration[0]?.text).toContain("Claudio");
  });

  it("falls back to local demo tracks when live music search exceeds the local demo budget", async () => {
    const slowMusicProvider: MusicProvider = {
      async search() {
        await new Promise((resolve) => setTimeout(resolve, 100));
        return [];
      }
    };

    const session = await createDjSession({
      request: { message: "focus", mode: "bgm" },
      contextService: createContextService(),
      musicProvider: slowMusicProvider,
      llmProvider: createMockLlmProvider(),
      musicSearchTimeoutMs: 10
    });

    expect(session.queue).toHaveLength(5);
    expect(session.queue[0].source).toBe("local");
  });

  it("uses the configured fallback music provider before local demo tracks", async () => {
    const slowMusicProvider: MusicProvider = {
      async search() {
        await new Promise((resolve) => setTimeout(resolve, 100));
        return [];
      }
    };
    const fallbackMusicProvider: MusicProvider = {
      async search() {
        return [
          {
            id: "netease-match",
            title: "晴天",
            artist: "周杰伦",
            album: "Demo fallback",
            durationSec: 180,
            source: "netease",
            sourceId: "3339230677",
            audioUrl: "/api/music/stream/3339230677",
            providerUrl: "https://music.163.com/#/song?id=3339230677",
            tags: ["netease"],
            mood: ["matched"]
          }
        ];
      }
    };

    const session = await createDjSession({
      request: { message: "晴天 周杰伦", mode: "bgm" },
      contextService: createContextService(),
      musicProvider: slowMusicProvider,
      fallbackMusicProvider,
      llmProvider: createMockLlmProvider(),
      musicSearchTimeoutMs: 10
    });

    expect(session.queue[0]).toMatchObject({
      title: "晴天",
      source: "netease",
      audioUrl: "/api/music/stream/3339230677"
    });
  });

  it("does not put local demo tracks into the queue when local fallback is disabled", async () => {
    const emptyMusicProvider: MusicProvider = {
      async search() {
        return [];
      }
    };

    const session = await createDjSession({
      request: { message: "晴天 周杰伦", mode: "bgm" },
      contextService: createContextService(),
      musicProvider: emptyMusicProvider,
      fallbackMusicProvider: emptyMusicProvider,
      llmProvider: createMockLlmProvider(),
      allowLocalFallback: false
    });

    expect(session.queue).toEqual([]);
    expect(session.selectedTrackId).toBe("");
  });

  it("falls back to the mock DJ response when the live LLM exceeds the local demo budget", async () => {
    const slowLlmProvider: LlmProvider = {
      async composeDjResponse() {
        await new Promise((resolve) => setTimeout(resolve, 100));
        throw new Error("should be ignored after timeout");
      }
    };

    const session = await createDjSession({
      request: { message: "focus", mode: "bgm" },
      contextService: createContextService(),
      musicProvider: createMockMusicProvider(),
      llmProvider: slowLlmProvider,
      llmTimeoutMs: 10
    });

    expect(session.queue).toHaveLength(5);
    expect(session.selectedTrackId).toBe(session.queue[0].id);
    expect(session.narration[0]?.text).toContain("Claudio");
  });
});
