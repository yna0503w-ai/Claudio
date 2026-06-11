import { DjResponseSchema, type DjResponse } from "../schemas";
import { env } from "../env";
import type { LlmProvider } from "../services/providerTypes";
import { createMockLlmProvider } from "./mockLlmProvider";

type DeepSeekResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

export const DEEPSEEK_DJ_SYSTEM_PROMPT =
  "你是 Claudio，一个中文私人 AI DJ。只返回严格 JSON，结构必须匹配：{reply:string, selectedTrackId:string, queue:Track[], narration:{atSec:number,text:string}[]}。只能使用提供的 track ID。reply 和 narration 必须使用中文，语气自然、简洁。";

function extractJson(content: string) {
  const trimmed = content.trim();
  if (trimmed.startsWith("{")) return trimmed;
  const match = trimmed.match(/\{[\s\S]*\}/);
  return match?.[0] ?? trimmed;
}

export function createDeepSeekProvider(): LlmProvider {
  const fallback = createMockLlmProvider();

  return {
    async composeDjResponse(input): Promise<DjResponse> {
      if (!env.deepseekApiKey) {
        return fallback.composeDjResponse(input);
      }

      try {
        const payload = {
          model: env.deepseekModel,
          messages: [
            {
              role: "system",
              content: DEEPSEEK_DJ_SYSTEM_PROMPT
            },
            {
              role: "user",
              content: JSON.stringify({
                request: input.request,
                context: input.context,
                candidates: input.candidates
              })
            }
          ],
          response_format: { type: "json_object" },
          temperature: 0.7,
          stream: false
        };

        const response = await fetch("https://api.deepseek.com/chat/completions", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${env.deepseekApiKey}`
          },
          body: JSON.stringify(payload)
        });

        if (!response.ok) {
          throw new Error(`DeepSeek request failed: ${response.status}`);
        }

        const data = (await response.json()) as DeepSeekResponse;
        const content = data.choices?.[0]?.message?.content ?? "";
        const parsed = DjResponseSchema.parse(JSON.parse(extractJson(content)));
        const candidateIds = new Set(input.candidates.map((track) => track.id));

        return {
          ...parsed,
          selectedTrackId: candidateIds.has(parsed.selectedTrackId)
            ? parsed.selectedTrackId
            : input.candidates[0]?.id ?? "",
          queue: input.candidates
        };
      } catch (error) {
        console.warn(error instanceof Error ? error.message : "DeepSeek request failed");
        return fallback.composeDjResponse(input);
      }
    }
  };
}
