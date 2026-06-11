import type { DjResponse } from "../schemas";
import type { LlmProvider } from "../services/providerTypes";

export function createMockLlmProvider(): LlmProvider {
  return {
    async composeDjResponse({ context, candidates, request }): Promise<DjResponse> {
      const selected = candidates[0];
      const second = candidates[1];
      const requestMood = request.message.trim();

      return {
        reply: `收到。我为「${requestMood}」整理了一组歌单。现在是 ${context.weekday} ${context.localTime}，先从《${selected.title}》开始，保持节奏清晰、不过分打扰。`,
        selectedTrackId: selected.id,
        queue: candidates,
        narration: [
          {
            atSec: 0,
            text: `Claudio 已就绪，现在是 ${context.localTime}。我正在为你按「${requestMood}」整理前几首歌。`
          },
          {
            atSec: 8,
            text: `第一首是 ${selected.artist} 的《${selected.title}》。先让它把频道带入状态。`
          },
          {
            atSec: 18,
            text: second
              ? `下一首《${second.title}》会把过渡保持得更顺。`
              : "歌单比较短，我会少说一点，把空间留给音乐。"
          }
        ]
      };
    }
  };
}
