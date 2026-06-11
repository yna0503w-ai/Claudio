import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { DjContext } from "../schemas";
import type { ContextService } from "./providerTypes";

const resolvedStorePath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../store");

export function createContextService(): ContextService {
  return {
    async getContext(): Promise<DjContext> {
      const tasteMarkdown = await fs.readFile(path.join(resolvedStorePath, "taste.md"), "utf8");
      const seed = JSON.parse(
        await fs.readFile(path.join(resolvedStorePath, "seedContext.json"), "utf8")
      ) as Pick<DjContext, "weather" | "schedule">;
      const now = new Date();
      const localTime = new Intl.DateTimeFormat("ja-JP", {
        timeZone: "Asia/Tokyo",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }).format(now);
      const weekday = new Intl.DateTimeFormat("ja-JP", {
        timeZone: "Asia/Tokyo",
        weekday: "long"
      }).format(now);
      const dateLabel = new Intl.DateTimeFormat("ja-JP", {
        timeZone: "Asia/Tokyo",
        month: "long",
        day: "numeric"
      }).format(now);

      return {
        localTime,
        weekday,
        dateLabel,
        weather: seed.weather,
        schedule: seed.schedule,
        tasteMarkdown
      };
    }
  };
}

export const createMockContextService = createContextService;
