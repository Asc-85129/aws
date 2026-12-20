// Game rules only: no React, no 3D, so they can be tested.
export type Phase = "order" | "grate" | "ghee" | "carrot" | "roast" | "sugar" | "mawa" | "simmer" | "cardamom" | "serve" | "score";
export const ORDER: Phase[] = ["order", "grate", "ghee", "carrot", "roast", "sugar", "mawa", "simmer", "cardamom", "serve", "score"];

export const POURS = { ghee: { target: 0.62, label: "4 टेबल स्पून घी" }, sugar: { target: 0.5, label: "300 ग्राम चीनी" } };
export const PINCHES = 3;

export type Game = {
  phase: Phase;
  grated: number;     // 0..1
  poured: number;     // 0..1 for the current pour
  accuracy: number[]; // one score per judged action, 0..1
  cooked: number;     // 0..1 for the current cooking stage
  burn: number;       // 0..1
  heat: 0 | 1 | 2 | 3;
  idle: number;       // seconds since the pan was stirred
  stir: number;       // total stirring, turns the food
  pinches: number;
  added: string[];
  note: string;
};

export const start = (): Game => ({ phase: "order", grated: 0, poured: 0, accuracy: [], cooked: 0, burn: 0,
  heat: 2, idle: 0, stir: 0, pinches: 0, added: [], note: "" });

export type Event =
  | { type: "next" } | { type: "grate"; amount: number } | { type: "pour"; amount: number } | { type: "release" }
  | { type: "add"; item: "carrot" | "mawa" } | { type: "stir"; amount: number } | { type: "heat"; level: Game["heat"] }
  | { type: "pinch" } | { type: "tick"; dt: number } | { type: "restart" };

const after = (g: Game, extra: Partial<Game> = {}): Game =>
  ({ ...g, phase: ORDER[ORDER.indexOf(g.phase) + 1], poured: 0, cooked: 0, idle: 0, note: "", ...extra });

const cooking = (p: Phase) => p === "roast" || p === "simmer";

export function play(g: Game, e: Event): Game {
  switch (e.type) {
    case "restart": return start();
    case "next": return g.phase === "order" || g.phase === "serve" ? after(g) : g;
    case "heat": return { ...g, heat: e.level };
    case "grate": {
      if (g.phase !== "grate") return g;
      const grated = Math.min(1, g.grated + e.amount);
      return grated === 1 ? after(g, { grated }) : { ...g, grated };
    }
    case "pour":
      return g.phase === "ghee" || g.phase === "sugar" ? { ...g, poured: Math.min(1, g.poured + e.amount) } : g;
    case "release": {
      if ((g.phase !== "ghee" && g.phase !== "sugar") || g.poured === 0) return g;
      const miss = g.poured - POURS[g.phase].target;
      if (miss < -0.12) return { ...g, note: "Thoda aur! Pour a little more." };
      const score = Math.max(0, 1 - Math.abs(miss) * 2.5);
      return after(g, { accuracy: [...g.accuracy, score], added: [...g.added, g.phase],
        note: score > 0.8 ? "Wah! Perfect andaaz." : "Bahut zyada! A bit much, but carry on." });
    }
    case "add":
      return g.phase === e.item ? after(g, { added: [...g.added, e.item] }) : g;
    case "stir":
      return cooking(g.phase) || g.phase === "cardamom" ? { ...g, stir: g.stir + e.amount, idle: 0 } : g;
    case "pinch": {
      if (g.phase !== "cardamom") return g;
      const pinches = g.pinches + 1;
      return pinches >= PINCHES ? after(g, { pinches }) : { ...g, pinches };
    }
    case "tick": {
      if (!cooking(g.phase)) return g;
      const idle = g.idle + e.dt;
      // Heat cooks faster; unstirred food on a high flame catches.
      const cooked = Math.min(1, g.cooked + e.dt * g.heat * 0.028 * (idle < 2.5 ? 1 : 0.4));
      const scorch = idle > 2.5 ? e.dt * [0, 0.01, 0.04, 0.1][g.heat] : 0;
      const burn = Math.min(1, g.burn + scorch);
      if (cooked < 1) return { ...g, idle, cooked, burn };
      return after({ ...g, burn }, { accuracy: [...g.accuracy, 1 - burn], note: "Dekho, kya rang aaya!" });
    }
  }
}

export function result(g: Game) {
  const average = g.accuracy.reduce((a, b) => a + b, 0) / (g.accuracy.length || 1);
  const quality = Math.max(0, average - g.burn * 0.5);
  const stars = quality > 0.8 ? 3 : quality > 0.55 ? 2 : 1;
  return { stars, coins: Math.round(quality * 100) + stars * 10 };
}
