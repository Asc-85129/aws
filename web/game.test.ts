import assert from "node:assert";
import { test } from "node:test";
import { play, result, start, type Event, type Game } from "./src/game/logic.ts";

const run = (g: Game, ...events: Event[]) => events.reduce(play, g);
const cook = (g: Game, stir: boolean) => {
  const phase = g.phase;
  while (g.phase === phase) g = run(g, ...(stir ? [{ type: "stir", amount: 1 } as Event] : []), { type: "tick", dt: 0.5 });
  return g;
};
const pour = (g: Game, amount: number) => run(g, { type: "pour", amount }, { type: "release" });

function whole(stir: boolean) {
  let g = run(start(), { type: "next" }, { type: "grate", amount: 1 });
  g = run(pour(g, 0.62), { type: "add", item: "carrot" });
  g = run(pour(cook(g, stir), 0.5), { type: "add", item: "mawa" });
  g = cook(g, stir);
  return run(g, { type: "pinch" }, { type: "pinch" }, { type: "pinch" }, { type: "next" });
}

test("a careful cook gets three stars", () => {
  const g = whole(true);
  assert.equal(g.phase, "score");
  assert.equal(result(g).stars, 3);
});
test("never stirring burns it", () => assert.ok(whole(false).burn > 0.3));
test("too little ghee asks for more", () => {
  const g = pour(run(start(), { type: "next" }, { type: "grate", amount: 1 }), 0.2);
  assert.equal(g.phase, "ghee");
});
