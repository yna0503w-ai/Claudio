import { createRequire } from "node:module";
import type { LyricsLine, Track } from "../schemas";
import { env } from "../env";
import { parseLrcLines } from "../services/lyrics";
import type { MusicProvider } from "../services/providerTypes";
import { readSeedTracks } from "./mockMusicProvider";

const require = createRequire(import.meta.url);

type NeteaseSong = {
  id?: number | string;
  name?: string;
  duration?: number;
  dt?: number;
  artists?: Array<{ name?: string }>;
  ar?: Array<{ name?: string }>;
  album?: { name?: string };
  al?: { name?: string };
};

type NeteaseApi = {
  search: (input: Record<string, unknown>) => Promise<{ body?: { result?: { songs?: NeteaseSong[] } } }>;
  song_url: (input: Record<string, unknown>) => Promise<{ body?: { data?: Array<{ url?: string }> } }>;
  song_url_v1?: (input: Record<string, unknown>) => Promise<{ body?: { data?: Array<{ url?: string }> } }>;
  lyric?: (input: Record<string, unknown>) => Promise<{ body?: { lrc?: { lyric?: string } } }>;
};

export function createNeteaseStreamUrl(sourceId: string) {
  return `/api/music/stream/${encodeURIComponent(sourceId)}`;
}

function queryFromMessage(message: string) {
  const cleaned = message
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length >= 2 ? cleaned.slice(0, 48) : "夜 作業 BGM";
}

function normalizeForMatch(value: string | undefined) {
  return (value ?? "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

function primaryArtistName(artist: string | undefined) {
  return (artist ?? "").split(/[\/、,，&＆.\-－–—]/u)[0]?.trim() ?? "";
}

function hasVersionMarker(track: Track) {
  return /原唱|翻唱|cover|dj|remix|伴奏|钢琴|吉他|女声|男声|伤感|live|instrumental|beat|致敬/i.test(
    `${track.title} ${track.artist}`
  );
}

function originalSingerScore(track: Track, message: string) {
  const messageNorm = normalizeForMatch(message);
  if (!messageNorm) return 0;

  const primaryArtistNorm = normalizeForMatch(primaryArtistName(track.artist));
  const fullArtistNorm = normalizeForMatch(track.artist);
  const titleNorm = normalizeForMatch(track.title);
  let score = 0;

  if (primaryArtistNorm && messageNorm.includes(primaryArtistNorm)) {
    score += 120;
  } else if (fullArtistNorm && messageNorm.includes(fullArtistNorm)) {
    score += 70;
  }

  if (titleNorm && messageNorm.includes(titleNorm)) {
    score += 60;
  }

  if (hasVersionMarker(track)) {
    score += primaryArtistNorm && messageNorm.includes(primaryArtistNorm) ? -12 : -50;
  }

  return score;
}

function getApi() {
  return require("NeteaseCloudMusicApi") as NeteaseApi;
}

function pickPlayableUrl(result: { body?: { data?: Array<{ url?: string }> } }) {
  return result.body?.data?.find((item) => item.url)?.url ?? "";
}

export async function resolveNeteaseAudioUrl(sourceId: string) {
  const api = getApi();

  if (api.song_url_v1) {
    try {
      const result = await api.song_url_v1({
        id: sourceId,
        level: "standard",
        cookie: env.neteaseCookie
      });
      const url = pickPlayableUrl(result);
      if (url) return url;
    } catch {
      // Fall through to the older endpoint below.
    }
  }

  try {
    const result = await api.song_url({
      id: sourceId,
      br: 128000,
      cookie: env.neteaseCookie
    });
    return pickPlayableUrl(result);
  } catch {
    return "";
  }
}

export async function resolveNeteaseLyrics(sourceId: string): Promise<LyricsLine[]> {
  const api = getApi();

  if (!api.lyric) return [];

  try {
    const result = await api.lyric({
      id: sourceId,
      cookie: env.neteaseCookie
    });
    return parseLrcLines(result.body?.lrc?.lyric ?? "");
  } catch {
    return [];
  }
}

async function normalizeSong(song: NeteaseSong, index: number): Promise<Track | undefined> {
  const sourceId = String(song.id ?? "");
  if (!sourceId || !song.name) return undefined;

  const artists = song.artists ?? song.ar ?? [];
  const album = song.album ?? song.al;

  return {
    id: `netease-${sourceId}`,
    source: "netease",
    sourceId,
    title: song.name,
    artist: artists.map((artist) => artist.name).filter(Boolean).join(" / ") || "Netease",
    album: album?.name,
    durationSec: Math.max(30, Math.round((song.duration ?? song.dt ?? 180000) / 1000)),
    audioUrl: createNeteaseStreamUrl(sourceId),
    providerUrl: `https://music.163.com/#/song?id=${sourceId}`,
    tags: ["netease", index === 0 ? "selected" : "candidate"],
    mood: ["jp-ui", "radio"]
  };
}

export function rankNeteaseTracks(tracks: Track[], message = "") {
  const hasSpecificMessage = Boolean(normalizeForMatch(message));

  return tracks
    .map((track, index) => ({ track, index }))
    .sort((a, b) => {
      const originalDelta = originalSingerScore(b.track, message) - originalSingerScore(a.track, message);
      const lyricDelta = Number(Boolean(b.track.lyrics?.length)) - Number(Boolean(a.track.lyrics?.length));
      return originalDelta || (hasSpecificMessage ? a.index - b.index || lyricDelta : lyricDelta || a.index - b.index);
    })
    .map((item) => item.track);
}

export function createNeteaseProvider(): MusicProvider {
  return {
    async search({ message, limit }) {
      try {
        const api = getApi();
        const searchLimit = Math.max(limit * 3, 12);
        const result = await api.search({
          keywords: queryFromMessage(message),
          type: 1,
          limit: searchLimit,
          cookie: env.neteaseCookie
        });
        const songs = result.body?.result?.songs ?? [];
        const tracksWithoutLyrics = (
          await Promise.all(songs.slice(0, searchLimit).map((song, index) => normalizeSong(song, index)))
        ).filter((track): track is Track => Boolean(track));
        const tracks = await Promise.all(
          tracksWithoutLyrics.map(async (track) => {
            if (!track.sourceId) return track;
            const lyrics = await resolveNeteaseLyrics(track.sourceId);
            return lyrics.length > 0 ? { ...track, lyrics } : track;
          })
        );

        if (tracks.length > 0) return rankNeteaseTracks(tracks, message).slice(0, limit);
      } catch (error) {
        console.warn(error instanceof Error ? error.message : "NetEase search failed");
      }

      return (await readSeedTracks()).slice(0, limit);
    }
  };
}
