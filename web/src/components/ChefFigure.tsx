import { useEffect, useState } from "react";
import { onMouth, type Mouth } from "./chefVoice";

/** The chef drawing, with a mouth drawn over it while he talks. */
export function ChefFigure() {
  const [mouth, setMouth] = useState<Mouth>(null);
  useEffect(() => { onMouth(setMouth); return () => onMouth(() => {}); }, []);
  return (
    <svg className={mouth ? "talking" : ""} viewBox="0 0 554 957" role="img" aria-label="Chef">
      <image href="/chef.webp" width="554" height="957" />
      {mouth && (<>
        <ellipse cx="240" cy="377" rx="33" ry="19" fill="#f6dac6" />
        <ellipse cx="240" cy="377" rx={10 + 18 * mouth.wide} ry={2 + 16 * mouth.open} fill="#1d1a1a" />
        {mouth.open > .45 && <ellipse cx="240" cy={377 + 9 * mouth.open} rx={9 * mouth.wide} ry={5 * mouth.open} fill="#e98a86" />}
      </>)}
    </svg>
  );
}
