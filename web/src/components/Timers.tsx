import { useEffect, useState } from "react";
import { speak } from "./voice";

export type Timer = { id: number; label: string; ends: number };

export function Timers({ timers, remove }: { timers: Timer[]; remove: (id: number) => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(tick);
  }, []);
  useEffect(() => {
    timers.filter((t) => t.ends <= now).forEach((t) => {
      speak(`${t.label} is done. Come and check.`);
      remove(t.id);
    });
  }, [now, timers, remove]);
  return (
    <div className="timers">
      {timers.map((t) => {
        const left = Math.max(0, Math.ceil((t.ends - now) / 1000));
        return (
          <button key={t.id} className="timer" onClick={() => remove(t.id)} title="Tap to cancel">
            ⏲ {t.label} {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </button>
        );
      })}
    </div>
  );
}
