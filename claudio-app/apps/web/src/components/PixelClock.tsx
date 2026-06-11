import { useEffect, useState } from "react";
import { getJapaneseClock } from "../lib/time";

export function PixelClock() {
  const [clock, setClock] = useState(() => getJapaneseClock());

  useEffect(() => {
    const timer = window.setInterval(() => setClock(getJapaneseClock()), 10_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section className="clock-section" aria-label="現在時刻">
      <div>
        <div className="clock">{clock.time}</div>
        <div className="date">{clock.date}</div>
      </div>
      <div className="on-air">
        <span /> 放送中
      </div>
    </section>
  );
}

