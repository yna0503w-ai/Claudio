import type { ApiTrack } from "../lib/api";

type QueueListProps = {
  tracks: ApiTrack[];
  selectedId?: string;
  onSelect: (trackId: string) => void;
};

export function QueueList({ tracks, selectedId, onSelect }: QueueListProps) {
  return (
    <section className="queue-section" aria-label="キュー">
      <div className="queue-header">
        <span>次に流す曲</span>
        <span>{tracks.length} 曲</span>
      </div>
      <ol className="queue-list">
        {tracks.map((track, index) => (
          <li key={track.id}>
            <button
              className={track.id === selectedId ? "queue-row is-selected" : "queue-row"}
              onClick={() => onSelect(track.id)}
              aria-label={`${track.title} - ${track.artist}`}
            >
              <span>{track.id === selectedId ? "ON" : String(index + 1).padStart(2, "0")}</span>
              <strong>{track.title}</strong>
              <em>{track.artist}</em>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

