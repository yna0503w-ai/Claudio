import { z } from "zod";

export const TrackSchema = z.object({
  id: z.string(),
  title: z.string(),
  artist: z.string(),
  album: z.string().optional(),
  durationSec: z.number().int().positive(),
  source: z.enum(["local", "netease", "lxmusic"]),
  sourceProvider: z.string().optional(),
  sourceId: z.string().optional(),
  audioUrl: z.string().optional(),
  previewUrl: z.string().optional(),
  providerUrl: z.string().optional(),
  tags: z.array(z.string()),
  mood: z.array(z.string()),
  lyrics: z
    .array(
      z.object({
        timeSec: z.number().nonnegative(),
        text: z.string().min(1)
      })
    )
    .optional()
});

export const DjRequestSchema = z.object({
  message: z.string().min(1),
  mode: z.enum(["station", "bgm", "explain-song"]).default("bgm"),
  currentTrackId: z.string().optional()
});

export const NarrationSchema = z.object({
  atSec: z.number().int().nonnegative(),
  text: z.string().min(1)
});

export const DjResponseSchema = z.object({
  reply: z.string().min(1),
  selectedTrackId: z.string(),
  queue: TrackSchema.array(),
  narration: NarrationSchema.array()
});

export type Track = z.infer<typeof TrackSchema>;
export type LyricsLine = NonNullable<Track["lyrics"]>[number];
export type DjRequest = z.infer<typeof DjRequestSchema>;
export type Narration = z.infer<typeof NarrationSchema>;
export type DjResponse = z.infer<typeof DjResponseSchema>;

export type DjContext = {
  localTime: string;
  weekday: string;
  dateLabel: string;
  weather: {
    condition: string;
    temperatureC: number;
    sunset: string;
  };
  schedule: Array<{
    start: string;
    end: string;
    label: string;
    device?: string;
  }>;
  tasteMarkdown: string;
};

export type PlayerState = {
  status: "idle" | "loading" | "playing" | "paused";
  currentTrack?: Track;
  queue: Track[];
  currentTimeSec: number;
  volume: number;
  theme: "dark" | "light";
};

export const TtsRequestSchema = z.object({
  text: z.string().min(1),
  style: z.string().optional()
});

export type TtsRequest = z.infer<typeof TtsRequestSchema>;
