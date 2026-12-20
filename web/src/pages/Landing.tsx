import { useEffect, useRef, useState } from "react";
import { offline, uploadVideo } from "../api/client";
import "./landing.css";

const JOURNEY = [
  ["Add", "Share a cooking video."],
  ["Learn", "Get their recipe, their way."],
  ["Cook", "Follow one step at a time."],
  ["Check", "Show your pan."],
];

/** Fades sections in as they are scrolled into view. */
function useReveal() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const seen = new IntersectionObserver((entries) =>
      entries.forEach((e) => e.isIntersecting && e.target.classList.add("in")), { threshold: 0.25 });
    root.current?.querySelectorAll(".reveal").forEach((el) => seen.observe(el));
    return () => seen.disconnect();
  }, []);
  return root;
}

const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

/** Six-armed flakes drifting behind the intro; fixed positions so they don't jump on re-render. */
function Snow() {
  return (
    <div className="snow" aria-hidden="true">
      {Array.from({ length: 30 }, (_, i) => (
        <span key={i} style={{ left: `${(i * 37) % 100}%`, width: 10 + (i % 5) * 4,
          animationDuration: `${11 + (i % 7) * 2}s`, animationDelay: `${-((i * 1.7) % 20)}s`, opacity: 0.3 + (i % 5) * 0.12 }}>
          <svg viewBox="-12 -12 24 24">
            {[0, 60, 120, 180, 240, 300].map((turn) => (
              <path key={turn} transform={`rotate(${turn})`} d="M0 0V-11M0 -6L-3 -9M0 -6L3 -9" />))}
          </svg>
        </span>
      ))}
    </div>
  );
}

/** Photographed halwa inside a clear glass bowl. */
function Dish() {
  const body = "M50 250 C 55 410 170 478 300 478 S 545 410 550 250 Z";
  return (
    <div className="dish">
      <span className="halo" aria-hidden="true" />
      <div className="float">
        <div className="steam" aria-hidden="true"><i /><i /><i /><i /></div>
        <svg className="bowl" viewBox="0 0 600 520" role="img" aria-label="Gajar ka halwa in a clear glass bowl">
          <defs>
            <clipPath id="inside"><path d="M66 262 C 74 392 178 452 300 452 S 526 392 534 262 C 470 232 130 232 66 262 Z" /></clipPath>
            <clipPath id="heap"><path d="M0 0 H600 V250 H540 C 532 396 428 458 300 458 S 68 396 60 250 H0 Z" /></clipPath>
            <radialGradient id="depth" cx=".5" cy=".3" r=".75">
              <stop offset=".55" stopColor="#3a1400" stopOpacity="0" /><stop offset="1" stopColor="#3a1400" stopOpacity=".6" />
            </radialGradient>
            <linearGradient id="glass" x1="0" x2="1">
              <stop offset="0" stopColor="#fff" stopOpacity=".38" /><stop offset=".18" stopColor="#fff" stopOpacity=".06" />
              <stop offset=".8" stopColor="#fff" stopOpacity=".03" /><stop offset="1" stopColor="#fff" stopOpacity=".3" />
            </linearGradient>
          </defs>
          <ellipse cx="300" cy="494" rx="180" ry="16" fill="#000" opacity=".35" />
          <path d="M42 250 A 258 62 0 0 1 558 250" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="5" />
          <g clipPath="url(#inside)">
            <image href="/texture.webp" x="50" y="200" width="500" height="270" preserveAspectRatio="xMidYMid slice" />
            <rect x="50" y="200" width="500" height="270" fill="url(#depth)" />
          </g>
          <g clipPath="url(#heap)">
            <image href="/food.webp" x="52" y="112" width="496" height="330" preserveAspectRatio="none" />
          </g>
          <path d={body} fill="url(#glass)" />
          <path d={body} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="3" />
          <path d="M42 250 A 258 62 0 0 0 558 250" fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="7" />
          <path d="M52 254 A 248 56 0 0 0 548 254" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="3" />
          <path d="M84 300 C 98 366 138 412 188 436" fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="11" strokeLinecap="round" />
          <path d="M520 306 C 510 344 494 370 474 390" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="5" strokeLinecap="round" />
          <path d="M206 468 Q 300 492 394 468" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="6" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}

export function Landing() {
  const root = useReveal();
  const picker = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const begin = () => (offline ? setMessage("Connect AWS to add a video.") : picker.current?.click());

  async function send(file: File) {
    setMessage("Uploading your video…");
    try {
      location.hash = await uploadVideo(file);
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  return (
    <div className="landing" ref={root}>
      <nav>
        <span className="brand">Nuskha</span>
        <button className="link" onClick={() => go("journey")}>The journey</button>
        <button className="cta small" onClick={begin}>Begin</button>
      </nav>

      <header className="intro">
        <Snow />
        <div>
          <p className="eyebrow">A winter kitchen companion</p>
          <h1 aria-label="Nuskha">{"Nuskha".split("").map((c, i) => (
            <span key={i} aria-hidden="true" style={{ animationDelay: `${0.15 + i * 0.08}s` }}>{c}</span>))}</h1>
          <p className="tagline">Every home has one.</p>
          <p className="lead">The recipes we love are rarely written down. They live in a pinch, a colour, a smell
            that someone simply knows. Nuskha helps you learn theirs, their way.</p>
          <button className="cta" onClick={begin}>Begin your journey</button>
          <button className="link" onClick={() => go("journey")}>See how it works ↓</button>
        </div>
        <Dish />
      </header>

      <section id="journey" className="journey">
        <h2 className="reveal">Your journey</h2>
        <ol>
          {JOURNEY.map(([head, line], i) => (
            <li key={head} className="reveal">
              <span>{String(i + 1).padStart(2, "0")}</span>
              <div><h3>{head}</h3><p>{line}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <input ref={picker} type="file" accept="video/mp4" hidden
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void send(f); e.target.value = ""; }} />
      {message && <p className="toast" role="status">{message}</p>}
    </div>
  );
}
