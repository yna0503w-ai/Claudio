import cors from "@fastify/cors";
import staticPlugin from "@fastify/static";
import websocket from "@fastify/websocket";
import Fastify from "fastify";
import fs from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { appRoot, env } from "./env";
import { getLxMusicStreamReferer, resolveLxMusicAudioUrl, resolveLxMusicLyrics } from "./providers/lxMusicProvider";
import { resolveNeteaseAudioUrl, resolveNeteaseLyrics } from "./providers/neteaseProvider";
import { readSeedTracks } from "./providers/mockMusicProvider";
import { DjRequestSchema, TtsRequestSchema } from "./schemas";
import { createContextService } from "./services/contextService";
import { createDemoAudioWav } from "./services/demoAudio";
import { createDjSession } from "./services/djService";
import { createPlayerStateStore } from "./services/playerState";
import { createFallbackMusicProvider, createLlmProvider, createMusicProvider, createTtsProvider } from "./services/providerFactory";

const app = Fastify({ logger: true });
const player = createPlayerStateStore();
const contextService = createContextService();
const musicProvider = createMusicProvider();
const fallbackMusicProvider = createFallbackMusicProvider();
const llmProvider = createLlmProvider();
const ttsProvider = createTtsProvider();
const clients = new Set<{ send: (payload: string) => void }>();
const ttsCacheDir = path.join(appRoot, "apps/server/.cache/tts");

function broadcastState() {
  const payload = JSON.stringify({ type: "player-state", data: player.getState() });
  for (const client of clients) client.send(payload);
}

await app.register(cors, { origin: true });
await app.register(websocket);
await fs.mkdir(ttsCacheDir, { recursive: true });
await app.register(staticPlugin, {
  root: ttsCacheDir,
  prefix: "/tts-cache/",
  decorateReply: false
});

app.get("/api/health", async () => ({
  ok: true,
  name: "Claudio Server",
  providers: {
    llm: env.llmProvider,
    music: env.musicProvider,
    tts: env.ttsProvider
  }
}));

app.get("/api/player", async () => player.getState());

app.get<{ Params: { trackId: string } }>("/api/music/demo/:trackId", async (request, reply) => {
  const tracks = await readSeedTracks();
  const track = tracks.find((item) => item.id === request.params.trackId);
  if (!track) return reply.code(404).send({ error: "Demo track not found" });

  const audio = createDemoAudioWav(track);
  const range = request.headers.range;

  reply.header("content-type", "audio/wav");
  reply.header("accept-ranges", "bytes");
  reply.header("cache-control", "public, max-age=3600");

  if (range) {
    const match = /bytes=(\d+)-(\d*)/.exec(range);
    const start = match ? Number(match[1]) : 0;
    const end = match?.[2] ? Number(match[2]) : audio.length - 1;
    const safeStart = Math.min(Math.max(start, 0), audio.length - 1);
    const safeEnd = Math.min(Math.max(end, safeStart), audio.length - 1);
    reply.header("content-range", `bytes ${safeStart}-${safeEnd}/${audio.length}`);
    reply.header("content-length", String(safeEnd - safeStart + 1));
    reply.code(206);
    return reply.send(audio.subarray(safeStart, safeEnd + 1));
  }

  reply.header("content-length", String(audio.length));
  return reply.send(audio);
});

app.get<{ Params: { token: string } }>("/api/music/stream/lx/:token", async (request, reply) => {
  const token = request.params.token;
  let remoteUrl = "";

  try {
    remoteUrl = await resolveLxMusicAudioUrl(token);
  } catch (error) {
    request.log.warn(error);
    return reply.code(404).send({ error: "No playable lxmusic URL" });
  }

  const headers: Record<string, string> = {
    referer: getLxMusicStreamReferer(token),
    "user-agent": "Mozilla/5.0 Claudio-PWA/0.1"
  };
  if (request.headers.range) headers.range = request.headers.range;

  const upstream = await fetch(remoteUrl, { headers });
  if (!upstream.ok && upstream.status !== 206) {
    return reply.code(upstream.status).send({ error: "LxMusic stream request failed" });
  }
  if (!upstream.body) {
    return reply.code(502).send({ error: "LxMusic stream body was empty" });
  }

  for (const headerName of ["content-type", "content-length", "content-range", "accept-ranges"]) {
    const value = upstream.headers.get(headerName);
    if (value) reply.header(headerName, value);
  }

  reply.header("cache-control", "no-store");
  reply.code(upstream.status);
  return reply.send(Readable.fromWeb(upstream.body as unknown as Parameters<typeof Readable.fromWeb>[0]));
});

app.get<{ Params: { sourceId: string } }>("/api/music/stream/:sourceId", async (request, reply) => {
  const sourceId = request.params.sourceId;
  if (!/^\d+$/.test(sourceId)) {
    return reply.code(400).send({ error: "Invalid NetEase source id" });
  }

  const remoteUrl = await resolveNeteaseAudioUrl(sourceId);
  if (!remoteUrl) {
    return reply.code(404).send({ error: "No playable NetEase URL" });
  }

  const headers: Record<string, string> = {
    referer: "https://music.163.com/",
    "user-agent": "Mozilla/5.0 Claudio-PWA/0.1"
  };
  if (request.headers.range) headers.range = request.headers.range;

  const upstream = await fetch(remoteUrl, { headers });
  if (!upstream.ok && upstream.status !== 206) {
    return reply.code(upstream.status).send({ error: "NetEase stream request failed" });
  }
  if (!upstream.body) {
    return reply.code(502).send({ error: "NetEase stream body was empty" });
  }

  for (const headerName of ["content-type", "content-length", "content-range", "accept-ranges"]) {
    const value = upstream.headers.get(headerName);
    if (value) reply.header(headerName, value);
  }

  reply.header("cache-control", "no-store");
  reply.code(upstream.status);
  return reply.send(Readable.fromWeb(upstream.body as unknown as Parameters<typeof Readable.fromWeb>[0]));
});

app.post("/api/music/lyrics", async (request, reply) => {
  const body = request.body as {
    id?: string;
    source?: "local" | "netease" | "lxmusic";
    sourceId?: string;
    lyrics?: Array<{ timeSec: number; text: string }>;
  };

  if (body.lyrics?.length) return { lyrics: body.lyrics };

  if (body.source === "local" && body.id) {
    const track = (await readSeedTracks()).find((item) => item.id === body.id);
    return { lyrics: track?.lyrics ?? [] };
  }

  if (body.source === "lxmusic" && body.sourceId) {
    return { lyrics: await resolveLxMusicLyrics(body.sourceId) };
  }

  if (body.source === "netease" && body.sourceId) {
    return { lyrics: await resolveNeteaseLyrics(body.sourceId) };
  }

  return reply.code(400).send({ error: "Unsupported lyrics request" });
});

app.post("/api/player/control", async (request) => {
  const body = request.body as { action: "play" | "pause" | "seek" | "volume" | "theme"; value?: unknown };

  if (body.action === "play") player.play(typeof body.value === "string" ? body.value : undefined);
  if (body.action === "pause") player.pause();
  if (body.action === "seek") player.seek(Number(body.value ?? 0));
  if (body.action === "volume") player.setVolume(Number(body.value ?? 0.82));
  if (body.action === "theme" && (body.value === "dark" || body.value === "light")) player.setTheme(body.value);

  broadcastState();
  return player.getState();
});

app.post("/api/dj/session", async (request) => {
  const parsed = DjRequestSchema.parse(request.body);
  const response = await createDjSession({
    request: parsed,
    contextService,
    musicProvider,
    fallbackMusicProvider,
    llmProvider,
    allowLocalFallback: false
  });

  player.setQueue(response.queue);
  broadcastState();
  return response;
});

app.post("/api/tts", async (request) => {
  const parsed = TtsRequestSchema.parse(request.body);
  return ttsProvider.synthesize(parsed);
});

app.get("/ws", { websocket: true }, (socket) => {
  clients.add(socket);
  socket.send(JSON.stringify({ type: "player-state", data: player.getState() }));
  socket.on("close", () => clients.delete(socket));
});

await app.listen({ port: env.port, host: env.host });
