import { createRequire } from "node:module";
import vm from "node:vm";
import { env } from "../env";
import type { LyricsLine, Track } from "../schemas";
import { parseLrcLines } from "../services/lyrics";
import type { MusicProvider } from "../services/providerTypes";
import { readSeedTracks } from "./mockMusicProvider";

const require = createRequire(import.meta.url);

const SOURCE_CONFIG = {
  tx: {
    platform: "QQ Music",
    pluginName: "小秋音乐",
    scriptUrl: "https://fastly.jsdelivr.net/gh/Huibq/keep-alive/Music_Free/xiaoqiu.js",
    providerUrl: "https://y.qq.com",
    referer: "https://y.qq.com/"
  },
  kw: {
    platform: "Kuwo",
    pluginName: "小蜗音乐",
    scriptUrl: "https://fastly.jsdelivr.net/gh/Huibq/keep-alive/Music_Free/xiaowo.js",
    providerUrl: "https://www.kuwo.cn",
    referer: "https://www.kuwo.cn/"
  },
  kg: {
    platform: "Kugou",
    pluginName: "小枸音乐",
    scriptUrl: "https://fastly.jsdelivr.net/gh/Huibq/keep-alive/Music_Free/xiaogou.js",
    providerUrl: "https://www.kugou.com",
    referer: "https://www.kugou.com/"
  },
  wy: {
    platform: "NetEase Cloud Music",
    pluginName: "小芸音乐",
    scriptUrl: "https://fastly.jsdelivr.net/gh/Huibq/keep-alive/Music_Free/xiaoyun.js",
    providerUrl: "https://music.163.com",
    referer: "https://music.163.com/"
  },
  mg: {
    platform: "Migu",
    pluginName: "小蜜音乐",
    scriptUrl: "https://fastly.jsdelivr.net/gh/Huibq/keep-alive/Music_Free/xiaomi.js",
    providerUrl: "https://music.migu.cn",
    referer: "https://music.migu.cn/"
  }
} as const;

export type LxMusicSourceKey = keyof typeof SOURCE_CONFIG;
export type LxMusicQuality = "low" | "standard" | "high" | "super";
type LxMusicItem = Record<string, unknown>;

export type LxMusicPlugin = {
  platform: string;
  search: (query: string, page: number, type: "music") => Promise<{ data?: LxMusicItem[] } | undefined>;
  getMediaSource: (
    musicItem: LxMusicItem,
    quality: LxMusicQuality
  ) => Promise<{ url?: string } | string | undefined>;
  getLyric?: (musicItem: LxMusicItem) => Promise<{ rawLrc?: string; rawLrcTxt?: string } | string | undefined>;
};

type PluginMap = Partial<Record<LxMusicSourceKey, LxMusicPlugin>>;

type CreateLxMusicProviderOptions = {
  plugins?: PluginMap;
  sourceKeys?: LxMusicSourceKey[];
  timeoutMs?: number;
  allowLocalFallback?: boolean;
};

type ResolveLxMusicAudioOptions = {
  plugins?: PluginMap;
  quality?: LxMusicQuality;
};

type StreamTokenPayload = {
  source: LxMusicSourceKey;
  item: LxMusicItem;
};

const remotePluginCache = new Map<LxMusicSourceKey, Promise<LxMusicPlugin>>();
const RESOLVED_MEDIA_CACHE_TTL_MS = 10 * 60 * 1000;
const resolvedMediaCache = new Map<string, { url: string; expiresAt: number }>();
let pluginAxiosCache: unknown;

export function clearLxMusicResolvedMediaCache() {
  resolvedMediaCache.clear();
}

function isLxMusicSourceKey(value: string): value is LxMusicSourceKey {
  return value in SOURCE_CONFIG;
}

function parseSourceKeys(value: string | undefined): LxMusicSourceKey[] {
  const keys = (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(isLxMusicSourceKey);

  return keys.length > 0 ? keys : ["wy", "tx", "kw", "kg", "mg"];
}

function parseQuality(value: string | undefined): LxMusicQuality {
  return value === "low" || value === "high" || value === "super" ? value : "standard";
}

export function getLxMusicProxyUrl(envLike: NodeJS.ProcessEnv = process.env) {
  const raw =
    envLike.HTTPS_PROXY ??
    envLike.https_proxy ??
    envLike.HTTP_PROXY ??
    envLike.http_proxy ??
    envLike.ALL_PROXY ??
    envLike.all_proxy ??
    "";

  if (!raw) return "";
  return /^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `http://${raw}`;
}

function createAxiosForPlugin() {
  if (pluginAxiosCache) return pluginAxiosCache;

  const axios = require("axios") as typeof import("axios");
  const proxyUrl = getLxMusicProxyUrl();
  const options: Record<string, unknown> = {
    timeout: Math.max(env.lxMusicTimeoutMs, 1000)
  };

  if (proxyUrl) {
    const { HttpProxyAgent } = require("http-proxy-agent") as typeof import("http-proxy-agent");
    const { HttpsProxyAgent } = require("https-proxy-agent") as typeof import("https-proxy-agent");
    options.httpAgent = new HttpProxyAgent(proxyUrl);
    options.httpsAgent = new HttpsProxyAgent(proxyUrl);
    options.proxy = false;
  }

  const instance = axios.default.create(options);
  Object.assign(instance, { default: instance });
  pluginAxiosCache = instance;
  return instance;
}

function requireForPlugin(id: string) {
  if (id === "axios") return createAxiosForPlugin();
  return require(id);
}

function toText(value: unknown) {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  return "";
}

function toNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function durationSecFromItem(item: LxMusicItem) {
  const raw = toNumber(item.durationSec ?? item.duration ?? item.interval ?? item.dt);
  if (raw > 10000) return Math.max(30, Math.round(raw / 1000));
  return Math.max(30, Math.round(raw || 180));
}

function queryFromMessage(message: string) {
  const cleaned = message
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "夜曲";
  if (cleaned.length <= 48) return cleaned;
  return cleaned.slice(0, 48);
}

function sourceKeysForMessage(message: string, configured: LxMusicSourceKey[]) {
  const lower = message.toLowerCase();
  const hints: Record<LxMusicSourceKey, string[]> = {
    tx: ["qq", "腾讯", "小秋"],
    kw: ["kuwo", "酷我", "小蜗"],
    kg: ["kugou", "酷狗", "小枸"],
    wy: ["netease", "网易", "网易云", "小芸"],
    mg: ["migu", "咪咕", "小蜜"]
  };
  const hinted = configured.filter((source) => hints[source].some((hint) => lower.includes(hint.toLowerCase())));
  return hinted.length > 0 ? hinted : configured;
}

function stableTrackId(source: LxMusicSourceKey, item: LxMusicItem) {
  const key = toText(item.songmid) || toText(item.id) || toText(item.copyrightId) || toText(item.title);
  const normalized = Buffer.from(key || JSON.stringify(item)).toString("base64url").slice(0, 24);
  return `lx-${source}-${normalized}`;
}

function mediaItemForSource(source: LxMusicSourceKey, item: LxMusicItem): LxMusicItem {
  if (source === "tx") {
    return {
      songmid: item.songmid ?? item.mid ?? item.id
    };
  }

  if (source === "kg") {
    return {
      id: item.id
    };
  }

  if (source === "mg") {
    return {
      id: item.id
    };
  }

  return {
    id: item.id
  };
}

function encodeUrlPart(value: string) {
  return encodeURIComponent(value);
}

function sourceSongProviderUrl(source: LxMusicSourceKey, item: LxMusicItem) {
  const id = toText(item.id);

  if (source === "tx") {
    const songmid = toText(item.songmid ?? item.mid ?? item.id);
    return songmid ? `https://y.qq.com/n/ryqq/songDetail/${encodeUrlPart(songmid)}` : SOURCE_CONFIG[source].providerUrl;
  }

  if (source === "kw") {
    return id ? `https://www.kuwo.cn/play_detail/${encodeUrlPart(id)}` : SOURCE_CONFIG[source].providerUrl;
  }

  if (source === "kg") {
    const albumId = toText(item.album_id ?? item.albumId);
    if (!id) return SOURCE_CONFIG[source].providerUrl;
    const albumPart = albumId ? `&album_id=${encodeUrlPart(albumId)}` : "";
    return `https://www.kugou.com/song/#hash=${encodeUrlPart(id)}${albumPart}`;
  }

  if (source === "wy") {
    return id ? `https://music.163.com/#/song?id=${encodeUrlPart(id)}` : SOURCE_CONFIG[source].providerUrl;
  }

  if (source === "mg") {
    const copyrightId = toText(item.copyrightId ?? item.id);
    return copyrightId
      ? `https://music.migu.cn/v3/music/song/${encodeUrlPart(copyrightId)}`
      : SOURCE_CONFIG[source].providerUrl;
  }

  return "https://music.163.com";
}

function encodeStreamToken(payload: StreamTokenPayload) {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

function decodeStreamToken(token: string): StreamTokenPayload {
  const payload = JSON.parse(Buffer.from(token, "base64url").toString("utf8")) as StreamTokenPayload;
  if (!isLxMusicSourceKey(payload.source) || !payload.item || typeof payload.item !== "object") {
    throw new Error("Invalid lxmusic stream token");
  }
  return payload;
}

export function createLxMusicStreamUrl(token: string) {
  return `/api/music/stream/lx/${encodeURIComponent(token)}`;
}

export function getLxMusicStreamReferer(token: string) {
  try {
    return SOURCE_CONFIG[decodeStreamToken(token).source].referer;
  } catch {
    return "https://music.163.com/";
  }
}

function normalizeTrack(source: LxMusicSourceKey, item: LxMusicItem): Track | undefined {
  const title = toText(item.title || item.name || item.songname);
  if (!title) return undefined;

  const sourceId = encodeStreamToken({
    source,
    item: mediaItemForSource(source, item)
  });

  return {
    id: stableTrackId(source, item),
    source: "lxmusic",
    sourceProvider: source,
    sourceId,
    title,
    artist: toText(item.artist || item.singerName || item.singer) || SOURCE_CONFIG[source].platform,
    album: toText(item.album || item.albumName) || undefined,
    durationSec: durationSecFromItem(item),
    audioUrl: createLxMusicStreamUrl(sourceId),
    providerUrl: sourceSongProviderUrl(source, item),
    tags: ["lxmusic", source, SOURCE_CONFIG[source].platform],
    mood: ["online", "demo"]
  };
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out`)), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

async function fetchPluginText(source: LxMusicSourceKey) {
  const response = await fetch(SOURCE_CONFIG[source].scriptUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${SOURCE_CONFIG[source].pluginName}: ${response.status}`);
  }
  return response.text();
}

function evaluatePlugin(source: LxMusicSourceKey, code: string): LxMusicPlugin {
  const module = { exports: {} as unknown };
  const sandbox = {
    module,
    exports: module.exports,
    require: requireForPlugin,
    console,
    Buffer,
    URL,
    URLSearchParams,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    encodeURIComponent,
    decodeURIComponent
  };

  const context = vm.createContext(sandbox);
  new vm.Script(code, { filename: `${source}-musicfree-plugin.js` }).runInContext(context, { timeout: 1500 });
  const plugin = module.exports as LxMusicPlugin;

  if (typeof plugin.search !== "function" || typeof plugin.getMediaSource !== "function") {
    throw new Error(`${SOURCE_CONFIG[source].pluginName} is not a compatible MusicFree plugin`);
  }

  return plugin;
}

async function loadRemotePlugin(source: LxMusicSourceKey) {
  if (!remotePluginCache.has(source)) {
    remotePluginCache.set(
      source,
      fetchPluginText(source).then((code) => evaluatePlugin(source, code))
    );
  }
  return remotePluginCache.get(source) as Promise<LxMusicPlugin>;
}

function pluginLoader(plugins?: PluginMap) {
  return (source: LxMusicSourceKey) => {
    const plugin = plugins?.[source];
    return plugin ? Promise.resolve(plugin) : loadRemotePlugin(source);
  };
}

async function searchSource(input: {
  source: LxMusicSourceKey;
  query: string;
  loadPlugin: (source: LxMusicSourceKey) => Promise<LxMusicPlugin>;
  timeoutMs: number;
}) {
  try {
    const plugin = await withTimeout(input.loadPlugin(input.source), input.timeoutMs, `${input.source} plugin load`);
    const result = await withTimeout(
      plugin.search(input.query, 1, "music"),
      input.timeoutMs,
      `${input.source} music search`
    );
    return (result?.data ?? [])
      .map((item) => normalizeTrack(input.source, item))
      .filter((track): track is Track => Boolean(track));
  } catch (error) {
    console.warn(error instanceof Error ? error.message : `${input.source} search failed`);
    return [];
  }
}

function interleave<T>(batches: T[][], limit: number) {
  const output: T[] = [];
  const maxLength = Math.max(...batches.map((batch) => batch.length), 0);

  for (let index = 0; index < maxLength && output.length < limit; index += 1) {
    for (const batch of batches) {
      const item = batch[index];
      if (item) output.push(item);
      if (output.length >= limit) break;
    }
  }

  return output;
}

function mediaCacheKey(token: string, quality: LxMusicQuality) {
  return `${quality}:${token}`;
}

function getCachedMediaUrl(token: string, quality: LxMusicQuality) {
  const cached = resolvedMediaCache.get(mediaCacheKey(token, quality));
  if (!cached) return "";
  if (cached.expiresAt <= Date.now()) {
    resolvedMediaCache.delete(mediaCacheKey(token, quality));
    return "";
  }
  return cached.url;
}

function cacheMediaUrl(token: string, quality: LxMusicQuality, url: string) {
  resolvedMediaCache.set(mediaCacheKey(token, quality), {
    url,
    expiresAt: Date.now() + RESOLVED_MEDIA_CACHE_TTL_MS
  });
}

async function filterPlayableTracks(input: {
  tracks: Track[];
  limit: number;
  plugins?: PluginMap;
  timeoutMs: number;
  quality: LxMusicQuality;
}) {
  const output: Track[] = [];
  const batchSize = Math.max(1, Math.min(Math.max(input.limit, 3), input.tracks.length));

  for (let index = 0; index < input.tracks.length && output.length < input.limit; index += batchSize) {
    const batch = input.tracks.slice(index, index + batchSize);
    const results = await Promise.all(
      batch.map(async (track) => {
        if (!track.sourceId) return undefined;

        try {
          await withTimeout(
            resolveLxMusicAudioUrl(track.sourceId, {
              plugins: input.plugins,
              quality: input.quality
            }),
            input.timeoutMs,
            `${track.sourceProvider ?? "lxmusic"} media resolve`
          );
          return track;
        } catch {
          // Some catalog entries have metadata but no currently playable stream.
          return undefined;
        }
      })
    );

    for (const track of results) {
      if (track) output.push(track);
      if (output.length >= input.limit) break;
    }
  }

  return output;
}

export function createLxMusicProvider(options: CreateLxMusicProviderOptions = {}): MusicProvider {
  const configuredSources = options.sourceKeys ?? parseSourceKeys(env.lxMusicSources);
  const timeoutMs = options.timeoutMs ?? env.lxMusicTimeoutMs;
  const quality = parseQuality(env.lxMusicQuality);
  const loadPlugin = pluginLoader(options.plugins);

  return {
    async search({ message, limit }) {
      const query = queryFromMessage(message);
      const sourceKeys = sourceKeysForMessage(message, configuredSources);
      const batches = await Promise.all(
        sourceKeys.map((source) =>
          searchSource({
            source,
            query,
            loadPlugin,
            timeoutMs
          })
        )
      );
      const candidates = interleave(batches, Math.max(limit * 4, limit + sourceKeys.length * 2));
      const tracks = await filterPlayableTracks({
        tracks: candidates,
        limit,
        plugins: options.plugins,
        timeoutMs,
        quality
      });

      if (tracks.length > 0) return tracks;
      if (options.allowLocalFallback === false) return [];
      return (await readSeedTracks()).slice(0, limit);
    }
  };
}

export function createQqMusicProvider(options: CreateLxMusicProviderOptions = {}): MusicProvider {
  return createLxMusicProvider({
    ...options,
    sourceKeys: ["tx"],
    allowLocalFallback: false
  });
}

export async function resolveLxMusicAudioUrl(token: string, options: ResolveLxMusicAudioOptions = {}) {
  const payload = decodeStreamToken(token);
  const quality = options.quality ?? parseQuality(env.lxMusicQuality);
  const cached = getCachedMediaUrl(token, quality);
  if (cached) return cached;

  const loadPlugin = pluginLoader(options.plugins);
  const plugin = await loadPlugin(payload.source);
  const result = await plugin.getMediaSource(payload.item, quality);
  const url = (typeof result === "string" ? result : result?.url)?.trim();

  if (!url) throw new Error("No playable lxmusic URL");
  cacheMediaUrl(token, quality, url);
  return url;
}

export async function resolveLxMusicLyrics(
  token: string,
  options: Pick<ResolveLxMusicAudioOptions, "plugins"> = {}
): Promise<LyricsLine[]> {
  const payload = decodeStreamToken(token);
  const loadPlugin = pluginLoader(options.plugins);
  const plugin = await loadPlugin(payload.source);

  if (!plugin.getLyric) return [];

  const result = await plugin.getLyric(payload.item);
  const raw = (typeof result === "string" ? result : result?.rawLrc ?? result?.rawLrcTxt)?.trim() ?? "";
  return parseLrcLines(raw);
}
