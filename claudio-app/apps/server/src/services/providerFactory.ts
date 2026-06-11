import { env } from "../env";
import { createDeepSeekProvider } from "../providers/deepseekProvider";
import { createQqMusicProvider } from "../providers/lxMusicProvider";
import { createMimoTtsProvider } from "../providers/mimoTtsProvider";
import { createMockLlmProvider } from "../providers/mockLlmProvider";
import { createMockMusicProvider } from "../providers/mockMusicProvider";
import { createMockTtsProvider } from "../providers/mockTtsProvider";
import { createNeteaseProvider } from "../providers/neteaseProvider";
import type { LlmProvider, MusicProvider, TtsProvider } from "./providerTypes";

export function createLlmProvider(): LlmProvider {
  return env.llmProvider === "deepseek" ? createDeepSeekProvider() : createMockLlmProvider();
}

export function createMusicProvider(): MusicProvider {
  if (env.musicProvider === "lxmusic") return createQqMusicProvider();
  return env.musicProvider === "netease" ? createNeteaseProvider() : createMockMusicProvider();
}

export function createFallbackMusicProvider(): MusicProvider | undefined {
  return env.musicProvider === "lxmusic" ? createNeteaseProvider() : undefined;
}

export function createTtsProvider(): TtsProvider {
  return env.ttsProvider === "mimo" ? createMimoTtsProvider() : createMockTtsProvider();
}
