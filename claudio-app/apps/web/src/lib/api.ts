export type ApiTrack = {
  id: string;
  title: string;
  artist: string;
  album?: string;
  durationSec: number;
  source: "local" | "netease" | "lxmusic";
  sourceProvider?: string;
  sourceId?: string;
  audioUrl?: string;
  previewUrl?: string;
  providerUrl?: string;
  tags: string[];
  mood: string[];
  lyrics?: LyricsLine[];
};

export type LyricsLine = {
  timeSec: number;
  text: string;
};

export type DjSession = {
  reply: string;
  selectedTrackId: string;
  queue: ApiTrack[];
  narration: Array<{ atSec: number; text: string }>;
};

export type TtsResult = {
  audioUrl?: string;
  error?: string;
  provider: string;
};

export const CHINESE_TTS_STYLE = "使用自然中文普通话的 AI 电台 DJ 声音，语气贴近、温和、简洁、不急促。";

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit, timeoutMs: number) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function requestDjSession(message: string): Promise<DjSession> {
  const response = await fetchWithTimeout(
    "/api/dj/session",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message, mode: "bgm" })
    },
    20_000
  );

  if (!response.ok) {
    throw new Error(`DJ session failed: ${response.status}`);
  }

  return response.json() as Promise<DjSession>;
}

export async function requestTts(text: string): Promise<TtsResult> {
  const response = await fetchWithTimeout(
    "/api/tts",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        text,
        style: CHINESE_TTS_STYLE
      })
    },
    15_000
  );

  if (!response.ok) {
    throw new Error(`TTS failed: ${response.status}`);
  }

  return response.json() as Promise<TtsResult>;
}

export async function requestLyrics(track: ApiTrack): Promise<LyricsLine[]> {
  const response = await fetchWithTimeout(
    "/api/music/lyrics",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        id: track.id,
        source: track.source,
        sourceId: track.sourceId,
        lyrics: track.lyrics
      })
    },
    10_000
  );

  if (!response.ok) {
    throw new Error(`Lyrics failed: ${response.status}`);
  }

  const result = (await response.json()) as { lyrics?: LyricsLine[] };
  return result.lyrics ?? [];
}
