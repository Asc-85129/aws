import { useCallback, useEffect, useRef, useState } from "react";
import { chat, offline, type Action, type Recipe, type Turn } from "../api/client";
import { LiveKitchen } from "../components/LiveKitchen";
import { useOriginal } from "../components/Original";
import { Timers, type Timer } from "../components/Timers";
import { canListen, listen, speak } from "../components/voice";

export function CookMode({ id, recipe, leave }: { id: string; recipe: Recipe; leave: () => void }) {
  const [at, setAt] = useState(0);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [timers, setTimers] = useState<Timer[]>([]);
  const [text, setText] = useState("");
  const [thinking, setThinking] = useState(false);
  const [hearing, setHearing] = useState(false);
  const stopEar = useRef<() => void>(undefined);
  const { player, play } = useOriginal(recipe.video);
  const step = recipe.steps[at];
  const last = recipe.steps.length - 1;

  useEffect(() => { speak(step.text); }, [step]);
  useEffect(() => () => { speechSynthesis?.cancel(); stopEar.current?.(); }, []);
  useEffect(() => {
    // Keep the phone awake while cooking, where the browser allows it.
    const lock = navigator.wakeLock?.request("screen").catch(() => undefined);
    return () => { void lock?.then((l) => l?.release()); };
  }, []);

  const addTimer = useCallback((minutes: number, label: string) =>
    setTimers((all) => [...all, { id: Date.now(), label, ends: Date.now() + minutes * 60000 }]), []);
  const removeTimer = useCallback((timer: number) =>
    setTimers((all) => all.filter((t) => t.id !== timer)), []);

  function act(action: Action) {
    if (action.type === "goto") setAt(action.step - 1);
    else if (action.type === "timer") addTimer(action.minutes, action.label);
    else play(action.start, action.end);
  }

  async function ask(message: string) {
    if (!message.trim() || thinking) return;
    setText("");
    const history = turns;
    setTurns([...history, { who: "you", text: message }]);
    setThinking(true);
    try {
      const answer = offline
        ? { reply: "Connect AWS to talk with me.", actions: [] as Action[] }
        : await chat(id, message, at + 1, history);
      setTurns((all) => [...all, { who: "andaaz", text: answer.reply }]);
      answer.actions.forEach(act);
      speak(answer.reply);
    } catch (problem) {
      setTurns((all) => [...all, { who: "andaaz", text: (problem as Error).message }]);
    }
    setThinking(false);
  }

  function mic() {
    speechSynthesis?.cancel();
    setHearing(true);
    stopEar.current = listen((heard) => void ask(heard), () => setHearing(false));
  }

  return (
    <div className="cook">
      <header>
        <button className="soft" onClick={leave}>✕ Exit</button>
        <span>Step {at + 1} of {last + 1}</span>
        <progress value={at + 1} max={last + 1} />
      </header>
      <Timers timers={timers} remove={removeTimer} />
      <div className="cook-grid">
        <section className="their">
          <h3>Their kitchen</h3>
          {step.clip ? <video key={step.clip} src={step.clip} autoPlay loop muted playsInline />
            : <div className="placeholder">🥕</div>}
          <h2>{step.title ?? `Step ${at + 1}`}</h2>
          <p className="instruction">{step.text}</p>
          {step.look_for && <p className="look">👁 Ready when: {step.look_for}</p>}
          <button onClick={() => speak(step.text)}>🔊 Read aloud</button>
          {recipe.video && <button className="soft" onClick={() => play(step.start, step.end)}>🎙 Hear the cook</button>}
          {step.minutes && <button className="soft" onClick={() => addTimer(step.minutes!, step.title ?? "Step")}>⏲ {step.minutes} min</button>}
          {player}
        </section>
        <section>
          <h3>Your kitchen</h3>
          <LiveKitchen id={id} step={at + 1} ghost={step.frame} />
        </section>
      </div>
      <section className="talk">
        {turns.slice(-4).map((t, i) => <p key={i} className={"bubble " + t.who}>{t.text}</p>)}
        {thinking && <p className="bubble andaaz">Thinking…</p>}
        <form onSubmit={(e) => { e.preventDefault(); void ask(text); }}>
          {canListen && <button type="button" className={hearing ? "on" : ""} onClick={mic}>{hearing ? "Listening…" : "🎤 Talk"}</button>}
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask: how much ghee? what is mawa?" aria-label="Ask Andaaz" />
          <button type="submit" disabled={thinking}>Ask</button>
        </form>
      </section>
      <nav>
        <button className="soft" disabled={at === 0} onClick={() => setAt(at - 1)}>← Back</button>
        <button className="big" onClick={() => (at === last ? leave() : setAt(at + 1))}>
          {at === last ? "Finished 🎉" : "Next step →"}
        </button>
      </nav>
    </div>
  );
}
