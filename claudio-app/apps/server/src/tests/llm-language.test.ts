import { describe, expect, it } from "vitest";
import { DEEPSEEK_DJ_SYSTEM_PROMPT } from "../providers/deepseekProvider";
import { createMockLlmProvider } from "../providers/mockLlmProvider";

describe("DJ language", () => {
  it("uses Chinese for the local fallback DJ narration", async () => {
    const response = await createMockLlmProvider().composeDjResponse({
      request: { message: "晴天 周杰伦", mode: "bgm" },
      context: {
        localTime: "23:30",
        weekday: "Monday",
        dateLabel: "2026-06-01",
        weather: { condition: "clear", temperatureC: 24, sunset: "18:52" },
        schedule: [],
        tasteMarkdown: ""
      },
      candidates: [
        {
          id: "netease-1",
          title: "晴天",
          artist: "周杰伦",
          durationSec: 180,
          source: "netease",
          sourceId: "1",
          audioUrl: "/api/music/stream/1",
          tags: [],
          mood: []
        }
      ]
    });

    expect(response.reply).toContain("收到");
    expect(response.narration[0]?.text).toContain("正在为你");
  });

  it("asks DeepSeek to return Chinese DJ copy", () => {
    expect(DEEPSEEK_DJ_SYSTEM_PROMPT).toContain("中文");
    expect(DEEPSEEK_DJ_SYSTEM_PROMPT).not.toContain("Japanese");
  });
});
