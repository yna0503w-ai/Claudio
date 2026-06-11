import { describe, expect, it } from "vitest";
import { CHINESE_TTS_STYLE } from "../lib/api";
import { SPEECH_LANGUAGE } from "../lib/speech";

describe("TTS language", () => {
  it("requests Chinese voice style from the TTS provider", () => {
    expect(CHINESE_TTS_STYLE).toContain("中文");
  });

  it("uses a Chinese browser speech fallback", () => {
    expect(SPEECH_LANGUAGE).toBe("zh-CN");
  });
});
