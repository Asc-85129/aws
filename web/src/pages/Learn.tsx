import { useEffect, useRef, useState } from "react";
import { getPlan, getRecipe, offline, uploadVideo, type Language, type Recipe, type Section, type State } from "../api/client";
import { Captions } from "../components/Captions";
import { ChefPanel } from "../components/Chef";
import { ChefFigure } from "../components/ChefFigure";
import { RecipeCard } from "../components/RecipeCard";
import "./learn.css";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Player({ id, recipe }: { id: string; recipe: Recipe }) {
  const video = useRef<HTMLVideoElement>(null);
  const before = useRef(0);
  const [now, setNow] = useState(0);
  const [sections, setSections] = useState<Section[]>([]);
  const [words, setWords] = useState(recipe.words);
  const [problem, setProblem] = useState("");
  const [chef, setChef] = useState<{ section?: number }>();
  const [language, setLanguage] = useState<Language>("hinglish");
  const step = Math.max(0, recipe.steps.filter((s) => s.start <= now).length - 1);
  const current = sections.findIndex((s) => now < s.end);

  useEffect(() => {
    if (offline) return;
    let live = true;
    getPlan(id)
      .then((plan) => { if (live) { setSections(plan.sections); setWords(plan.words); } })
      .catch((error: Error) => live && setProblem(error.message));
    return () => { live = false; };
  }, [id]);

  function watch() {
    const t = video.current!.currentTime;
    setNow(t);
    // Stop only for a section that was just played to its end, not one jumped over.
    const done = t - before.current < 1.5 ? sections.findIndex((s) => before.current < s.end && t >= s.end) : -1;
    before.current = t;
    if (done >= 0) { video.current!.pause(); setChef({ section: done }); }
  }
  function jump(seconds: number) {
    const el = video.current!;
    setChef(undefined);
    before.current = el.currentTime = Math.max(0, seconds);
    void el.play();
  }
  // Captions need finer timing than the browser's four updates a second.
  useEffect(() => {
    const tick = window.setInterval(() => video.current && !video.current.paused && setNow(video.current.currentTime), 100);
    return () => window.clearInterval(tick);
  }, []);
  const at = chef?.section;

  return (
    <div className="stage">
      <section className="left">
        <video ref={video} src={recipe.video} controls playsInline onTimeUpdate={watch}
          onSeeking={() => { before.current = video.current!.currentTime; }} onPlay={() => setChef(undefined)} />
        <div className="parts" aria-label="Sections of the video">
          {!sections.length && !offline && <span>{problem || "Splitting the video into parts…"}</span>}
          {sections.map((s, i) => (
            <button key={i} className={i === current ? "now" : s.end <= now ? "seen" : ""} onClick={() => jump(s.start)}>
              <b>{i + 1}</b> {s.title} <small>{clock(s.start)}</small>
            </button>))}
        </div>
        <h1>{recipe.title}</h1>
        <label className="toggle">Explain in{" "}
          <select value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
            <option value="hinglish">Hinglish</option><option value="hindi">हिंदी</option><option value="english">English</option>
          </select>
        </label>
        <RecipeCard id={id} language={language} />
      </section>
      <aside>
        {chef ? (
          <ChefPanel key={at ?? "ask"} id={id} index={at ?? -1} section={at === undefined ? undefined : sections[at]}
            step={step + 1} language={language} close={() => setChef(undefined)}
            replay={() => at !== undefined && jump(sections[at].start)}
            next={() => { setChef(undefined); void video.current?.play(); }} />
        ) : (<>
          <h2>Captions</h2>
          <Captions recipe={{ ...recipe, words }} now={now} seek={jump} />
        </>)}
      </aside>
      <button className="chef-corner" onClick={() => { video.current?.pause(); setChef((c) => c ?? {}); }} aria-label="Ask the chef">
        {!chef && <span>Ask me!</span>}
        <ChefFigure />
      </button>
    </div>
  );
}

function UploadButton({ label }: { label: string }) {
  const [message, setMessage] = useState("");
  async function send(file: File) {
    setMessage("Uploading…");
    try {
      location.hash = await uploadVideo(file);
      setMessage("");
    } catch (error) {
      setMessage((error as Error).message);
    }
  }
  if (offline) return null;
  return (
    <span>
      <label className="upload">{label}
        <input type="file" accept="video/mp4" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void send(f); e.target.value = ""; }} />
      </label>
      {message && <span role="status"> {message}</span>}
    </span>
  );
}

const STAGES = [["waiting for upload", "Receiving your video"], ["listening", "Listening to every word"],
  ["writing the recipe", "Understanding the recipe"], ["cutting clips", "Finding the tricky moments"]];

export function Learn({ id }: { id: string }) {
  const [state, setState] = useState<State>();
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    let timer: number | undefined;
    async function load() {
      try {
        const next = await getRecipe(id);
        if (!live) return;
        setState(next);
        if (next.status !== "ready" && next.status !== "failed") timer = window.setTimeout(load, 4000);
      } catch (problem) {
        if (live) setError((problem as Error).message);
      }
    }
    void load();
    return () => { live = false; window.clearTimeout(timer); };
  }, [id]);

  const at = STAGES.findIndex(([key]) => key === state?.status);
  return (
    <div className="learn">
      <nav><a href="#">Nuskha</a><UploadButton label="⬆ Upload a video" /></nav>
      {error ? <p role="alert" className="wait">{error}</p>
        : state?.recipe ? <Player id={id} recipe={state.recipe} />
        : state?.status === "failed" ? <p role="alert" className="wait">We couldn't read this video. Upload another.</p>
        : (
          <section className="wait" role="status">
            <img className="chef-figure talking" src="/chef.webp" alt="" />
            <h1>I'm watching your video…</h1>
            <ol>{STAGES.map(([key, label], i) => <li key={key} className={i < at ? "done" : i === at ? "now" : ""}>{label}</li>)}</ol>
            <p>A long video takes several minutes. Keep this page open.</p>
          </section>
        )}
    </div>
  );
}
