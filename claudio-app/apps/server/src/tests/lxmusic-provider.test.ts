import { beforeEach, describe, expect, it } from "vitest";
import {
  createQqMusicProvider,
  createLxMusicProvider,
  createLxMusicStreamUrl,
  getLxMusicProxyUrl,
  resolveLxMusicLyrics,
  resolveLxMusicAudioUrl,
  clearLxMusicResolvedMediaCache,
  type LxMusicPlugin
} from "../providers/lxMusicProvider";

const fakePlugin: LxMusicPlugin = {
  platform: "Test Source",
  async search() {
    return {
      data: [
        {
          id: "123",
          songmid: "mid-123",
          title: "Midnight Demo",
          artist: "Claudio Test",
          album: "Local Demo",
          duration: 245,
          artwork: "https://example.test/cover.jpg"
        }
      ]
    };
  },
  async getMediaSource(musicItem, quality) {
    return {
      url: `https://media.example.test/${musicItem.songmid ?? musicItem.id}-${quality}.mp3`
    };
  },
  async getLyric() {
    return {
      rawLrc: "[00:00.00]First line\n[00:12.40]Second line\n[01:02.05]Final line"
    };
  }
};

describe("lxmusic provider", () => {
  beforeEach(() => {
    clearLxMusicResolvedMediaCache();
  });

  it("normalizes bare proxy environment values for plugin HTTP clients", () => {
    expect(getLxMusicProxyUrl({ all_proxy: "127.0.0.1:7892" })).toBe("http://127.0.0.1:7892");
  });

  it("normalizes plugin music search results into playable Claudio tracks", async () => {
    const provider = createLxMusicProvider({
      plugins: { tx: fakePlugin },
      sourceKeys: ["tx"],
      timeoutMs: 100
    });

    const tracks = await provider.search({
      message: "深夜 作業 BGM",
      context: {
        localTime: "23:30",
        weekday: "月曜日",
        dateLabel: "2026-06-01",
        weather: { condition: "clear", temperatureC: 24, sunset: "18:52" },
        schedule: [],
        tasteMarkdown: ""
      },
      limit: 3
    });

    expect(tracks).toHaveLength(1);
    expect(tracks[0]).toMatchObject({
      id: expect.stringMatching(/^lx-tx-/),
      source: "lxmusic",
      sourceProvider: "tx",
      title: "Midnight Demo",
      artist: "Claudio Test",
      album: "Local Demo",
      durationSec: 245,
      providerUrl: "https://y.qq.com/n/ryqq/songDetail/mid-123"
    });
    expect(tracks[0].audioUrl).toBe(createLxMusicStreamUrl(tracks[0].sourceId ?? ""));
  });

  it("uses only the QQ Music plugin in the app-facing QQ provider", async () => {
    const kwPlugin: LxMusicPlugin = {
      platform: "Unexpected Source",
      async search() {
        throw new Error("Kuwo should not be queried");
      },
      async getMediaSource() {
        throw new Error("Kuwo should not resolve media");
      }
    };
    const provider = createQqMusicProvider({
      plugins: { tx: fakePlugin, kw: kwPlugin },
      timeoutMs: 100
    });

    const tracks = await provider.search({
      message: "晴天 周杰伦",
      context: {
        localTime: "23:30",
        weekday: "Monday",
        dateLabel: "2026-06-01",
        weather: { condition: "clear", temperatureC: 24, sunset: "18:52" },
        schedule: [],
        tasteMarkdown: ""
      },
      limit: 1
    });

    expect(tracks[0]).toMatchObject({
      source: "lxmusic",
      sourceProvider: "tx"
    });
  });

  it("does not return bundled local demo tracks from the app-facing QQ provider", async () => {
    const emptyTxPlugin: LxMusicPlugin = {
      platform: "QQ Empty",
      async search() {
        return { data: [] };
      },
      async getMediaSource() {
        return {};
      }
    };
    const provider = createQqMusicProvider({
      plugins: { tx: emptyTxPlugin },
      timeoutMs: 100
    });

    const tracks = await provider.search({
      message: "晴天 周杰伦",
      context: {
        localTime: "23:30",
        weekday: "Monday",
        dateLabel: "2026-06-01",
        weather: { condition: "clear", temperatureC: 24, sunset: "18:52" },
        schedule: [],
        tasteMarkdown: ""
      },
      limit: 5
    });

    expect(tracks).toEqual([]);
  });

  it("links lxmusic tracks to the source song page instead of the platform homepage", async () => {
    const provider = createLxMusicProvider({
      plugins: { tx: fakePlugin },
      sourceKeys: ["tx"],
      timeoutMs: 100
    });

    const [track] = await provider.search({
      message: "demo",
      context: {
        localTime: "23:30",
        weekday: "Monday",
        dateLabel: "2026-06-01",
        weather: { condition: "clear", temperatureC: 24, sunset: "18:52" },
        schedule: [],
        tasteMarkdown: ""
      },
      limit: 1
    });

    expect(track.providerUrl).toBe("https://y.qq.com/n/ryqq/songDetail/mid-123");
  });

  it("filters out lxmusic candidates that cannot resolve to a playable media URL", async () => {
    const plugin: LxMusicPlugin = {
      platform: "Test Source",
      async search() {
        return {
          data: [
            { id: "bad", songmid: "bad-mid", title: "Broken Candidate", artist: "No Stream" },
            { id: "good", songmid: "good-mid", title: "Playable Candidate", artist: "Has Stream" }
          ]
        };
      },
      async getMediaSource(musicItem) {
        if (musicItem.songmid === "bad-mid") return {};
        return { url: "https://media.example.test/good.mp3" };
      }
    };
    const provider = createLxMusicProvider({
      plugins: { tx: plugin },
      sourceKeys: ["tx"],
      timeoutMs: 100
    });

    const tracks = await provider.search({
      message: "demo",
      context: {
        localTime: "23:30",
        weekday: "Monday",
        dateLabel: "2026-06-01",
        weather: { condition: "clear", temperatureC: 24, sunset: "18:52" },
        schedule: [],
        tasteMarkdown: ""
      },
      limit: 1
    });

    expect(tracks).toHaveLength(1);
    expect(tracks[0].title).toBe("Playable Candidate");
  });

  it("keeps stream tokens below Fastify route parameter limits", async () => {
    const plugin: LxMusicPlugin = {
      platform: "Test Source",
      async search() {
        return {
          data: [
            {
              id: "238E0B261E8B05D1E67C8CB6A92AC567",
              title: "Compact Kugou Candidate",
              artist: "Claudio Test",
              album_id: "958706",
              album_audio_id: 0
            }
          ]
        };
      },
      async getMediaSource() {
        return { url: "https://media.example.test/kugou.mp3" };
      }
    };
    const provider = createLxMusicProvider({
      plugins: { kg: plugin },
      sourceKeys: ["kg"],
      timeoutMs: 100
    });

    const [track] = await provider.search({
      message: "demo",
      context: {
        localTime: "23:30",
        weekday: "Monday",
        dateLabel: "2026-06-01",
        weather: { condition: "clear", temperatureC: 24, sunset: "18:52" },
        schedule: [],
        tasteMarkdown: ""
      },
      limit: 1
    });

    expect(track.sourceId?.length).toBeLessThan(100);
    expect(track.providerUrl).toBe(
      "https://www.kugou.com/song/#hash=238E0B261E8B05D1E67C8CB6A92AC567&album_id=958706"
    );
  });

  it("caches media URLs resolved while filtering search results", async () => {
    let resolveCount = 0;
    const plugin: LxMusicPlugin = {
      platform: "Test Source",
      async search() {
        return {
          data: [{ id: "123", songmid: "mid-123", title: "Cached Candidate", artist: "Claudio Test" }]
        };
      },
      async getMediaSource() {
        resolveCount += 1;
        return { url: `https://media.example.test/cached-${resolveCount}.mp3` };
      }
    };
    const provider = createLxMusicProvider({
      plugins: { tx: plugin },
      sourceKeys: ["tx"],
      timeoutMs: 100
    });

    const [track] = await provider.search({
      message: "demo",
      context: {
        localTime: "23:30",
        weekday: "Monday",
        dateLabel: "2026-06-01",
        weather: { condition: "clear", temperatureC: 24, sunset: "18:52" },
        schedule: [],
        tasteMarkdown: ""
      },
      limit: 1
    });
    const url = await resolveLxMusicAudioUrl(track.sourceId ?? "", {
      plugins: { tx: plugin },
      quality: "standard"
    });

    expect(url).toBe("https://media.example.test/cached-1.mp3");
    expect(resolveCount).toBe(1);
  });

  it("probes playable candidates concurrently so chat requests stay responsive", async () => {
    const plugin: LxMusicPlugin = {
      platform: "Test Source",
      async search() {
        return {
          data: Array.from({ length: 5 }, (_, index) => ({
            id: `parallel-${index}`,
            songmid: `parallel-mid-${index}`,
            title: `Parallel Candidate ${index}`,
            artist: "Claudio Test"
          }))
        };
      },
      async getMediaSource(musicItem) {
        await new Promise((resolve) => setTimeout(resolve, 80));
        return { url: `https://media.example.test/${musicItem.songmid}.mp3` };
      }
    };
    const provider = createLxMusicProvider({
      plugins: { tx: plugin },
      sourceKeys: ["tx"],
      timeoutMs: 500
    });

    const started = Date.now();
    const tracks = await provider.search({
      message: "demo",
      context: {
        localTime: "23:30",
        weekday: "Monday",
        dateLabel: "2026-06-01",
        weather: { condition: "clear", temperatureC: 24, sunset: "18:52" },
        schedule: [],
        tasteMarkdown: ""
      },
      limit: 5
    });

    expect(tracks).toHaveLength(5);
    expect(Date.now() - started).toBeLessThan(250);
  });

  it("resolves a stream token through the matching plugin media source", async () => {
    const provider = createLxMusicProvider({
      plugins: { tx: fakePlugin },
      sourceKeys: ["tx"],
      timeoutMs: 100
    });
    const [track] = await provider.search({
      message: "demo",
      context: {
        localTime: "23:30",
        weekday: "月曜日",
        dateLabel: "2026-06-01",
        weather: { condition: "clear", temperatureC: 24, sunset: "18:52" },
        schedule: [],
        tasteMarkdown: ""
      },
      limit: 1
    });

    await expect(
      resolveLxMusicAudioUrl(track.sourceId ?? "", {
        plugins: { tx: fakePlugin },
        quality: "standard"
      })
    ).resolves.toBe("https://media.example.test/mid-123-standard.mp3");
  });

  it("parses synced lyric lines through the matching plugin", async () => {
    const provider = createLxMusicProvider({
      plugins: { tx: fakePlugin },
      sourceKeys: ["tx"],
      timeoutMs: 100
    });
    const [track] = await provider.search({
      message: "demo",
      context: {
        localTime: "23:30",
        weekday: "Monday",
        dateLabel: "2026-06-01",
        weather: { condition: "clear", temperatureC: 24, sunset: "18:52" },
        schedule: [],
        tasteMarkdown: ""
      },
      limit: 1
    });

    await expect(
      resolveLxMusicLyrics(track.sourceId ?? "", {
        plugins: { tx: fakePlugin }
      })
    ).resolves.toEqual([
      { timeSec: 0, text: "First line" },
      { timeSec: 12.4, text: "Second line" },
      { timeSec: 62.05, text: "Final line" }
    ]);
  });
});
