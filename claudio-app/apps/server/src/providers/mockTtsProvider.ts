import type { TtsProvider } from "../services/providerTypes";

export function createMockTtsProvider(): TtsProvider {
  return {
    async synthesize() {
      return {
        provider: "mock",
        error: "Mock TTS does not create audio. Browser speech synthesis can be used as fallback."
      };
    }
  };
}

