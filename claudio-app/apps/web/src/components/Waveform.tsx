import type { CSSProperties } from "react";

type WaveformProps = {
  active: boolean;
  bars?: number;
  compact?: boolean;
};

export function Waveform({ active, bars = 36, compact = false }: WaveformProps) {
  return (
    <div className={compact ? "waveform compact" : "waveform"} aria-hidden="true" data-active={active}>
      {Array.from({ length: bars }, (_, index) => (
        <span
          key={index}
          style={
            {
              "--i": index,
              "--h": `${18 + ((index * 19) % 68)}%`
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

