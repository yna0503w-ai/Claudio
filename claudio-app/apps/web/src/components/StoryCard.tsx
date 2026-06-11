import { Pause } from "lucide-react";
import { formatDuration } from "../lib/time";
import { Waveform } from "./Waveform";

type StoryCardProps = {
  title: string;
  subtitle: string;
  narration: Array<{ atSec: number; text: string }>;
  currentSecond: number;
  durationSecond: number;
  speaking: boolean;
};

export function StoryCard(props: StoryCardProps) {
  return (
    <section className="story-card" aria-label="Claudio ストーリーカード">
      <div className="story-top">
        <div>
          <div className="story-brand">Claudio</div>
          <div className="story-status">
            <span /> {props.speaking ? "話しています" : "待機中"}
          </div>
        </div>
        <Waveform active={props.speaking} bars={64} />
      </div>

      <div className="story-paper">
        <h2>{props.title}</h2>
        <p>{props.subtitle}</p>
        <div className="story-progress">
          <button aria-label="カードを一時停止">
            <Pause size={16} />
          </button>
          <progress max={props.durationSecond} value={props.currentSecond} />
          <span>{formatDuration(props.currentSecond)}</span>
        </div>
        <div className="story-transcript">
          {props.narration.map((line) => (
            <p key={`${line.atSec}-${line.text}`}>
              <span>Claudio ・ {formatDuration(line.atSec)}</span>
              {line.text}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}

