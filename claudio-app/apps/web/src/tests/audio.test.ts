import { describe, expect, it } from "vitest";
import { toAbsoluteAudioUrl } from "../lib/audio";

describe("audio helpers", () => {
  it("normalizes relative stream URLs before comparing them with audio.src", () => {
    expect(toAbsoluteAudioUrl("/api/music/stream/lx/token", "http://localhost:5174/")).toBe(
      "http://localhost:5174/api/music/stream/lx/token"
    );
  });
});
