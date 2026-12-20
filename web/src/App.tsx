import { lazy, Suspense, useEffect, useState } from "react";
import { Landing } from "./pages/Landing";
import { Learn } from "./pages/Learn";

const Game = lazy(() => import("./game/Game")); // the 3D code loads only when you play

export function App() {
  const [id, setId] = useState(location.hash.slice(1));
  useEffect(() => {
    const change = () => setId(location.hash.slice(1));
    addEventListener("hashchange", change);
    return () => removeEventListener("hashchange", change);
  }, []);
  if (id === "play") return <Suspense fallback={<main>Opening the kitchen…</main>}><Game /></Suspense>;
  if (!id) return <Landing />;
  return <Learn key={id} id={id} />;
}
