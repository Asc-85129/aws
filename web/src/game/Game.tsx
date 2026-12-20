import { Canvas } from "@react-three/fiber";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { speak } from "../components/voice";
import { PINCHES, POURS, play, result, start, type Game as State, type Phase } from "./logic";
import { Scene } from "./Scene";
import { ding, setMuted, sizzle, unlock } from "./sound";
import "./game.css";

const LINES: Record<Phase, [string, string]> = {
  order: ["A customer at the window!", "Bhaiya, thandi bahut hai… ek garam gajar ka halwa milega?"],
  grate: ["Grate the carrots", "Move your pointer back and forth, fast, to grate डेढ़ किलो गाजर."],
  ghee: ["Pour the ghee by andaaz", "Hold the button and let go at the green mark."],
  carrot: ["Into the kadhai", "Click the bowl of grated carrot."],
  roast: ["Roast and stir", "Circle your pointer around the pan. Stop too long and it catches."],
  sugar: ["Sugar, by andaaz", "Hold and let go at the green mark."],
  mawa: ["Add the mawa", "Click the bowl of mawa. It is milk solids, not potato!"],
  simmer: ["Cook till the juice dries", "Keep circling. Watch the colour turn deep red."],
  cardamom: ["Teen chutki elaichi", "Click the green bowl three times."],
  serve: ["Serve it hot", "Your halwa is ready. Take it to the window."],
  score: ["Order complete", "Mazaa aa gaya!"],
};
const STEPS: Phase[] = ["grate", "ghee", "carrot", "roast", "sugar", "mawa", "simmer", "cardamom", "serve"];
const HEATS = [["🔥 Low", 1], ["🔥🔥 Medium", 2], ["🔥🔥🔥 High", 3]] as const;

export default function Game() {
  const [game, send] = useReducer(play, undefined, start);
  const [quiet, setQuiet] = useState(false);
  const pointer = useRef<{ x: number; y: number; angle: number }>(undefined);
  const holding = useRef<number>(undefined);
  const { phase } = game;
  const [title, line] = LINES[phase];
  const cooking = phase === "roast" || phase === "simmer";

  useEffect(() => { if (!quiet && phase !== "order") speak(line); if (phase !== "order") ding(); }, [phase, line, quiet]);
  useEffect(() => {
    const timer = window.setInterval(() => send({ type: "tick", dt: 0.1 }), 100);
    return () => { window.clearInterval(timer); window.clearInterval(holding.current); sizzle(0); speechSynthesis?.cancel(); };
  }, []);
  useEffect(() => sizzle(cooking ? game.heat / 3 : phase === "ghee" && game.poured ? 0.3 : 0), [cooking, game.heat, phase, game.poured]);

  const stopPour = useCallback(() => {
    if (holding.current === undefined) return;
    window.clearInterval(holding.current);
    holding.current = undefined;
    send({ type: "release" });
  }, []);
  function startPour() {
    if (holding.current !== undefined) return;
    holding.current = window.setInterval(() => send({ type: "pour", amount: 0.012 }), 40);
  }

  function move(e: React.PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left, y = e.clientY - box.top;
    const angle = Math.atan2(y - box.height * 0.55, x - box.width / 2);
    const last = pointer.current;
    pointer.current = { x, y, angle };
    if (!last) return;
    if (phase === "grate") send({ type: "grate", amount: Math.min(60, Math.hypot(x - last.x, y - last.y)) / 4500 });
    else if (cooking) {
      let turn = angle - last.angle;
      if (turn > Math.PI) turn -= Math.PI * 2;
      if (turn < -Math.PI) turn += Math.PI * 2;
      if (Math.abs(turn) > 0.02) send({ type: "stir", amount: Math.abs(turn) * 0.6 });
    }
  }
  const pinch = useCallback(() => { ding([1568]); send({ type: "pinch" }); }, []);
  const add = useCallback((item: "carrot" | "mawa") => send({ type: "add", item }), []);
  const score = phase === "score" ? result(game) : undefined;
  const pour = phase === "ghee" || phase === "sugar" ? POURS[phase] : undefined;

  return (
    <div className="arena" onPointerMove={move} onPointerDown={unlock}
      onKeyDown={(e) => { if (cooking && e.key.startsWith("Arrow")) send({ type: "stir", amount: 0.35 }); }}>
      <Canvas camera={{ fov: 45, position: [0, 2.6, 7.2] }} dpr={[1, 2]}>
        <Scene game={game} onAdd={add} onPinch={pinch} />
      </Canvas>

      <header className="hud">
        <a className="pill" href="#">✕ Leave</a>
        <ol className="track">{STEPS.map((s, i) => <li key={s} className={STEPS.indexOf(phase) > i || phase === "score" ? "done" : phase === s ? "now" : ""} />)}</ol>
        <button className="pill" onClick={() => { setMuted(!quiet); speechSynthesis?.cancel(); setQuiet(!quiet); }}>{quiet ? "🔇" : "🔊"}</button>
      </header>

      <section className="ticket" key={phase}>
        <h2>{title}</h2>
        <p>{line}</p>
        {game.note && <p className="cheer">{game.note}</p>}
        {phase === "order" && <button onClick={() => { unlock(); ding(); send({ type: "next" }); }}>Haan ji! Start cooking</button>}
        {phase === "serve" && <button onClick={() => send({ type: "next" })}>🛎 Serve</button>}
        {phase === "carrot" && <button onClick={() => add("carrot")}>Add the carrot</button>}
        {phase === "mawa" && <button onClick={() => add("mawa")}>Add the mawa</button>}
        {phase === "cardamom" && <button onClick={pinch}>🤏 Chutki {game.pinches}/{PINCHES}</button>}
      </section>

      <footer className="controls">
        {phase === "grate" && <Meter label="Grated" value={game.grated} />}
        {pour && (<>
          <Meter label={pour.label} value={game.poured} target={pour.target} />
          <button className="big" onPointerDown={startPour} onPointerUp={stopPour} onPointerLeave={stopPour}
            onKeyDown={(e) => { if (e.key === " ") { e.preventDefault(); startPour(); } }}
            onKeyUp={(e) => { if (e.key === " ") stopPour(); }}>🫗 Hold to pour</button>
        </>)}
        {cooking && (<>
          <Meter label="Cooked" value={game.cooked} />
          <Meter label={game.idle > 2.5 ? "STIR! It is catching" : "Burn"} value={game.burn} danger />
          <div>{HEATS.map(([name, level]) => <button key={level} className={game.heat === level ? "on" : ""} onClick={() => send({ type: "heat", level })}>{name}</button>)}
            <button onClick={() => send({ type: "stir", amount: 0.8 })}>🥄 Stir</button></div>
        </>)}
      </footer>

      {score && (
        <div className="finish">
          <div className="stars">{"★".repeat(score.stars)}<span>{"★".repeat(3 - score.stars)}</span></div>
          <h2>{score.stars === 3 ? "Bilkul unke jaisa!" : score.stars === 2 ? "Bahut badhiya!" : "Agli baar aur accha!"}</h2>
          <p>🪙 {score.coins} coins · {burnLine(game)}</p>
          <button onClick={() => send({ type: "restart" })}>Next customer</button>
          <a className="button" href="#">Cook with a real video</a>
        </div>
      )}
    </div>
  );
}

const burnLine = (game: State) => (game.burn > 0.35 ? "a little smoky this time" : "not burnt at all");

function Meter({ label, value, target, danger }: { label: string; value: number; target?: number; danger?: boolean }) {
  return (
    <div className="meter" role="meter" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <span>{label}</span>
      <div><i style={{ width: `${value * 100}%` }} className={danger ? "danger" : ""} />
        {target && <b style={{ left: `${target * 100}%` }} />}</div>
    </div>
  );
}
