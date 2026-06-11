import fs from "node:fs/promises";
import path from "node:path";
import { appRoot, env } from "../env";
import type { TtsProvider } from "../services/providerTypes";

type MimoResponse = {
  choices?: Array<{
    message?: {
      audio?: {
        data?: string;
      };
    };
  }>;
};

let voiceDataUrlPromise: Promise<string> | undefined;

async function readVoiceDataUrl() {
  if (env.mimoVoiceSampleDataUrl) return env.mimoVoiceSampleDataUrl;
  if (!env.mimoVoiceSamplePath) return "";

  const absolute = path.isAbsolute(env.mimoVoiceSamplePath)
    ? env.mimoVoiceSamplePath
    : path.join(appRoot, env.mimoVoiceSamplePath);
  const bytes = await fs.readFile(absolute);
  const ext = path.extname(absolute).toLowerCase();
  const mime = ext === ".wav" ? "audio/wav" : "audio/mpeg";
  return `data:${mime};base64,${bytes.toString("base64")}`;
}

function getVoiceDataUrl() {
  voiceDataUrlPromise ??= readVoiceDataUrl();
  return voiceDataUrlPromise;
}

export function createMimoTtsProvider(): TtsProvider {
  return {
    async synthesize({ text, style }) {
      if (!env.mimoApiKey) {
        return { provider: "mimo", error: "MIMO_API_KEY is not configured." };
      }

      const voice = await getVoiceDataUrl();
      if (!voice) {
        return {
          provider: "mimo",
          error: "Voice cloning needs MIMO_VOICE_SAMPLE_PATH or MIMO_VOICE_SAMPLE_DATA_URL."
        };
      }

      try {
        const response = await fetch("https://api.xiaomimimo.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "api-key": env.mimoApiKey
          },
          body: JSON.stringify({
            model: env.mimoTtsModel,
            messages: [
              {
                role: "user",
                content: style ?? "日本語の深夜ラジオDJのように、近くで静かに話す。"
              },
              {
                role: "assistant",
                content: text
              }
            ],
            audio: {
              format: "wav",
              voice
            }
          })
        });

        if (!response.ok) {
          throw new Error(`MiMo TTS request failed: ${response.status}`);
        }

        const data = (await response.json()) as MimoResponse;
        const audioBase64 = data.choices?.[0]?.message?.audio?.data;
        if (!audioBase64) throw new Error("MiMo response did not include audio data.");

        const cacheDir = path.join(appRoot, "apps/server/.cache/tts");
        await fs.mkdir(cacheDir, { recursive: true });
        const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.wav`;
        await fs.writeFile(path.join(cacheDir, fileName), Buffer.from(audioBase64, "base64"));

        return {
          provider: "mimo",
          audioUrl: `/tts-cache/${fileName}`
        };
      } catch (error) {
        return {
          provider: "mimo",
          error: error instanceof Error ? error.message : "MiMo TTS request failed."
        };
      }
    }
  };
}
