import { useEffect, useMemo, useRef } from "react";
import type { Recipe } from "../api/client";

type Word = [number, number, string];

/** Word timings from the transcript; older recipes only have them per step. */
function wordsOf(recipe: Recipe): Word[] {
  if (recipe.words?.length) return recipe.words;
  return recipe.steps.flatMap((s) => {
    const parts = s.said.split(/\s+/);
    const each = (s.end - s.start) / parts.length;
    return parts.map((p, i): Word => [s.start + i * each, s.start + (i + 1) * each, p]);
  });
}

/** Lines of the script; the word being spoken is highlighted. */
export function Captions({ recipe, now, seek }: { recipe: Recipe; now: number; seek: (t: number) => void }) {
  const lines = useMemo(() => {
    const out: Word[][] = [];
    for (const word of wordsOf(recipe)) {
      const line = out[out.length - 1];
      if (!line || line.length >= 9 || word[0] - line[line.length - 1][1] > 1.2) out.push([word]);
      else line.push(word);
    }
    return out;
  }, [recipe]);
  let current = -1;
  for (let i = 0; i < lines.length && lines[i][0][0] <= now; i++) current = i;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const panel = box.current, line = panel?.children[current] as HTMLElement | undefined;
    // Scroll only the caption panel, never the whole page.
    if (panel && line) panel.scrollTo({ top: line.offsetTop - panel.clientHeight / 3, behavior: "smooth" });
  }, [current]);

  return (
    <div className="captions" ref={box} lang="hi">
      {lines.map((line, i) => (
        <p key={i} className={i === current ? "current" : i < current ? "past" : ""} onClick={() => seek(line[0][0])}>
          <time>{Math.floor(line[0][0] / 60)}:{String(Math.floor(line[0][0] % 60)).padStart(2, "0")}</time>
          {line.map(([start, end, text], j) => (
            <span key={j} className={now >= start && now < end + 0.15 ? "word" : ""}>{text} </span>))}
        </p>
      ))}
    </div>
  );
}
