import { describe, expect, it } from "vitest";
import { formatDuration, getJapaneseClock } from "../lib/time";

describe("formatDuration", () => {
  it("formats seconds as m:ss", () => {
    expect(formatDuration(74)).toBe("1:14");
  });

  it("formats the clock date without weekday parentheses", () => {
    const clock = getJapaneseClock(new Date("2026-05-31T14:38:00Z"));

    expect(clock.date).toBe("5月31日");
    expect(clock.date).not.toContain("(");
  });
});
