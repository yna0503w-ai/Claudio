import type { LyricsLine } from "../schemas";

const timeTagPattern = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

function parseTime(minutes: string, seconds: string, fraction = "0") {
  const fractionSec = Number(`0.${fraction.padEnd(3, "0").slice(0, 3)}`);
  return Number(minutes) * 60 + Number(seconds) + fractionSec;
}

export function parseLrcLines(raw: string): LyricsLine[] {
  return raw
    .split(/\r?\n/)
    .flatMap((line) => {
      const matches = [...line.matchAll(timeTagPattern)];
      if (matches.length === 0) return [];

      const text = line.replace(timeTagPattern, "").trim();
      if (!text) return [];

      return matches.map((match) => ({
        timeSec: parseTime(match[1], match[2], match[3]),
        text
      }));
    })
    .sort((a, b) => a.timeSec - b.timeSec);
}
