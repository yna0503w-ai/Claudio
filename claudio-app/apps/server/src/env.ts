import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serverDir = path.dirname(fileURLToPath(import.meta.url));
export const appRoot = path.resolve(serverDir, "../../..");

dotenv.config({ path: path.join(appRoot, ".env") });

export const env = {
  port: Number(process.env.PORT ?? 8765),
  host: process.env.HOST ?? "0.0.0.0",
  llmProvider: process.env.LLM_PROVIDER ?? "mock",
  deepseekApiKey: process.env.DEEPSEEK_API_KEY ?? "",
  deepseekModel: process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash",
  musicProvider: process.env.MUSIC_PROVIDER ?? "mock",
  neteaseCookie: process.env.NETEASE_COOKIE ?? "",
  lxMusicSources: process.env.LXMUSIC_SOURCES ?? "wy,tx,kw,kg,mg",
  lxMusicQuality: process.env.LXMUSIC_QUALITY ?? "standard",
  lxMusicTimeoutMs: Number(process.env.LXMUSIC_TIMEOUT_MS ?? 8000),
  ttsProvider: process.env.TTS_PROVIDER ?? "mock",
  mimoApiKey: process.env.MIMO_API_KEY ?? "",
  mimoTtsModel: process.env.MIMO_TTS_MODEL ?? "mimo-v2.5-tts-voiceclone",
  mimoVoiceSamplePath: process.env.MIMO_VOICE_SAMPLE_PATH ?? "",
  mimoVoiceSampleDataUrl: process.env.MIMO_VOICE_SAMPLE_DATA_URL ?? ""
};
