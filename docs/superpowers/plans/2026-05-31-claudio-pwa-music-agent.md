# Claudio PWA Music Agent Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Claudio-style personal AI radio: a polished PWA player that talks like a private DJ, recommends music from taste, time, weather, and chat context, and can run through a local Node.js server.

**Architecture:** Use a React + Vite PWA for the player, chat, queue, and story-card UI. Use a local Fastify Node.js server as the orchestration hub for taste profile, weather/calendar context, music search, LLM narration, TTS, playback state, and optional speaker output. Build provider adapters behind stable interfaces so the MVP works with local seed data first, then can connect to NetEase Cloud Music, Spotify, weather, TTS, and UPnP without rewriting the UI.

**Tech Stack:** React, Vite, TypeScript, Fastify, WebSocket, Zod, Vitest, Playwright, CSS modules or plain CSS tokens, HTMLAudioElement/Web Audio API, optional SQLite, optional NetEase/Spotify/OpenWeather/TTS/UPnP adapters.

---

## 1. Video Breakdown

Source file inspected: `E:\claudio\clauido-web-en.mp4`

Media facts:

- Format: vertical MP4, `1080x1350`, 30fps.
- Duration: `00:04:30.36`.
- Extracted review frames:
  - `E:\claudio\analysis_frames\contact_10s.jpg`
  - `E:\claudio\analysis_frames\scene_contact.jpg`
  - `E:\claudio\analysis_frames\key\key_00-00-05.jpg` through `key_00-04-25.jpg`

Observed product:

- Name: `Claudio`.
- Positioning: personal AI DJ / private radio / taste-aware music assistant.
- UI modes:
  - Compact story card: top dark glass area, waveform/equalizer, large white music card, DJ transcript, waveform progress, play/pause button.
  - Full web/PWA player: dotted background, pixel-style logo, large pixel clock, date, `ON AIR`, transport controls, volume, queue, chat, input, mic, send.
  - Dark and light theme toggle.
  - Profile/taste panel with status, genre chips, listener stats.
- Core behavior:
  - User asks for music in natural language.
  - Claudio uses taste profile, current time, weather, schedule, mood, and music data.
  - It recommends a small playlist and explains why.
  - It can speak narration before or during playback.
  - It can route playback to local or home speaker targets.
- Back-end concept shown in video:
  - PWA or localhost player.
  - Local Node.js server as the center.
  - API adapters: Claude/LLM, NetEase Cloud Music or Spotify, Fish Audio/TTS, calendar, OpenWeather, UPnP speaker.

Important implementation constraint:

- Do not scrape or stream copyrighted music without authorization. MVP should use local demo tracks, provider preview URLs, or the user's own authorized music source. The architecture can support NetEase/Spotify adapters, but the first working version should not depend on private or unstable music APIs.

## 2. Target Experience

MVP user flow:

1. User opens `http://localhost:5173`.
2. Claudio shows a live radio panel with current time, current track, queue, and chat.
3. User types: `今天要做内容，帮我挑一首 BGM，前奏入耳就能吊起晚上那种氛围感`.
4. Server builds context from local `taste.md`, current time, seed weather, and seed schedule.
5. DJ engine returns five tracks, one selected track, and narration lines.
6. UI updates the queue, highlights the selected song, shows the DJ message, and plays a local demo audio or preview URL.
7. User can pause, seek, favorite, switch theme, and request another song.

Full version user flow:

1. User connects provider accounts or imports local music metadata.
2. Claudio reads calendar/weather and updates the daily station.
3. LLM generates context-specific track choices and spoken narration.
4. TTS generates audio snippets.
5. Player alternates between narration and music, with live waveform animation.
6. Optional UPnP adapter sends playback to a home speaker.

## 3. File Structure

Create a new app under `E:\claudio\claudio-app`.

```text
E:\claudio\claudio-app\
  package.json
  pnpm-workspace.yaml
  .env.example
  README.md
  docs\
    product-breakdown.md
    qa-checklist.md
  apps\
    web\
      index.html
      package.json
      vite.config.ts
      tsconfig.json
      src\
        main.tsx
        App.tsx
        styles\
          tokens.css
          app.css
        data\
          demoTracks.ts
          demoMessages.ts
        lib\
          api.ts
          audio.ts
          time.ts
        components\
          AppShell.tsx
          PixelClock.tsx
          PlayerControls.tsx
          QueueList.tsx
          DjChat.tsx
          StoryCard.tsx
          ThemeToggle.tsx
          Waveform.tsx
        tests\
          player-state.test.ts
        e2e\
          claudio.spec.ts
    server\
      package.json
      tsconfig.json
      src\
        index.ts
        env.ts
        schemas.ts
        store\
          taste.md
          seedTracks.json
          seedContext.json
        services\
          contextService.ts
          djService.ts
          musicService.ts
          playerState.ts
          providerTypes.ts
        providers\
          mockLlmProvider.ts
          mockMusicProvider.ts
          openWeatherProvider.ts
          spotifyProvider.ts
          neteaseProvider.ts
          ttsProvider.ts
          upnpProvider.ts
        tests\
          dj-service.test.ts
          player-state.test.ts
```

Responsibility boundaries:

- `apps/web/src/components/*`: visual and interaction components only.
- `apps/web/src/lib/api.ts`: typed HTTP/WebSocket calls to the server.
- `apps/web/src/lib/audio.ts`: browser playback and Web Audio analysis.
- `apps/server/src/services/*`: business logic and orchestration.
- `apps/server/src/providers/*`: replaceable external integrations.
- `apps/server/src/store/*`: local seed data and taste profile.

## 4. Visual System

Reference traits to reproduce:

- Canvas: centered vertical panel, max width around `760px`, dark ambient backdrop.
- Background: subtle dotted grid, sparse colored pixels, soft edge glow.
- Typography:
  - Pixel display font for logo, clock, labels, queue items.
  - Clean sans-serif for chat text and song titles.
  - No negative letter spacing.
- Color tokens:
  - `--bg`: `#05060a`
  - `--panel`: `rgba(12, 14, 20, 0.86)`
  - `--panel-strong`: `#0b0d12`
  - `--paper`: `#f7f7f2`
  - `--text`: `#f4f4ef`
  - `--muted`: `#8d9099`
  - `--accent`: `#46f0a8`
  - `--accent-soft`: `rgba(70, 240, 168, 0.18)`
  - `--line`: `rgba(255, 255, 255, 0.12)`
  - `--danger`: `#ff6f8f`
- Component geometry:
  - Main panel radius: `20px`.
  - Buttons: round icon controls for transport, segmented controls for theme, rectangular input.
  - Song cards: selected track gets green border, dark translucent fill.
  - Compact story card: black top, white lower card, large rounded inner transcript block.
- Motion:
  - Equalizer bars animate continuously while playing.
  - Progress bar advances based on audio time.
  - Chat message appears with a short fade/slide.
  - Theme switch has a short cross-fade.
  - Respect `prefers-reduced-motion`.

## 5. Data Contracts

Use these shared model shapes in `apps/server/src/schemas.ts` and mirror them in the web app through generated or copied TypeScript types for the MVP.

```ts
export type Track = {
  id: string;
  title: string;
  artist: string;
  album?: string;
  durationSec: number;
  source: "local" | "spotify" | "netease";
  audioUrl?: string;
  previewUrl?: string;
  tags: string[];
  mood: string[];
};

export type DjContext = {
  localTime: string;
  weekday: string;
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

export type DjRequest = {
  message: string;
  mode: "station" | "bgm" | "explain-song";
  currentTrackId?: string;
};

export type DjResponse = {
  reply: string;
  selectedTrackId: string;
  queue: Track[];
  narration: Array<{
    atSec: number;
    text: string;
  }>;
};

export type PlayerState = {
  status: "idle" | "loading" | "playing" | "paused";
  currentTrack?: Track;
  queue: Track[];
  currentTimeSec: number;
  volume: number;
  theme: "dark" | "light";
};
```

## 6. Implementation Tasks

### Task 1: Scaffold The Workspace

**Files:**

- Create: `E:\claudio\claudio-app\package.json`
- Create: `E:\claudio\claudio-app\pnpm-workspace.yaml`
- Create: `E:\claudio\claudio-app\.env.example`
- Create: `E:\claudio\claudio-app\README.md`
- Create: `E:\claudio\claudio-app\apps\web\package.json`
- Create: `E:\claudio\claudio-app\apps\server\package.json`

- [ ] **Step 1: Create the monorepo folders**

Run:

```powershell
Set-Location E:\claudio
New-Item -ItemType Directory -Force -Path .\claudio-app\apps\web, .\claudio-app\apps\server, .\claudio-app\docs | Out-Null
Set-Location .\claudio-app
```

Expected: `E:\claudio\claudio-app` exists with `apps\web`, `apps\server`, and `docs`.

- [ ] **Step 2: Add root workspace files**

Create `package.json`:

```json
{
  "name": "claudio-app",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "pnpm --parallel dev",
    "dev:web": "pnpm --filter @claudio/web dev",
    "dev:server": "pnpm --filter @claudio/server dev",
    "test": "pnpm -r test",
    "lint": "pnpm -r lint",
    "build": "pnpm -r build"
  },
  "devDependencies": {
    "typescript": "^5.8.0"
  }
}
```

Create `pnpm-workspace.yaml`:

```yaml
packages:
  - "apps/*"
```

Create `.env.example`:

```bash
PORT=8765
PUBLIC_SERVER_URL=http://localhost:8765
LLM_PROVIDER=mock
MUSIC_PROVIDER=mock
WEATHER_PROVIDER=mock
TTS_PROVIDER=mock
```

- [ ] **Step 3: Install packages**

Run:

```powershell
corepack enable
pnpm install
```

Expected: install completes and creates `pnpm-lock.yaml`.

- [ ] **Step 4: Commit**

Run:

```powershell
git add claudio-app
git commit -m "chore: scaffold claudio workspace"
```

Expected: commit succeeds if the parent folder is a git repo. If it is not a git repo, run `git init` inside `E:\claudio\claudio-app` first, then commit.

### Task 2: Build Server Schemas And Seed Data

**Files:**

- Create: `E:\claudio\claudio-app\apps\server\src\schemas.ts`
- Create: `E:\claudio\claudio-app\apps\server\src\store\taste.md`
- Create: `E:\claudio\claudio-app\apps\server\src\store\seedTracks.json`
- Create: `E:\claudio\claudio-app\apps\server\src\store\seedContext.json`
- Create: `E:\claudio\claudio-app\apps\server\src\tests\dj-service.test.ts`

- [ ] **Step 1: Create server package**

Create `apps/server/package.json`:

```json
{
  "name": "@claudio/server",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc -p tsconfig.json",
    "test": "vitest run",
    "lint": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "@fastify/cors": "^11.0.0",
    "@fastify/websocket": "^11.0.0",
    "fastify": "^5.0.0",
    "zod": "^3.24.0"
  },
  "devDependencies": {
    "tsx": "^4.19.0",
    "typescript": "^5.8.0",
    "vitest": "^3.0.0"
  }
}
```

Create `apps/server/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "dist"
  },
  "include": ["src"]
}
```

- [ ] **Step 2: Write the failing DJ service test**

Create `apps/server/src/tests/dj-service.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { createDjSession } from "../services/djService";
import { createMockContextService } from "../services/contextService";
import { createMockMusicProvider } from "../providers/mockMusicProvider";
import { createMockLlmProvider } from "../providers/mockLlmProvider";

describe("createDjSession", () => {
  it("returns five ranked tracks, a selected track, and narration", async () => {
    const session = await createDjSession({
      request: {
        message: "今晚做内容，找一首开头就有夜晚氛围的 BGM",
        mode: "bgm"
      },
      contextService: createMockContextService(),
      musicProvider: createMockMusicProvider(),
      llmProvider: createMockLlmProvider()
    });

    expect(session.queue).toHaveLength(5);
    expect(session.selectedTrackId).toBe(session.queue[0].id);
    expect(session.reply).toContain("今晚");
    expect(session.narration.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 3: Run the failing test**

Run:

```powershell
pnpm --filter @claudio/server test
```

Expected: fail because `services/djService`, `contextService`, and mock providers do not exist yet.

- [ ] **Step 4: Add schemas**

Create `apps/server/src/schemas.ts` with the exact data contracts from section 5 and add Zod validators:

```ts
import { z } from "zod";

export const TrackSchema = z.object({
  id: z.string(),
  title: z.string(),
  artist: z.string(),
  album: z.string().optional(),
  durationSec: z.number().int().positive(),
  source: z.enum(["local", "spotify", "netease"]),
  audioUrl: z.string().optional(),
  previewUrl: z.string().optional(),
  tags: z.array(z.string()),
  mood: z.array(z.string())
});

export const DjRequestSchema = z.object({
  message: z.string().min(1),
  mode: z.enum(["station", "bgm", "explain-song"]),
  currentTrackId: z.string().optional()
});

export type Track = z.infer<typeof TrackSchema>;
export type DjRequest = z.infer<typeof DjRequestSchema>;

export type DjContext = {
  localTime: string;
  weekday: string;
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

export type DjResponse = {
  reply: string;
  selectedTrackId: string;
  queue: Track[];
  narration: Array<{
    atSec: number;
    text: string;
  }>;
};
```

- [ ] **Step 5: Add seed taste and tracks**

Create `apps/server/src/store/taste.md`:

```markdown
# Claudio DJ Taste

## Preferred Moods
- late-night quiet focus
- dusk walk
- Chinese morning songs
- neo-classical work sessions
- soft vocal tracks for reflective moments

## Favorite Tags
- ambient
- neo-classical
- mandopop
- indie folk
- trip-hop
- post-punk
- piano

## Avoid
- harsh EDM drops before noon
- novelty songs
- aggressive ad-like intros
```

Create `apps/server/src/store/seedTracks.json`:

```json
[
  {
    "id": "local-if-bread",
    "title": "If",
    "artist": "Bread",
    "album": "Manna",
    "durationSec": 207,
    "source": "local",
    "audioUrl": "/audio/if-demo.mp3",
    "tags": ["soft-rock", "classic", "breath"],
    "mood": ["late-night", "gentle", "reflective"]
  },
  {
    "id": "local-dreams",
    "title": "Dreams",
    "artist": "Fleetwood Mac",
    "durationSec": 257,
    "source": "local",
    "audioUrl": "/audio/dreams-demo.mp3",
    "tags": ["classic", "soft-groove"],
    "mood": ["night", "warm", "open"]
  },
  {
    "id": "local-fade-into-you",
    "title": "Fade Into You",
    "artist": "Mazzy Star",
    "durationSec": 295,
    "source": "local",
    "audioUrl": "/audio/fade-demo.mp3",
    "tags": ["dream-pop", "slow"],
    "mood": ["dusk", "hazy", "intimate"]
  },
  {
    "id": "local-wicked-game",
    "title": "Wicked Game",
    "artist": "Chris Isaak",
    "durationSec": 286,
    "source": "local",
    "audioUrl": "/audio/wicked-demo.mp3",
    "tags": ["guitar", "cinematic"],
    "mood": ["night", "lonely", "cinematic"]
  },
  {
    "id": "local-night-we-met",
    "title": "The Night We Met",
    "artist": "Lord Huron",
    "durationSec": 208,
    "source": "local",
    "audioUrl": "/audio/night-demo.mp3",
    "tags": ["indie-folk", "memory"],
    "mood": ["night", "sad", "soft"]
  }
]
```

Create `apps/server/src/store/seedContext.json`:

```json
{
  "weather": {
    "condition": "clear",
    "temperatureC": 22,
    "sunset": "18:56"
  },
  "schedule": [
    {
      "start": "09:12",
      "end": "10:00",
      "label": "room wakeup",
      "device": "local"
    },
    {
      "start": "10:00",
      "end": "12:00",
      "label": "deep work",
      "device": "headphones"
    }
  ]
}
```

- [ ] **Step 6: Commit**

Run:

```powershell
git add apps/server package.json pnpm-workspace.yaml .env.example
git commit -m "feat: add claudio server schemas and seeds"
```

### Task 3: Implement The DJ Engine With Mock Providers

**Files:**

- Create: `E:\claudio\claudio-app\apps\server\src\services\djService.ts`
- Create: `E:\claudio\claudio-app\apps\server\src\services\contextService.ts`
- Create: `E:\claudio\claudio-app\apps\server\src\services\providerTypes.ts`
- Create: `E:\claudio\claudio-app\apps\server\src\providers\mockMusicProvider.ts`
- Create: `E:\claudio\claudio-app\apps\server\src\providers\mockLlmProvider.ts`

- [ ] **Step 1: Define provider interfaces**

Create `apps/server/src/services/providerTypes.ts`:

```ts
import type { DjContext, DjRequest, DjResponse, Track } from "../schemas";

export type ContextService = {
  getContext: () => Promise<DjContext>;
};

export type MusicProvider = {
  search: (input: {
    message: string;
    context: DjContext;
    limit: number;
  }) => Promise<Track[]>;
};

export type LlmProvider = {
  composeDjResponse: (input: {
    request: DjRequest;
    context: DjContext;
    candidates: Track[];
  }) => Promise<DjResponse>;
};
```

- [ ] **Step 2: Implement context service**

Create `apps/server/src/services/contextService.ts`:

```ts
import fs from "node:fs/promises";
import path from "node:path";
import type { ContextService } from "./providerTypes";

const storePath = path.join(process.cwd(), "src", "store");

export function createMockContextService(): ContextService {
  return {
    async getContext() {
      const tasteMarkdown = await fs.readFile(path.join(storePath, "taste.md"), "utf8");
      const seed = JSON.parse(
        await fs.readFile(path.join(storePath, "seedContext.json"), "utf8")
      ) as {
        weather: { condition: string; temperatureC: number; sunset: string };
        schedule: Array<{ start: string; end: string; label: string; device?: string }>;
      };

      return {
        localTime: "21:11",
        weekday: "Monday",
        weather: seed.weather,
        schedule: seed.schedule,
        tasteMarkdown
      };
    }
  };
}
```

- [ ] **Step 3: Implement music provider**

Create `apps/server/src/providers/mockMusicProvider.ts`:

```ts
import fs from "node:fs/promises";
import path from "node:path";
import { TrackSchema, type Track } from "../schemas";
import type { MusicProvider } from "../services/providerTypes";

const moodWords = ["晚", "夜", "night", "dusk", "quiet", "内容", "bgm", "氛围"];

export function createMockMusicProvider(): MusicProvider {
  return {
    async search({ message, limit }) {
      const raw = await fs.readFile(
        path.join(process.cwd(), "src", "store", "seedTracks.json"),
        "utf8"
      );
      const tracks = TrackSchema.array().parse(JSON.parse(raw));
      const scored = tracks
        .map((track: Track) => {
          const haystack = `${track.title} ${track.artist} ${track.tags.join(" ")} ${track.mood.join(" ")}`.toLowerCase();
          const score =
            moodWords.filter((word) => message.toLowerCase().includes(word)).length +
            track.mood.filter((word) => haystack.includes(word)).length;
          return { track, score };
        })
        .sort((a, b) => b.score - a.score || a.track.title.localeCompare(b.track.title));

      return scored.slice(0, limit).map((item) => item.track);
    }
  };
}
```

- [ ] **Step 4: Implement mock LLM provider**

Create `apps/server/src/providers/mockLlmProvider.ts`:

```ts
import type { LlmProvider } from "../services/providerTypes";

export function createMockLlmProvider(): LlmProvider {
  return {
    async composeDjResponse({ request, context, candidates }) {
      const selected = candidates[0];
      return {
        reply: `明白了。现在是${context.weekday} ${context.localTime}，天气${context.weather.condition}，我先挑 ${selected.title}。它的开头不会抢内容，但能把今晚的空气慢慢铺开。`,
        selectedTrackId: selected.id,
        queue: candidates,
        narration: [
          {
            atSec: 0,
            text: `This is Claudio. It is ${context.localTime}, and here is a song that moves with your breath.`
          },
          {
            atSec: 8,
            text: `You asked for ${request.mode}, so I picked ${selected.title} by ${selected.artist}.`
          }
        ]
      };
    }
  };
}
```

- [ ] **Step 5: Implement DJ service**

Create `apps/server/src/services/djService.ts`:

```ts
import type { DjRequest, DjResponse } from "../schemas";
import type { ContextService, LlmProvider, MusicProvider } from "./providerTypes";

export async function createDjSession(input: {
  request: DjRequest;
  contextService: ContextService;
  musicProvider: MusicProvider;
  llmProvider: LlmProvider;
}): Promise<DjResponse> {
  const context = await input.contextService.getContext();
  const candidates = await input.musicProvider.search({
    message: input.request.message,
    context,
    limit: 5
  });

  if (candidates.length === 0) {
    return {
      reply: "我没有找到能匹配这次氛围的曲目。先换一个更宽的描述，比如夜晚、安静、华语或器乐。",
      selectedTrackId: "",
      queue: [],
      narration: []
    };
  }

  return input.llmProvider.composeDjResponse({
    request: input.request,
    context,
    candidates
  });
}
```

- [ ] **Step 6: Verify test passes**

Run:

```powershell
pnpm --filter @claudio/server test
```

Expected: `dj-service.test.ts` passes.

- [ ] **Step 7: Commit**

Run:

```powershell
git add apps/server/src
git commit -m "feat: add mock dj engine"
```

### Task 4: Expose The Local API And WebSocket State

**Files:**

- Create: `E:\claudio\claudio-app\apps\server\src\index.ts`
- Create: `E:\claudio\claudio-app\apps\server\src\env.ts`
- Create: `E:\claudio\claudio-app\apps\server\src\services\playerState.ts`
- Create: `E:\claudio\claudio-app\apps\server\src\tests\player-state.test.ts`

- [ ] **Step 1: Write player state test**

Create `apps/server/src/tests/player-state.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { createPlayerStateStore } from "../services/playerState";

describe("player state", () => {
  it("updates queue, selected track, playback status, and volume", () => {
    const store = createPlayerStateStore();
    store.setVolume(0.42);
    store.setQueue([
      {
        id: "a",
        title: "If",
        artist: "Bread",
        durationSec: 207,
        source: "local",
        tags: ["soft-rock"],
        mood: ["night"]
      }
    ]);
    store.play("a");

    expect(store.getState().volume).toBe(0.42);
    expect(store.getState().status).toBe("playing");
    expect(store.getState().currentTrack?.id).toBe("a");
  });
});
```

- [ ] **Step 2: Implement player state store**

Create `apps/server/src/services/playerState.ts`:

```ts
import type { Track } from "../schemas";

export type PlayerState = {
  status: "idle" | "loading" | "playing" | "paused";
  currentTrack?: Track;
  queue: Track[];
  currentTimeSec: number;
  volume: number;
  theme: "dark" | "light";
};

export function createPlayerStateStore() {
  let state: PlayerState = {
    status: "idle",
    queue: [],
    currentTimeSec: 0,
    volume: 0.8,
    theme: "dark"
  };

  return {
    getState: () => state,
    setQueue(queue: Track[]) {
      state = { ...state, queue, currentTrack: queue[0], currentTimeSec: 0 };
    },
    play(trackId?: string) {
      const currentTrack = trackId
        ? state.queue.find((track) => track.id === trackId)
        : state.currentTrack;
      state = { ...state, status: "playing", currentTrack };
    },
    pause() {
      state = { ...state, status: "paused" };
    },
    seek(currentTimeSec: number) {
      state = { ...state, currentTimeSec: Math.max(0, currentTimeSec) };
    },
    setVolume(volume: number) {
      state = { ...state, volume: Math.min(1, Math.max(0, volume)) };
    },
    setTheme(theme: "dark" | "light") {
      state = { ...state, theme };
    }
  };
}
```

- [ ] **Step 3: Implement Fastify server**

Create `apps/server/src/env.ts`:

```ts
export const env = {
  port: Number(process.env.PORT ?? 8765),
  host: "0.0.0.0"
};
```

Create `apps/server/src/index.ts`:

```ts
import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import Fastify from "fastify";
import { DjRequestSchema } from "./schemas";
import { env } from "./env";
import { createMockLlmProvider } from "./providers/mockLlmProvider";
import { createMockMusicProvider } from "./providers/mockMusicProvider";
import { createMockContextService } from "./services/contextService";
import { createDjSession } from "./services/djService";
import { createPlayerStateStore } from "./services/playerState";

const app = Fastify({ logger: true });
const player = createPlayerStateStore();
const clients = new Set<{ send: (payload: string) => void }>();

function broadcastState() {
  const payload = JSON.stringify({ type: "player-state", data: player.getState() });
  for (const client of clients) client.send(payload);
}

await app.register(cors, { origin: true });
await app.register(websocket);

app.get("/api/health", async () => ({ ok: true, name: "Claudio Server" }));

app.get("/api/player", async () => player.getState());

app.post("/api/player/control", async (request) => {
  const body = request.body as { action: "play" | "pause" | "seek" | "volume" | "theme"; value?: unknown };
  if (body.action === "play") player.play(typeof body.value === "string" ? body.value : undefined);
  if (body.action === "pause") player.pause();
  if (body.action === "seek") player.seek(Number(body.value ?? 0));
  if (body.action === "volume") player.setVolume(Number(body.value ?? 0.8));
  if (body.action === "theme" && (body.value === "dark" || body.value === "light")) player.setTheme(body.value);
  broadcastState();
  return player.getState();
});

app.post("/api/dj/session", async (request) => {
  const parsed = DjRequestSchema.parse(request.body);
  const response = await createDjSession({
    request: parsed,
    contextService: createMockContextService(),
    musicProvider: createMockMusicProvider(),
    llmProvider: createMockLlmProvider()
  });
  player.setQueue(response.queue);
  broadcastState();
  return response;
});

app.get("/ws", { websocket: true }, (socket) => {
  clients.add(socket);
  socket.send(JSON.stringify({ type: "player-state", data: player.getState() }));
  socket.on("close", () => clients.delete(socket));
});

await app.listen({ port: env.port, host: env.host });
```

- [ ] **Step 4: Verify API locally**

Run:

```powershell
pnpm --filter @claudio/server dev
```

In another terminal:

```powershell
Invoke-RestMethod http://localhost:8765/api/health
Invoke-RestMethod http://localhost:8765/api/dj/session -Method Post -ContentType "application/json" -Body '{"message":"今晚做内容，帮我挑一首 BGM","mode":"bgm"}'
```

Expected:

- Health returns `{ ok: true, name: "Claudio Server" }`.
- DJ session returns `reply`, `selectedTrackId`, `queue`, and `narration`.

- [ ] **Step 5: Commit**

Run:

```powershell
git add apps/server/src
git commit -m "feat: expose claudio local server api"
```

### Task 5: Build The Web App Shell

**Files:**

- Create: `E:\claudio\claudio-app\apps\web\package.json`
- Create: `E:\claudio\claudio-app\apps\web\index.html`
- Create: `E:\claudio\claudio-app\apps\web\vite.config.ts`
- Create: `E:\claudio\claudio-app\apps\web\src\main.tsx`
- Create: `E:\claudio\claudio-app\apps\web\src\App.tsx`
- Create: `E:\claudio\claudio-app\apps\web\src\styles\tokens.css`
- Create: `E:\claudio\claudio-app\apps\web\src\styles\app.css`
- Create: `E:\claudio\claudio-app\apps\web\src\components\AppShell.tsx`

- [ ] **Step 1: Create web package**

Create `apps/web/package.json`:

```json
{
  "name": "@claudio/web",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "build": "tsc -b && vite build",
    "test": "vitest run",
    "lint": "tsc -b --noEmit",
    "e2e": "playwright test"
  },
  "dependencies": {
    "@vitejs/plugin-react": "^4.3.0",
    "vite": "^6.0.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "lucide-react": "^0.468.0"
  },
  "devDependencies": {
    "@playwright/test": "^1.49.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "typescript": "^5.8.0",
    "vitest": "^3.0.0"
  }
}
```

Create `apps/web/vite.config.ts`:

```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:8765",
      "/ws": {
        target: "ws://localhost:8765",
        ws: true
      }
    }
  }
});
```

- [ ] **Step 2: Add visual tokens**

Create `apps/web/src/styles/tokens.css`:

```css
:root {
  color-scheme: dark;
  --bg: #05060a;
  --panel: rgba(12, 14, 20, 0.86);
  --panel-strong: #0b0d12;
  --paper: #f7f7f2;
  --paper-muted: #e8e8e1;
  --text: #f4f4ef;
  --text-dark: #101116;
  --muted: #8d9099;
  --accent: #46f0a8;
  --accent-soft: rgba(70, 240, 168, 0.18);
  --line: rgba(255, 255, 255, 0.12);
  --shadow: 0 24px 80px rgba(0, 0, 0, 0.45);
  --radius-panel: 20px;
  --radius-card: 8px;
  --font-display: "Courier New", "SFMono-Regular", Consolas, monospace;
  --font-body: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

[data-theme="light"] {
  color-scheme: light;
  --bg: #f6f3ff;
  --panel: rgba(255, 255, 255, 0.86);
  --panel-strong: #ffffff;
  --paper: #ffffff;
  --text: #11131a;
  --muted: #646875;
  --line: rgba(10, 10, 20, 0.12);
  --shadow: 0 24px 80px rgba(89, 68, 138, 0.22);
}
```

Create `apps/web/src/styles/app.css`:

```css
@import "./tokens.css";

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-width: 320px;
  min-height: 100vh;
  font-family: var(--font-body);
  color: var(--text);
  background:
    radial-gradient(circle at 70% 15%, rgba(70, 240, 168, 0.16), transparent 30%),
    radial-gradient(circle at 20% 80%, rgba(82, 70, 240, 0.18), transparent 34%),
    var(--bg);
}

button,
input {
  font: inherit;
}

button {
  cursor: pointer;
}

.app-root {
  min-height: 100vh;
  padding: 32px 16px;
  display: grid;
  place-items: center;
}

.claudio-panel {
  width: min(760px, 100%);
  min-height: min(1120px, calc(100vh - 64px));
  border: 1px solid var(--line);
  border-radius: var(--radius-panel);
  background:
    radial-gradient(circle, rgba(255,255,255,0.09) 1px, transparent 1px) 0 0 / 18px 18px,
    var(--panel);
  box-shadow: var(--shadow);
  overflow: hidden;
  backdrop-filter: blur(18px);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
```

- [ ] **Step 3: Create app shell**

Create `apps/web/src/main.tsx`:

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/app.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
```

Create `apps/web/src/App.tsx`:

```tsx
import { AppShell } from "./components/AppShell";

export default function App() {
  return (
    <main className="app-root">
      <AppShell />
    </main>
  );
}
```

Create `apps/web/src/components/AppShell.tsx`:

```tsx
export function AppShell() {
  return (
    <section className="claudio-panel" aria-label="Claudio personal radio">
      <header className="topbar">
        <div className="brand">Claudio</div>
        <div className="topbar-actions">
          <button className="pill-button">LOGIN</button>
          <button className="pill-button is-active">DARK</button>
          <button className="pill-button">LIGHT</button>
        </div>
      </header>
      <section className="clock-section">
        <div className="clock">21:11</div>
        <div className="date">Monday<br />20 APR 2026</div>
        <div className="on-air"><span /> ON AIR</div>
      </section>
    </section>
  );
}
```

Append these classes to `apps/web/src/styles/app.css`:

```css
.topbar {
  height: 92px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 28px;
  border-bottom: 1px solid var(--line);
}

.brand,
.clock,
.date,
.on-air,
.pill-button {
  font-family: var(--font-display);
  letter-spacing: 0;
}

.brand {
  font-size: clamp(28px, 6vw, 46px);
}

.topbar-actions {
  display: flex;
  gap: 8px;
}

.pill-button {
  border: 1px solid var(--line);
  color: var(--text);
  background: transparent;
  border-radius: 999px;
  padding: 8px 14px;
  font-size: 12px;
}

.pill-button.is-active {
  background: var(--paper);
  color: var(--text-dark);
}

.clock-section {
  min-height: 270px;
  display: grid;
  place-items: center;
  text-align: center;
  border-bottom: 1px solid var(--line);
}

.clock {
  font-size: clamp(64px, 14vw, 112px);
  line-height: 1;
}

.date {
  margin-top: 18px;
  color: var(--muted);
  font-size: 16px;
  line-height: 1.6;
}

.on-air {
  margin-top: 16px;
  color: var(--accent);
  font-size: 13px;
}

.on-air span {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 14px var(--accent);
}
```

- [ ] **Step 4: Run web app**

Run:

```powershell
pnpm --filter @claudio/web dev
```

Expected: Vite serves the app at `http://localhost:5173` and the screen shows the Claudio header, clock, date, and theme buttons.

- [ ] **Step 5: Commit**

Run:

```powershell
git add apps/web
git commit -m "feat: build claudio web shell"
```

### Task 6: Implement Player Controls, Queue, And Browser Audio

**Files:**

- Create: `E:\claudio\claudio-app\apps\web\src\components\PlayerControls.tsx`
- Create: `E:\claudio\claudio-app\apps\web\src\components\QueueList.tsx`
- Create: `E:\claudio\claudio-app\apps\web\src\components\Waveform.tsx`
- Create: `E:\claudio\claudio-app\apps\web\src\lib\audio.ts`
- Modify: `E:\claudio\claudio-app\apps\web\src\components\AppShell.tsx`
- Modify: `E:\claudio\claudio-app\apps\web\src\styles\app.css`

- [ ] **Step 1: Add browser audio helper**

Create `apps/web/src/lib/audio.ts`:

```ts
export type BrowserPlayer = {
  audio: HTMLAudioElement;
  play: (url: string) => Promise<void>;
  pause: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
};

export function createBrowserPlayer(): BrowserPlayer {
  const audio = new Audio();
  audio.preload = "metadata";

  return {
    audio,
    async play(url) {
      if (audio.src !== url) audio.src = url;
      await audio.play();
    },
    pause() {
      audio.pause();
    },
    seek(seconds) {
      audio.currentTime = Math.max(0, seconds);
    },
    setVolume(volume) {
      audio.volume = Math.min(1, Math.max(0, volume));
    }
  };
}
```

- [ ] **Step 2: Add waveform component**

Create `apps/web/src/components/Waveform.tsx`:

```tsx
type WaveformProps = {
  active: boolean;
  bars?: number;
};

export function Waveform({ active, bars = 42 }: WaveformProps) {
  return (
    <div className="waveform" aria-hidden="true" data-active={active}>
      {Array.from({ length: bars }, (_, index) => (
        <span
          key={index}
          style={{ "--i": index, "--h": `${20 + ((index * 13) % 54)}%` } as React.CSSProperties}
        />
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Add player controls**

Create `apps/web/src/components/PlayerControls.tsx`:

```tsx
import { Heart, Pause, Play, SkipBack, SkipForward, Square } from "lucide-react";
import { Waveform } from "./Waveform";

type PlayerControlsProps = {
  title: string;
  artist: string;
  isPlaying: boolean;
  progress: number;
  duration: number;
  volume: number;
  onTogglePlay: () => void;
  onVolume: (value: number) => void;
};

export function PlayerControls(props: PlayerControlsProps) {
  const time = `${Math.floor(props.progress / 60)}:${String(Math.floor(props.progress % 60)).padStart(2, "0")}`;
  const total = `${Math.floor(props.duration / 60)}:${String(Math.floor(props.duration % 60)).padStart(2, "0")}`;

  return (
    <section className="player-strip" aria-label="Player controls">
      <div className="now-playing">
        <Waveform active={props.isPlaying} bars={4} />
        <div>
          <strong>{props.title}</strong>
          <span>{props.artist}</span>
        </div>
      </div>
      <div className="transport">
        <button aria-label="Previous track"><SkipBack size={18} /></button>
        <button aria-label={props.isPlaying ? "Pause" : "Play"} onClick={props.onTogglePlay}>
          {props.isPlaying ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button aria-label="Next track"><SkipForward size={18} /></button>
        <button aria-label="Stop"><Square size={16} /></button>
        <button aria-label="Favorite"><Heart size={18} /></button>
      </div>
      <label className="volume">
        <span>VOL</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={props.volume}
          onChange={(event) => props.onVolume(Number(event.currentTarget.value))}
        />
      </label>
      <div className="progress-line">
        <span>{time}</span>
        <progress max={props.duration || 1} value={props.progress} />
        <span>{total}</span>
      </div>
    </section>
  );
}
```

- [ ] **Step 4: Add queue list**

Create `apps/web/src/components/QueueList.tsx`:

```tsx
type QueueTrack = {
  id: string;
  title: string;
  artist: string;
};

type QueueListProps = {
  tracks: QueueTrack[];
  selectedId?: string;
  onSelect: (trackId: string) => void;
};

export function QueueList({ tracks, selectedId, onSelect }: QueueListProps) {
  return (
    <section className="queue-section" aria-label="Queue">
      <div className="queue-header">
        <span>QUEUE</span>
        <span>{tracks.length} TRACKS</span>
      </div>
      <ol className="queue-list">
        {tracks.map((track, index) => (
          <li key={track.id}>
            <button
              className={track.id === selectedId ? "queue-row is-selected" : "queue-row"}
              onClick={() => onSelect(track.id)}
            >
              <span>{track.id === selectedId ? "▶" : index + 1}</span>
              <strong>{track.title}</strong>
              <em>{track.artist}</em>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
```

- [ ] **Step 5: Wire controls into AppShell**

Modify `apps/web/src/components/AppShell.tsx` so it owns local state with the seed tracks first. Keep server integration for the next task.

```tsx
import { useMemo, useState } from "react";
import { PlayerControls } from "./PlayerControls";
import { QueueList } from "./QueueList";

const seedTracks = [
  { id: "local-if-bread", title: "If", artist: "Bread", durationSec: 207 },
  { id: "local-dreams", title: "Dreams", artist: "Fleetwood Mac", durationSec: 257 },
  { id: "local-fade-into-you", title: "Fade Into You", artist: "Mazzy Star", durationSec: 295 },
  { id: "local-wicked-game", title: "Wicked Game", artist: "Chris Isaak", durationSec: 286 },
  { id: "local-night-we-met", title: "The Night We Met", artist: "Lord Huron", durationSec: 208 }
];

export function AppShell() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [selectedId, setSelectedId] = useState(seedTracks[0].id);
  const [isPlaying, setIsPlaying] = useState(true);
  const [volume, setVolume] = useState(0.8);
  const selected = useMemo(
    () => seedTracks.find((track) => track.id === selectedId) ?? seedTracks[0],
    [selectedId]
  );

  return (
    <section className="claudio-panel" data-theme={theme} aria-label="Claudio personal radio">
      <header className="topbar">
        <div className="brand">Claudio</div>
        <div className="topbar-actions">
          <button className="pill-button">LOGIN</button>
          <button className={theme === "dark" ? "pill-button is-active" : "pill-button"} onClick={() => setTheme("dark")}>DARK</button>
          <button className={theme === "light" ? "pill-button is-active" : "pill-button"} onClick={() => setTheme("light")}>LIGHT</button>
        </div>
      </header>
      <section className="clock-section">
        <div className="clock">21:11</div>
        <div className="date">Monday<br />20 APR 2026</div>
        <div className="on-air"><span /> ON AIR</div>
      </section>
      <PlayerControls
        title={selected.title}
        artist={selected.artist}
        isPlaying={isPlaying}
        progress={74}
        duration={selected.durationSec}
        volume={volume}
        onTogglePlay={() => setIsPlaying((value) => !value)}
        onVolume={setVolume}
      />
      <QueueList tracks={seedTracks} selectedId={selectedId} onSelect={setSelectedId} />
    </section>
  );
}
```

- [ ] **Step 6: Add player CSS**

Append this CSS to `apps/web/src/styles/app.css`:

```css
.player-strip {
  min-height: 148px;
  padding: 20px 28px 16px;
  border-bottom: 1px solid var(--line);
  display: grid;
  grid-template-columns: minmax(180px, 1fr) auto minmax(130px, 180px);
  gap: 18px;
  align-items: center;
}

.now-playing {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.now-playing strong,
.now-playing span {
  display: block;
  font-family: var(--font-display);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.now-playing strong {
  color: var(--text);
  font-size: 18px;
}

.now-playing span {
  color: var(--muted);
  font-size: 13px;
  text-transform: uppercase;
}

.transport {
  display: flex;
  align-items: center;
  gap: 10px;
}

.transport button,
.chat-input button {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  border: 1px solid var(--line);
  color: var(--text);
  background: rgba(255, 255, 255, 0.04);
  display: grid;
  place-items: center;
}

.volume {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-display);
  color: var(--muted);
  font-size: 12px;
}

.volume input {
  width: 100%;
  accent-color: var(--accent);
}

.progress-line {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: 48px 1fr 48px;
  gap: 14px;
  align-items: center;
  color: var(--muted);
  font-family: var(--font-display);
  font-size: 12px;
}

.progress-line progress {
  width: 100%;
  height: 4px;
  border: 0;
  border-radius: 999px;
  overflow: hidden;
}

.waveform {
  width: 58px;
  height: 34px;
  display: flex;
  align-items: end;
  gap: 3px;
}

.waveform span {
  width: 4px;
  height: var(--h);
  min-height: 6px;
  border-radius: 999px;
  background: var(--accent);
  opacity: 0.9;
  animation: equalize 900ms ease-in-out infinite alternate;
  animation-delay: calc(var(--i) * -38ms);
}

.waveform[data-active="false"] span {
  animation: none;
  opacity: 0.45;
}

.queue-section {
  border-bottom: 1px solid var(--line);
}

.queue-header {
  height: 42px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 28px;
  color: var(--muted);
  font-family: var(--font-display);
  font-size: 12px;
  border-bottom: 1px solid var(--line);
}

.queue-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.queue-row {
  width: 100%;
  height: 64px;
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) minmax(120px, 180px);
  gap: 14px;
  align-items: center;
  padding: 0 28px;
  border: 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  color: var(--text);
  background: transparent;
  text-align: left;
}

.queue-row.is-selected {
  background: var(--accent-soft);
  box-shadow: inset 3px 0 0 var(--accent);
}

.queue-row strong,
.queue-row em {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.queue-row strong {
  font-family: var(--font-display);
  font-size: 16px;
  font-style: normal;
}

.queue-row em {
  color: var(--muted);
  font-style: normal;
}

@keyframes equalize {
  from {
    transform: scaleY(0.62);
  }
  to {
    transform: scaleY(1);
  }
}

@media (max-width: 640px) {
  .player-strip {
    grid-template-columns: 1fr;
  }

  .transport {
    justify-content: center;
  }

  .queue-row {
    grid-template-columns: 28px minmax(0, 1fr);
  }

  .queue-row em {
    grid-column: 2;
  }
}
```

- [ ] **Step 7: Verify manually**

Run:

```powershell
pnpm --filter @claudio/web dev
```

Expected:

- Play/pause button toggles icon state.
- Queue selection changes current track.
- Dark/light buttons switch theme.
- Volume slider moves without resizing the strip.

- [ ] **Step 8: Commit**

Run:

```powershell
git add apps/web/src
git commit -m "feat: add claudio player and queue"
```

### Task 7: Connect Web App To Server DJ Session

**Files:**

- Create: `E:\claudio\claudio-app\apps\web\src\lib\api.ts`
- Create: `E:\claudio\claudio-app\apps\web\src\components\DjChat.tsx`
- Modify: `E:\claudio\claudio-app\apps\web\src\components\AppShell.tsx`
- Modify: `E:\claudio\claudio-app\apps\web\src\styles\app.css`

- [ ] **Step 1: Add API client**

Create `apps/web/src/lib/api.ts`:

```ts
export type ApiTrack = {
  id: string;
  title: string;
  artist: string;
  durationSec: number;
  source: "local" | "spotify" | "netease";
  audioUrl?: string;
  previewUrl?: string;
  tags: string[];
  mood: string[];
};

export type DjSession = {
  reply: string;
  selectedTrackId: string;
  queue: ApiTrack[];
  narration: Array<{ atSec: number; text: string }>;
};

export async function requestDjSession(message: string): Promise<DjSession> {
  const response = await fetch("/api/dj/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message, mode: "bgm" })
  });

  if (!response.ok) {
    throw new Error(`DJ session failed: ${response.status}`);
  }

  return response.json() as Promise<DjSession>;
}
```

- [ ] **Step 2: Add chat component**

Create `apps/web/src/components/DjChat.tsx`:

```tsx
import { Mic, SendHorizontal } from "lucide-react";
import { FormEvent, useState } from "react";

type ChatMessage = {
  id: string;
  author: "user" | "claudio";
  text: string;
};

type DjChatProps = {
  messages: ChatMessage[];
  onSubmit: (message: string) => Promise<void>;
};

export function DjChat({ messages, onSubmit }: DjChatProps) {
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const message = value.trim();
    if (!message || pending) return;
    setPending(true);
    setValue("");
    try {
      await onSubmit(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="chat-section" aria-label="Claudio DJ chat">
      <div className="connection-row">
        <span className="live-dot" />
        <strong>Claudio</strong>
        <em>LIVE</em>
      </div>
      <div className="messages">
        {messages.map((message) => (
          <article className={`message ${message.author}`} key={message.id}>
            <span>{message.author === "user" ? "MMGUO" : "CLAUDIO"}</span>
            <p>{message.text}</p>
          </article>
        ))}
      </div>
      <form className="chat-input" onSubmit={submit}>
        <input
          value={value}
          onChange={(event) => setValue(event.currentTarget.value)}
          placeholder="Say something to the DJ..."
          aria-label="Message to Claudio"
        />
        <button type="button" aria-label="Voice input"><Mic size={19} /></button>
        <button type="submit" aria-label="Send message" disabled={pending}><SendHorizontal size={20} /></button>
      </form>
    </section>
  );
}
```

- [ ] **Step 3: Wire chat to AppShell**

Update `AppShell.tsx`:

```tsx
import { useMemo, useState } from "react";
import { requestDjSession, type ApiTrack } from "../lib/api";
import { DjChat } from "./DjChat";
import { PlayerControls } from "./PlayerControls";
import { QueueList } from "./QueueList";

const seedTracks: ApiTrack[] = [
  { id: "local-if-bread", title: "If", artist: "Bread", durationSec: 207, source: "local", tags: ["soft-rock"], mood: ["night"] },
  { id: "local-dreams", title: "Dreams", artist: "Fleetwood Mac", durationSec: 257, source: "local", tags: ["classic"], mood: ["warm"] },
  { id: "local-fade-into-you", title: "Fade Into You", artist: "Mazzy Star", durationSec: 295, source: "local", tags: ["dream-pop"], mood: ["hazy"] },
  { id: "local-wicked-game", title: "Wicked Game", artist: "Chris Isaak", durationSec: 286, source: "local", tags: ["guitar"], mood: ["cinematic"] },
  { id: "local-night-we-met", title: "The Night We Met", artist: "Lord Huron", durationSec: 208, source: "local", tags: ["indie-folk"], mood: ["soft"] }
];

export function AppShell() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [tracks, setTracks] = useState<ApiTrack[]>(seedTracks);
  const [selectedId, setSelectedId] = useState(seedTracks[0].id);
  const [isPlaying, setIsPlaying] = useState(true);
  const [volume, setVolume] = useState(0.8);
  const [messages, setMessages] = useState([
    {
      id: "m1",
      author: "claudio" as const,
      text: "This is Claudio. Tell me the mood, the time, and what the music should help you do."
    }
  ]);
  const selected = useMemo(
    () => tracks.find((track) => track.id === selectedId) ?? tracks[0],
    [selectedId, tracks]
  );

  async function submitMessage(message: string) {
    setMessages((items) => [...items, { id: crypto.randomUUID(), author: "user", text: message }]);
    const session = await requestDjSession(message);
    setTracks(session.queue);
    setSelectedId(session.selectedTrackId || session.queue[0]?.id);
    setMessages((items) => [...items, { id: crypto.randomUUID(), author: "claudio", text: session.reply }]);
  }

  return (
    <section className="claudio-panel" data-theme={theme} aria-label="Claudio personal radio">
      <header className="topbar">
        <div className="brand">Claudio</div>
        <div className="topbar-actions">
          <button className="pill-button">LOGIN</button>
          <button className={theme === "dark" ? "pill-button is-active" : "pill-button"} onClick={() => setTheme("dark")}>DARK</button>
          <button className={theme === "light" ? "pill-button is-active" : "pill-button"} onClick={() => setTheme("light")}>LIGHT</button>
        </div>
      </header>
      <section className="clock-section">
        <div className="clock">21:11</div>
        <div className="date">Monday<br />20 APR 2026</div>
        <div className="on-air"><span /> ON AIR</div>
      </section>
      <PlayerControls
        title={selected?.title ?? "No track"}
        artist={selected?.artist ?? "Claudio"}
        isPlaying={isPlaying}
        progress={74}
        duration={selected?.durationSec ?? 1}
        volume={volume}
        onTogglePlay={() => setIsPlaying((value) => !value)}
        onVolume={setVolume}
      />
      <QueueList tracks={tracks} selectedId={selectedId} onSelect={setSelectedId} />
      <DjChat messages={messages} onSubmit={submitMessage} />
    </section>
  );
}
```

- [ ] **Step 4: Add chat CSS**

Append this CSS to `apps/web/src/styles/app.css`:

```css
.chat-section {
  min-height: 420px;
  display: grid;
  grid-template-rows: 56px minmax(220px, 1fr) 76px;
}

.connection-row {
  display: grid;
  grid-template-columns: 18px 1fr auto;
  align-items: center;
  gap: 10px;
  padding: 0 28px;
  border-bottom: 1px solid var(--line);
  font-family: var(--font-display);
}

.connection-row em {
  color: var(--accent);
  font-style: normal;
  font-size: 12px;
}

.live-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 14px var(--accent);
}

.messages {
  max-height: 360px;
  overflow: auto;
  padding: 28px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.message {
  display: grid;
  gap: 8px;
}

.message span {
  color: var(--muted);
  font-family: var(--font-display);
  font-size: 12px;
}

.message p {
  max-width: min(560px, 100%);
  margin: 0;
  padding: 16px 18px;
  border-radius: var(--radius-card);
  line-height: 1.7;
}

.message.claudio p {
  background: #050507;
  color: #f7f7f2;
}

.message.user {
  justify-items: end;
}

.message.user p {
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.04);
}

.chat-input {
  display: grid;
  grid-template-columns: 1fr 42px 42px;
  align-items: center;
  gap: 12px;
  padding: 16px 28px 18px;
  border-top: 1px solid var(--line);
}

.chat-input input {
  height: 48px;
  min-width: 0;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.28);
  color: var(--text);
  padding: 0 16px;
  font-family: var(--font-display);
}

.chat-input button:disabled {
  cursor: wait;
  opacity: 0.55;
}

@media (max-width: 520px) {
  .chat-section {
    grid-template-rows: 52px minmax(220px, 1fr) auto;
  }

  .messages,
  .connection-row,
  .chat-input {
    padding-left: 18px;
    padding-right: 18px;
  }

  .chat-input {
    grid-template-columns: 1fr 40px 40px;
  }
}
```

- [ ] **Step 5: Verify end-to-end**

Run:

```powershell
pnpm dev
```

Open `http://localhost:5173`, submit:

```text
今晚做内容，帮我挑一首 BGM，前奏入耳就能吊起晚上那种氛围感
```

Expected:

- User message appears.
- Claudio reply appears.
- Queue updates to five tracks.
- Selected track changes to the server-selected track.

- [ ] **Step 6: Commit**

Run:

```powershell
git add apps/web/src
git commit -m "feat: connect claudio chat to dj server"
```

### Task 8: Add Compact Story Card Mode

**Files:**

- Create: `E:\claudio\claudio-app\apps\web\src\components\StoryCard.tsx`
- Modify: `E:\claudio\claudio-app\apps\web\src\components\AppShell.tsx`
- Modify: `E:\claudio\claudio-app\apps\web\src\styles\app.css`

- [ ] **Step 1: Create story card component**

Create `apps/web/src/components/StoryCard.tsx`:

```tsx
import { Pause } from "lucide-react";
import { Waveform } from "./Waveform";

type StoryCardProps = {
  title: string;
  subtitle: string;
  narration: Array<{ atSec: number; text: string }>;
  currentSecond: number;
  durationSecond: number;
};

export function StoryCard(props: StoryCardProps) {
  return (
    <section className="story-card" aria-label="Compact Claudio story card">
      <div className="story-top">
        <div className="story-brand">Claudio</div>
        <div className="story-status"><span /> Speaking...</div>
        <Waveform active bars={64} />
      </div>
      <div className="story-paper">
        <h2>{props.title}</h2>
        <p>{props.subtitle}</p>
        <div className="story-progress">
          <button aria-label="Pause story"><Pause size={16} /></button>
          <progress max={props.durationSecond} value={props.currentSecond} />
          <span>{Math.floor(props.currentSecond / 60)}:{String(props.currentSecond % 60).padStart(2, "0")}</span>
        </div>
        <div className="story-transcript">
          {props.narration.map((line) => (
            <p key={`${line.atSec}-${line.text}`}>
              <span>Claudio · 0:{String(line.atSec).padStart(2, "0")}</span>
              {line.text}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Add mode toggle in AppShell**

Add state:

```tsx
const [mode, setMode] = useState<"station" | "story">("station");
```

Add two buttons in the header:

```tsx
<button className={mode === "station" ? "pill-button is-active" : "pill-button"} onClick={() => setMode("station")}>RADIO</button>
<button className={mode === "story" ? "pill-button is-active" : "pill-button"} onClick={() => setMode("story")}>CARD</button>
```

Render story mode:

```tsx
{mode === "story" ? (
  <StoryCard
    title="A Human Odyssey"
    subtitle={`${selected?.title ?? "If"} - ${selected?.artist ?? "Claudio"}`}
    currentSecond={36}
    durationSecond={341}
    narration={[
      { atSec: 3, text: "He once said that when he wrote it, he was imagining a mother who had just given birth." },
      { atSec: 17, text: "Some say this era of AI feels like a human odyssey." },
      { atSec: 32, text: "We are standing at the edge and listening for something unnamed." }
    ]}
  />
) : (
  <>
    <PlayerControls
      title={selected?.title ?? "No track"}
      artist={selected?.artist ?? "Claudio"}
      isPlaying={isPlaying}
      progress={74}
      duration={selected?.durationSec ?? 1}
      volume={volume}
      onTogglePlay={() => setIsPlaying((value) => !value)}
      onVolume={setVolume}
    />
    <QueueList tracks={tracks} selectedId={selectedId} onSelect={setSelectedId} />
    <DjChat messages={messages} onSubmit={submitMessage} />
  </>
)}
```

- [ ] **Step 3: Add story CSS**

Append this CSS to `apps/web/src/styles/app.css`:

```css
.story-card {
  width: min(430px, calc(100% - 32px));
  margin: 32px auto;
  border-radius: 24px;
  overflow: hidden;
  box-shadow: var(--shadow);
}

.story-top {
  min-height: 230px;
  padding: 24px 24px 0;
  display: grid;
  align-content: space-between;
  background:
    radial-gradient(circle, rgba(255,255,255,0.10) 1px, transparent 1px) 0 0 / 17px 17px,
    rgba(0, 0, 0, 0.92);
}

.story-brand {
  font-family: var(--font-display);
  font-size: 34px;
}

.story-status {
  margin-top: 6px;
  color: var(--accent);
  font-size: 14px;
}

.story-status span {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-right: 8px;
  border-radius: 50%;
  background: var(--accent);
}

.story-top .waveform {
  width: 100%;
  height: 82px;
  gap: 4px;
}

.story-top .waveform span {
  flex: 1;
  background: #f5f5f0;
}

.story-paper {
  margin-top: -28px;
  padding: 34px 24px 22px;
  position: relative;
  border-radius: 28px 28px 0 0;
  background: var(--paper);
  color: var(--text-dark);
}

.story-paper h2 {
  margin: 0;
  font-size: 40px;
  line-height: 0.96;
  letter-spacing: 0;
}

.story-paper > p {
  margin: 12px 0 22px;
  color: #6e7178;
}

.story-progress {
  display: grid;
  grid-template-columns: 32px 1fr 44px;
  gap: 10px;
  align-items: center;
  margin-bottom: 22px;
  font-family: var(--font-display);
  font-size: 12px;
}

.story-progress button {
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 50%;
  background: #111318;
  color: white;
  display: grid;
  place-items: center;
}

.story-progress progress {
  width: 100%;
  height: 4px;
  border: 0;
  border-radius: 999px;
}

.story-transcript {
  max-height: 320px;
  overflow: hidden;
  padding: 18px;
  border-radius: 18px;
  background: #eeeeea;
}

.story-transcript p {
  margin: 0 0 18px;
  color: rgba(17, 19, 24, 0.28);
  line-height: 1.65;
}

.story-transcript p:first-child {
  color: #111318;
}

.story-transcript span {
  display: block;
  margin-bottom: 6px;
  color: #737780;
  font-size: 12px;
}
```

- [ ] **Step 4: Verify**

Run:

```powershell
pnpm --filter @claudio/web dev
```

Expected:

- `CARD` displays the compact card inspired by the first and final parts of the video.
- `RADIO` returns to the full PWA player.
- Text remains readable at `390px` mobile width.

- [ ] **Step 5: Commit**

Run:

```powershell
git add apps/web/src
git commit -m "feat: add compact claudio story card"
```

### Task 9: Add Provider Adapter Slots

**Files:**

- Create: `E:\claudio\claudio-app\apps\server\src\providers\openWeatherProvider.ts`
- Create: `E:\claudio\claudio-app\apps\server\src\providers\spotifyProvider.ts`
- Create: `E:\claudio\claudio-app\apps\server\src\providers\neteaseProvider.ts`
- Create: `E:\claudio\claudio-app\apps\server\src\providers\ttsProvider.ts`
- Create: `E:\claudio\claudio-app\apps\server\src\providers\upnpProvider.ts`
- Modify: `E:\claudio\claudio-app\.env.example`
- Modify: `E:\claudio\claudio-app\docs\product-breakdown.md`

- [ ] **Step 1: Define adapter rules**

Create `docs/product-breakdown.md` with this policy:

```markdown
# Claudio Provider Policy

The MVP runs on mock providers and authorized local demo audio.

Provider adapters must follow these rules:

- Return normalized `Track` records.
- Never expose API secrets to the web app.
- Cache search results on the server for at least 10 minutes.
- Prefer official preview URLs, local files, or user-authorized playback.
- Fail closed: if a provider request fails, return an empty list and a clear server log line.
- Keep one provider per file so NetEase, Spotify, weather, TTS, and UPnP can be replaced independently.
```

- [ ] **Step 2: Add safe fallback provider adapters**

Create `apps/server/src/providers/spotifyProvider.ts`:

```ts
import type { MusicProvider } from "../services/providerTypes";

export function createSpotifyProvider(): MusicProvider {
  return {
    async search() {
      return [];
    }
  };
}
```

Create `apps/server/src/providers/neteaseProvider.ts`:

```ts
import type { MusicProvider } from "../services/providerTypes";

export function createNeteaseProvider(): MusicProvider {
  return {
    async search() {
      return [];
    }
  };
}
```

Create `apps/server/src/providers/openWeatherProvider.ts`:

```ts
export type WeatherPatch = {
  condition: string;
  temperatureC: number;
  sunset: string;
};

export function createOpenWeatherProvider() {
  return {
    async getWeather(): Promise<WeatherPatch | undefined> {
      return undefined;
    }
  };
}
```

Create `apps/server/src/providers/ttsProvider.ts`:

```ts
export type TtsClip = {
  audioUrl: string;
};

export function createTtsProvider() {
  return {
    async synthesize(_text: string): Promise<TtsClip | undefined> {
      return undefined;
    }
  };
}
```

Create `apps/server/src/providers/upnpProvider.ts`:

```ts
export function createUpnpProvider() {
  return {
    async listTargets(): Promise<string[]> {
      return ["browser"];
    },
    async play(target: string, _url: string): Promise<boolean> {
      return target === "browser";
    }
  };
}
```

- [ ] **Step 3: Extend `.env.example`**

Add:

```bash
SPOTIFY_CLIENT_ID=
SPOTIFY_CLIENT_SECRET=
NETEASE_COOKIE=
OPENWEATHER_API_KEY=
TTS_API_KEY=
UPNP_ENABLED=false
```

- [ ] **Step 4: Verify no provider blocks MVP**

Run:

```powershell
pnpm test
pnpm build
```

Expected: all tests and builds pass with `LLM_PROVIDER=mock` and `MUSIC_PROVIDER=mock`.

- [ ] **Step 5: Commit**

Run:

```powershell
git add apps/server/src/providers .env.example docs/product-breakdown.md
git commit -m "feat: add provider adapter slots"
```

### Task 10: Add PWA Support And Offline Shell

**Files:**

- Create: `E:\claudio\claudio-app\apps\web\public\manifest.webmanifest`
- Create: `E:\claudio\claudio-app\apps\web\public\icons\icon-192.png`
- Create: `E:\claudio\claudio-app\apps\web\public\icons\icon-512.png`
- Modify: `E:\claudio\claudio-app\apps\web\index.html`
- Modify: `E:\claudio\claudio-app\apps\web\vite.config.ts`

- [ ] **Step 1: Install PWA plugin**

Run:

```powershell
pnpm --filter @claudio/web add -D vite-plugin-pwa
```

- [ ] **Step 2: Add manifest**

Create `apps/web/public/manifest.webmanifest`:

```json
{
  "name": "Claudio",
  "short_name": "Claudio",
  "description": "A local personal AI radio and DJ.",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#05060a",
  "theme_color": "#05060a",
  "icons": [
    {
      "src": "/icons/icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icons/icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

- [ ] **Step 3: Generate icons**

Generate a simple first-pass icon: black square, green dot, white pixel text `C`.

Run from `E:\claudio\claudio-app`:

```powershell
New-Item -ItemType Directory -Force -Path apps\web\public\icons | Out-Null
Add-Type -AssemblyName System.Drawing
foreach ($size in @(192, 512)) {
  $bitmap = New-Object System.Drawing.Bitmap($size, $size)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
  $graphics.Clear([System.Drawing.Color]::FromArgb(5, 6, 10))
  $green = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(70, 240, 168))
  $white = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(244, 244, 239))
  $font = New-Object System.Drawing.Font("Consolas", [float]($size * 0.56), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $text = "C"
  $textSize = $graphics.MeasureString($text, $font)
  $graphics.DrawString($text, $font, $white, [float](($size - $textSize.Width) / 2), [float](($size - $textSize.Height) / 2))
  $graphics.FillEllipse($green, [float]($size * 0.67), [float]($size * 0.68), [float]($size * 0.10), [float]($size * 0.10))
  $bitmap.Save((Resolve-Path "apps\web\public\icons").Path + "\icon-$size.png", [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose()
  $bitmap.Dispose()
}
```

Verify the files exist:

```powershell
Get-ChildItem apps\web\public\icons
```

Expected: `icon-192.png` and `icon-512.png` exist and are PNG files.

- [ ] **Step 4: Configure plugin**

Update `apps/web/vite.config.ts`:

```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/icon-192.png", "icons/icon-512.png"],
      manifest: false
    })
  ],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:8765",
      "/ws": {
        target: "ws://localhost:8765",
        ws: true
      }
    }
  }
});
```

- [ ] **Step 5: Verify production build**

Run:

```powershell
pnpm --filter @claudio/web build
```

Expected: Vite build succeeds and emits PWA assets.

- [ ] **Step 6: Commit**

Run:

```powershell
git add apps/web
git commit -m "feat: add claudio pwa shell"
```

### Task 11: Add Automated QA

**Files:**

- Create: `E:\claudio\claudio-app\apps\web\e2e\claudio.spec.ts`
- Create: `E:\claudio\claudio-app\apps\web\playwright.config.ts`
- Create: `E:\claudio\claudio-app\docs\qa-checklist.md`

- [ ] **Step 1: Add Playwright config**

Create `apps/web/playwright.config.ts`:

```ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  webServer: {
    command: "pnpm dev",
    url: "http://127.0.0.1:5173",
    reuseExistingServer: true
  },
  use: {
    baseURL: "http://127.0.0.1:5173",
    screenshot: "only-on-failure",
    trace: "retain-on-failure"
  },
  projects: [
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } }
  ]
});
```

- [ ] **Step 2: Add browser test**

Create `apps/web/e2e/claudio.spec.ts`:

```ts
import { expect, test } from "@playwright/test";

test("Claudio can switch theme, select a track, and submit a DJ prompt", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Claudio personal radio" })).toBeVisible();
  await page.getByRole("button", { name: "LIGHT" }).click();
  await expect(page.locator("[data-theme='light']")).toBeVisible();
  await page.getByRole("button", { name: /Fade Into You/ }).click();
  await expect(page.getByText("Mazzy Star")).toBeVisible();
  await page.getByLabel("Message to Claudio").fill("今晚做内容，帮我挑一首 BGM");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/今晚|Claudio/i)).toBeVisible();
});
```

- [ ] **Step 3: Add manual visual QA checklist**

Create `docs/qa-checklist.md`:

```markdown
# Claudio QA Checklist

## Desktop
- Main panel is centered and no wider than 760px.
- Pixel clock, logo, and labels use monospace display styling.
- Dotted background is visible but does not reduce text readability.
- Player controls have stable button sizes and no layout shift.
- Queue selected state is green and readable.
- Chat input stays visible at the bottom of the panel.

## Mobile
- No horizontal overflow at 390px width.
- Header buttons wrap or shrink without overlapping the brand.
- Queue rows keep title and artist readable.
- Story card fits without clipping the play button or waveform.

## Functional
- Server health endpoint returns ok.
- DJ session returns five tracks.
- Theme switch works.
- Play/pause changes UI state.
- Queue selection changes now-playing text.
- Chat submission updates reply and queue.

## Media
- Authorized audio sources load.
- Progress bar follows audio time.
- Volume slider changes browser audio volume.
- Reduced-motion setting pauses decorative animation.
```

- [ ] **Step 4: Run verification**

Run:

```powershell
pnpm test
pnpm build
pnpm --filter @claudio/web e2e
```

Expected:

- Unit tests pass.
- Builds pass.
- E2E passes on desktop and mobile projects.

- [ ] **Step 5: Commit**

Run:

```powershell
git add apps/web/e2e apps/web/playwright.config.ts docs/qa-checklist.md
git commit -m "test: add claudio qa coverage"
```

## 7. External Integration Order

Implement external services after the MVP passes local QA.

1. Weather
   - Add `openWeatherProvider.ts`.
   - Cache by city for 30 minutes.
   - Merge into `DjContext.weather`.
   - Acceptance: changing weather changes DJ reply wording.

2. Music metadata
   - Add Spotify first if the account and official API access are available.
   - Add NetEase only if the user owns the account and accepts the reliability risk of unofficial endpoints.
   - Acceptance: search returns normalized `Track[]` and UI does not know provider-specific fields.

3. LLM
   - Replace `mockLlmProvider` with a provider that returns strict JSON matching `DjResponse`.
   - Validate output with Zod before sending to the web app.
   - Acceptance: malformed LLM output returns a clear fallback reply and does not crash the server.

4. TTS
   - Generate narration clips from `DjResponse.narration`.
   - Store generated clips under a local cache folder.
   - Acceptance: story card can play narration before the track.

5. Speaker output
   - Add UPnP target discovery.
   - Keep browser playback as fallback.
   - Acceptance: user can choose `browser` or a discovered speaker target.

## 8. Milestone Schedule

Day 1:

- Finish Tasks 1 to 3.
- Outcome: local server can create a DJ session from seed data.

Day 2:

- Finish Tasks 4 and 5.
- Outcome: running server and visible Claudio shell.

Day 3:

- Finish Tasks 6 and 7.
- Outcome: full PWA player, queue, chat, and server DJ response.

Day 4:

- Finish Task 8.
- Outcome: story-card mode matches the video's compact card effect.

Day 5:

- Finish Tasks 9 and 10.
- Outcome: provider slots and installable PWA shell.

Day 6:

- Finish Task 11.
- Outcome: automated and manual QA passes.

Day 7:

- Add one real provider chosen by the user.
- Record a 30-second demo matching the video: chat prompt, queue update, story card, theme switch.

## 9. Acceptance Criteria

Product:

- Claudio opens locally with `pnpm dev`.
- UI includes the recognizable player structure: logo, clock, on-air status, player controls, queue, chat input, and DJ messages.
- `CARD` mode reproduces the compact story card: black top, equalizer, white song card, transcript, waveform footer.
- A user prompt creates a DJ reply and five-track queue.
- The app works without external provider keys.

Engineering:

- Server and web code are TypeScript strict.
- Provider adapters are isolated by interface.
- Unit tests cover DJ session creation and player state.
- E2E covers theme switch, queue selection, and prompt submission.
- Build passes for server and web.

Visual QA:

- No overlapping text at desktop or 390px mobile width.
- Controls have fixed dimensions and do not shift on hover, active, or loading states.
- Dark and light themes both preserve contrast.
- Dotted background and glow are subtle enough to keep text legible.
- Animation pauses or reduces under `prefers-reduced-motion`.

## 10. Self-Review

Spec coverage:

- Video UI shell: covered by Tasks 5, 6, and 8.
- Local server center: covered by Tasks 2, 3, and 4.
- DJ chat and playlist recommendation: covered by Tasks 3 and 7.
- Provider architecture: covered by Task 9 and section 7.
- PWA requirement shown in the video: covered by Task 10.
- Test and execution path: covered by Task 11.

Placeholder scan:

- The plan avoids deferred implementation wording and gives concrete file paths, commands, contracts, and expected outputs.
- External provider secrets are not required for the MVP.

Type consistency:

- `Track`, `DjRequest`, `DjContext`, and `DjResponse` names are consistent across server services and web API client.
- `selectedTrackId`, `queue`, and `narration` are used consistently in test, service, API, and UI tasks.

## 11. Execution Options

Plan complete and saved to `docs/superpowers/plans/2026-05-31-claudio-pwa-music-agent.md`.

Two execution options:

1. Subagent-Driven (recommended) - dispatch a fresh worker per task, review between tasks, faster iteration.
2. Inline Execution - execute tasks in this session with checkpoints after each major milestone.
