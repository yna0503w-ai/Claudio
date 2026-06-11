import { ExternalLink, Pause, Play, Volume2 } from "lucide-react";
import { formatDuration } from "../lib/time";
import { Waveform } from "./Waveform";

type PlayerControlsProps = {
  title: string;
  artist: string;
  isPlaying: boolean;
  progress: number;
  duration: number;
  volume: number;
  providerUrl?: string;
  canPlay: boolean;
  playError?: string;
  onTogglePlay: () => void;
  onVolume: (value: number) => void;
};

export function PlayerControls(props: PlayerControlsProps) {
  return (
    <section className="player-strip" aria-label="プレイヤー操作">
      <div className="now-playing">
        <Waveform active={props.isPlaying} bars={5} compact />
        <div>
          <strong>{props.title}</strong>
          <span>{props.artist}</span>
        </div>
      </div>

      <div className="transport">
        <button
          aria-label={props.isPlaying ? "一時停止" : "再生"}
          disabled={!props.canPlay}
          onClick={props.onTogglePlay}
        >
          {props.isPlaying ? <Pause size={19} /> : <Play size={19} />}
        </button>
        {props.providerUrl ? (
          <a className="icon-link" href={props.providerUrl} target="_blank" rel="noreferrer" aria-label="Open source track">
            <ExternalLink size={18} />
          </a>
        ) : null}
      </div>

      <label className="volume">
        <Volume2 size={16} />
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
        <span>{formatDuration(props.progress)}</span>
        <progress max={props.duration || 1} value={Math.min(props.progress, props.duration || 1)} />
        <span>{formatDuration(props.duration)}</span>
      </div>

      {props.playError ? <p className="player-error">{props.playError}</p> : null}
    </section>
  );
}
