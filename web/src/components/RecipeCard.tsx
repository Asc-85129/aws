import { useEffect, useState } from "react";
import { getCard, offline, type Card, type Language } from "../api/client";

/** The whole recipe, written out for someone who has never cooked. */
export function RecipeCard({ id, language }: { id: string; language: Language }) {
  const [card, setCard] = useState<Card>();
  const [problem, setProblem] = useState("");
  useEffect(() => {
    if (offline) return;
    let live = true;
    setCard(undefined);
    setProblem("");
    getCard(id, language).then((c) => live && setCard(c)).catch((e: Error) => live && setProblem(e.message));
    return () => { live = false; };
  }, [id, language]);

  if (!card) return offline ? null : <p role="status">{problem || "Writing the full recipe…"}</p>;
  const facts = [["Serves", card.servings], ["One serving", card.serving_size], ["Get ready", card.prep_time], ["Cooking", card.cook_time]];
  return (
    <article className="card">
      <h2>Full recipe</h2>
      <p>{card.about}</p>
      <dl>{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <h3>Ingredients</h3>
      <ul>{card.ingredients.map((i, n) => (
        <li key={n}><b>{i.name}</b>: {i.amount} <em>{i.from_video ? "said in the video" : "chef's estimate"}</em>
          {i.prepare && <small>{i.prepare}</small>}</li>))}</ul>
      {card.equipment.length > 0 && <><h3>Utensils</h3><p>{card.equipment.join(", ")}</p></>}
      <h3>Method</h3>
      <ol>{card.steps.map((s, n) => <li key={n}><b>{s.title}</b><p>{s.detail}</p></li>)}</ol>
      {card.tips.length > 0 && <><h3>Tips</h3><ul>{card.tips.map((t, n) => <li key={n}>{t}</li>)}</ul></>}
    </article>
  );
}
