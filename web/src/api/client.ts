import { example } from "./example";

export type Timed = { said: string; start: number; end: number };
export type Recipe = {
  title: string;
  video: string;
  words?: [number, number, string][];
  ingredients: { name: string; quantity: string | null }[];
  steps: (Timed & { text: string; title?: string; look_for?: string; minutes?: number; frame?: string; clip?: string })[];
  cues: (Timed & { phrase: string; meaning: string; clip: string; estimate?: string | null; heading?: string;
    amount?: string | null; amount_from?: string | null; colour?: string | null; smell?: string | null;
    texture?: string | null; check?: string | null; heat?: string | null; seen?: boolean })[];
  stages: (Timed & { name: string; frame: string })[];
};
export type State = { id: string; status: string; recipe?: Recipe };
export type Verdict = { verdict: string; stage: number | null; reason: string; next: string };

const API: string = import.meta.env.VITE_API_URL ?? "";
export const offline = !API;

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(API + path, init);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? "Something went wrong. Please try again.");
  return body as T;
}

export const getRecipe = (id: string): Promise<State> =>
  offline ? Promise.resolve(example) : call(`/recipes/${encodeURIComponent(id)}`);

export async function uploadVideo(file: File): Promise<string> {
  const { id, upload } = await call<{ id: string; upload: { url: string; fields: Record<string, string> } }>(
    "/uploads", { method: "POST" });
  const form = new FormData();
  Object.entries(upload.fields).forEach(([key, value]) => form.append(key, value));
  form.append("file", file);
  const response = await fetch(upload.url, { method: "POST", body: form });
  if (!response.ok) throw new Error("Upload failed. Use an MP4 under 200 MB.");
  return id;
}

const post = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export const panCheck = (id: string, image: string, step?: number) =>
  call<Verdict>(`/recipes/${encodeURIComponent(id)}/pan-check`, post({ image, step }));

export type Action =
  | { type: "goto"; step: number }
  | { type: "timer"; minutes: number; label: string }
  | { type: "play"; start: number; end: number };
export type Turn = { who: "you" | "andaaz"; text: string };

export const chat = (id: string, message: string, step: number, history: Turn[]) =>
  call<{ reply: string; actions: Action[] }>(`/recipes/${encodeURIComponent(id)}/chat`,
    post({ message, step, history }));

export const polly = (text: string) => call<{ audio: string; marks?: [number, string][] }>("/speak", post({ text }));

export type Section = { title: string; start: number; end: number; confusing: string[] };
export type Explanation = { summary: string; ready: string[]; time: string; flame: string; how: string[]; doubts: { q: string; a: string }[]; mistake: string };
export type Language = "hinglish" | "hindi" | "english";

export const getPlan = (id: string) =>
  call<{ sections: Section[]; words: [number, number, string][] }>(`/recipes/${encodeURIComponent(id)}/lesson`, post({}));
export const explain = (id: string, section: number, language: Language) =>
  call<Explanation>(`/recipes/${encodeURIComponent(id)}/lesson`, post({ section, language }));

export type Card = {
  about: string; servings: string; serving_size: string; prep_time: string; cook_time: string;
  equipment: string[]; tips: string[]; steps: { title: string; detail: string }[];
  ingredients: { name: string; amount: string; from_video: boolean; prepare: string }[];
};
export const getCard = (id: string, language: Language) =>
  call<Card>(`/recipes/${encodeURIComponent(id)}/lesson`, post({ card: true, language }));
