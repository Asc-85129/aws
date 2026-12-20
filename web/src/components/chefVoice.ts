import { offline, polly } from "../api/client";
import { speak } from "./voice";

let playing: HTMLAudioElement | undefined;
let turn = 0;

/** Mouth shape for the chef: how wide and how open, each 0 to 1. null = closed smile. */
export type Mouth = { wide: number; open: number } | null;
let listener: (mouth: Mouth) => void = () => {};
let frame = 0;
export function onMouth(next: (mouth: Mouth) => void) { listener = next; }

// Amazon Polly's viseme codes: each is the shape of the lips for a sound.
const SHAPES: Record<string, [number, number]> = {
  p: [.7, .05], f: [.75, .2], T: [.75, .35], t: [.75, .35], s: [.85, .25], S: [.55, .5], r: [.6, .45],
  k: [.7, .5], i: [1, .4], e: [.95, .6], E: [.9, .75], a: [.85, 1], O: [.6, .9], o: [.5, .75],
  u: [.35, .55], "@": [.7, .5], sil: [.8, .1],
};
const shape = (code: string) => ({ wide: (SHAPES[code] ?? SHAPES["@"])[0], open: (SHAPES[code] ?? SHAPES["@"])[1] });

function still() {
  cancelAnimationFrame(frame);
  listener(null);
}
/** Keep the lips on the sound the audio is playing right now. */
function follow(audio: HTMLAudioElement, marks: [number, string][]) {
  still();
  const tick = () => {
    const ms = audio.currentTime * 1000;
    let code = "sil";
    for (const [time, value] of marks) { if (time > ms) break; code = value; }
    listener(shape(code));
    frame = requestAnimationFrame(tick);
  };
  tick();
}

export function hush() {
  turn++;
  still();
  playing?.pause();
  window.speechSynthesis?.cancel();
}

/** Sentences grouped so that each request to Polly stays short. */
function pieces(text: string) {
  const out = [""];
  for (const sentence of text.match(/[^.!?।]+[.!?।]*\s*/g) ?? [text]) {
    if (out[out.length - 1] && (out[out.length - 1] + sentence).length > 500) out.push("");
    out[out.length - 1] += sentence;
  }
  return out;
}

/** Amazon Polly's voice; the browser's own voice if that is unavailable. */
export async function say(text: string, started?: (on: boolean) => void) {
  hush();
  const mine = turn;
  const parts = pieces(text);
  let next = 0;
  try {
    if (offline) throw new Error("offline");
    started?.(true);
    for (; next < parts.length; next++) {
      const { audio, marks } = await polly(parts[next]);
      if (mine !== turn) return;
      playing = new Audio("data:audio/mpeg;base64," + audio);
      const done = new Promise((resolve) => { playing!.onended = playing!.onpause = resolve; });
      await playing.play();
      follow(playing, marks ?? []);
      await done;
      if (mine === turn) still();
      if (mine !== turn) return;
    }
    started?.(false);
  } catch {
    if (mine !== turn) return;
    still();
    // The browser's voice gives no timings, so the lips just keep moving while it talks.
    const flap = window.setInterval(() => listener(shape("aeiopst"[Math.floor(Math.random() * 7)])), 110);
    const stop = () => { window.clearInterval(flap); if (mine === turn) listener(null); started?.(false); };
    speak(parts.slice(next).join(""), stop);
    const watch = window.setInterval(() => { if (mine !== turn || !window.speechSynthesis.speaking) { window.clearInterval(watch); stop(); } }, 500);
  }
}
