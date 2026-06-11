import type { ApiTrack } from "./api";

export function trackSourceLabel(track?: ApiTrack) {
  if (!track) return "NO SIGNAL";
  if (track.source === "lxmusic") return String(track.sourceProvider ?? "LX").toUpperCase();
  if (track.source === "netease") return "NETEASE";
  return "DEMO";
}

export function sourceLinkLabel(track: ApiTrack) {
  return track.providerUrl ? "打开音源" : "";
}
