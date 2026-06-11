import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TrackSchema, type Track } from "../schemas";
import type { MusicProvider } from "../services/providerTypes";

const seedPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../store/seedTracks.json");

export async function readSeedTracks(): Promise<Track[]> {
  const raw = await fs.readFile(seedPath, "utf8");
  return TrackSchema.array().parse(JSON.parse(raw));
}

export function createMockMusicProvider(): MusicProvider {
  return {
    async search({ message, limit }) {
      const tracks = await readSeedTracks();
      const query = message.toLowerCase();
      const scored = tracks.map((track) => {
        const haystack = `${track.title} ${track.artist} ${track.tags.join(" ")} ${track.mood.join(" ")}`.toLowerCase();
        const score =
          track.tags.filter((word) => query.includes(word.toLowerCase())).length +
          track.mood.filter((word) => query.includes(word.toLowerCase()) || haystack.includes(word.toLowerCase())).length;
        return { track, score };
      });

      return scored
        .sort((a, b) => b.score - a.score || a.track.title.localeCompare(b.track.title))
        .slice(0, limit)
        .map((item) => item.track);
    }
  };
}
