import { useEffect, useRef, useState } from "react";
import { chat, explain, offline, type Explanation, type Language, type Section, type Turn } from "../api/client";
import { hush, say } from "./chefVoice";
import { canListen, listen } from "./voice";

// He reads the whole lesson: what happens, what to keep ready, each action and the common mistake.
const readOut = (e: Explanation) => [e.summary, e.ready.length ? e.ready.join(", ") + "." : "", ...e.how, e.mistake].filter(Boolean).join(" ");

type Props = {
  id: string; section?: Section; index: number; step: number; language: Language;
  replay: () => void; next: () => void; close: () => void;
};

/** The chef's side panel: a detailed lesson for the section, then your questions. */
export function ChefPanel({ id, section, index, step, language, replay, next, close }: Props) {
  const [lesson, setLesson] = useState<Explanation>();
  const [problem, setProblem] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [hearing, setHearing] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const stopEar = useRef<() => void>(undefined);

  useEffect(() => {
    let live = true;
    setLesson(undefined);
    setProblem("");
    if (!section || offline) return;
    explain(id, index, language)
      .then((answer) => { if (!live) return; setLesson(answer); void say(readOut(answer)); })
      .catch((error: Error) => live && setProblem(error.message));
    return () => { live = false; hush(); };
  }, [id, index, language, section]);
  useEffect(() => () => { hush(); stopEar.current?.(); }, []);
  useEffect(() => { if (turns.length) end.current?.scrollIntoView({ block: "nearest" }); }, [turns, busy]);

  async function send(question: string) {
    if (!question.trim() || busy) return;
    const history = turns;
    setText("");
    setTurns([...history, { who: "you", text: question }]);
    setBusy(true);
    hush();
    try {
      const about = section ? `(Answer in ${language}. About the section "${section.title}") ` : `(Answer in ${language}) `;
      const answer = await chat(id, about + question, step, history);
      setTurns((all) => [...all, { who: "andaaz", text: answer.reply }]);
      void say(answer.reply);
    } catch (error) {
      setTurns((all) => [...all, { who: "andaaz", text: (error as Error).message }]);
    }
    setBusy(false);
  }
  function mic() {
    hush();
    setHearing(true);
    stopEar.current = listen((heard) => void send(heard), () => setHearing(false));
  }

  return (
    <div className="lesson" role="dialog" aria-label="Chef">
      <header>
        <h2>{section ? section.title : "Ask me anything"}</h2>
        <button className="soft" onClick={() => { hush(); close(); }} aria-label="Close">✕</button>
      </header>
      <div className="scroll" lang={language === "hindi" ? "hi" : "en"}>
        {section && !lesson && !problem && <p>Let me think about what could confuse you here…</p>}
        {problem && <p role="alert">{problem}</p>}
        {lesson && (<>
          <p>{lesson.summary}</p>
          <p className="chips">{lesson.time && <span>⏱ {lesson.time}</span>}{lesson.flame && <span>🔥 {lesson.flame}</span>}</p>
          {lesson.ready.length > 0 && <><h3>Keep ready</h3><ul>{lesson.ready.map((r, i) => <li key={i}>{r}</li>)}</ul></>}
          <h3>Do it like this</h3>
          <ol>{lesson.how.map((line, i) => <li key={i}>{line}</li>)}</ol>
          {lesson.doubts.length > 0 && <h3>You may be wondering</h3>}
          {lesson.doubts.map((d, i) => <div className="doubt" key={i}><b>{d.q}</b><p>{d.a}</p></div>)}
          {lesson.mistake && <p className="careful">⚠️ {lesson.mistake}</p>}
        </>)}
        {turns.map((t, i) => <p key={i} className={"msg " + t.who}>{t.text}</p>)}
        {busy && <p className="msg andaaz">Thinking…</p>}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(text); }}>
        {canListen && <button type="button" className={hearing ? "on" : "soft"} onClick={mic} aria-label="Ask by voice">🎤</button>}
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask your question…" aria-label="Your question" />
        <button type="submit" disabled={busy}>Ask</button>
      </form>
      {section && (
        <div className="actions">
          <button className="soft" onClick={() => { hush(); replay(); }}>↺ Watch again</button>
          {lesson && <button className="soft" onClick={() => void say(readOut(lesson))}>🔊 Listen</button>}
          <button onClick={() => { hush(); next(); }}>Next part ▶</button>
        </div>
      )}
    </div>
  );
}
