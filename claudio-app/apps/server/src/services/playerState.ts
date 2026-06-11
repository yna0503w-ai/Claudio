import type { PlayerState, Track } from "../schemas";

export function createPlayerStateStore() {
  let state: PlayerState = {
    status: "idle",
    queue: [],
    currentTimeSec: 0,
    volume: 0.82,
    theme: "dark"
  };

  return {
    getState: () => state,
    setQueue(queue: Track[]) {
      state = {
        ...state,
        queue,
        currentTrack: queue[0],
        currentTimeSec: 0,
        status: queue.length > 0 ? "paused" : "idle"
      };
    },
    play(trackId?: string) {
      const currentTrack = trackId
        ? state.queue.find((track) => track.id === trackId)
        : state.currentTrack;
      state = {
        ...state,
        currentTrack: currentTrack ?? state.currentTrack,
        status: currentTrack || state.currentTrack ? "playing" : "idle"
      };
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

