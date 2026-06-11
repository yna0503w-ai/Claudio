import { describe, expect, it } from "vitest";
import { createPlayerStateStore } from "../services/playerState";

describe("player state", () => {
  it("updates queue, selected track, playback status, and volume", () => {
    const store = createPlayerStateStore();
    store.setVolume(0.42);
    store.setQueue([
      {
        id: "a",
        title: "Silent Window",
        artist: "Claudio Demo",
        durationSec: 207,
        source: "local",
        tags: ["ambient"],
        mood: ["night"]
      }
    ]);
    store.play("a");

    expect(store.getState().volume).toBe(0.42);
    expect(store.getState().status).toBe("playing");
    expect(store.getState().currentTrack?.id).toBe("a");
  });
});

