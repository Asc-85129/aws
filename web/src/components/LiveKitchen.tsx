import { useCallback, useEffect, useRef, useState } from "react";
import { offline, panCheck, type Verdict } from "../api/client";
import { speak } from "./voice";

const MAX_AUTO = 12; // automatic looks per session, to limit AI cost

/** The user's camera, with the cook's pan laid over it to compare. */
export function LiveKitchen({ id, step, ghost }: { id: string; step: number; ghost?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const busy = useRef(false);
  const looks = useRef(0);
  const [stream, setStream] = useState<MediaStream>();
  const [fade, setFade] = useState(35);
  const [auto, setAuto] = useState(false);
  const [result, setResult] = useState<Verdict>();
  const [message, setMessage] = useState("");

  async function open() {
    try {
      setStream(await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }));
    } catch {
      setMessage("Allow camera access to cook along.");
    }
  }
  useEffect(() => {
    if (video.current && stream) video.current.srcObject = stream;
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, [stream]);

  const look = useCallback(async () => {
    const el = video.current;
    if (!el?.videoWidth || busy.current) return;
    busy.current = true;
    setMessage("Looking at your pan…");
    const scale = Math.min(1, 1024 / el.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = el.videoWidth * scale;
    canvas.height = el.videoHeight * scale;
    canvas.getContext("2d")!.drawImage(el, 0, 0, canvas.width, canvas.height);
    try {
      const next = await panCheck(id, canvas.toDataURL("image/jpeg", 0.8).split(",")[1], step);
      setResult(next);
      setMessage("");
      speak(`${next.reason} ${next.next}`);
    } catch (problem) {
      setMessage((problem as Error).message);
    }
    busy.current = false;
  }, [id, step]);

  useEffect(() => {
    if (!auto) return;
    const timer = window.setInterval(() => {
      if (++looks.current >= MAX_AUTO) setAuto(false);
      void look();
    }, 20000);
    return () => window.clearInterval(timer);
  }, [auto, look]);

  if (offline) return <p className="note">Connect AWS to use the live camera.</p>;
  if (!stream) {
    return (
      <div className="panel">
        <button className="big" onClick={open}>📷 Open my kitchen camera</button>
        {message && <p role="status">{message}</p>}
      </div>
    );
  }
  return (
    <div className="panel">
      <div className="lens">
        <video ref={video} autoPlay muted playsInline />
        {ghost && <img src={ghost} alt="" style={{ opacity: fade / 100 }} />}
      </div>
      {ghost && (
        <label className="note">Show the cook's pan over mine
          <input type="range" min="0" max="80" value={fade} onChange={(e) => setFade(Number(e.target.value))} />
        </label>
      )}
      <button onClick={() => void look()}>👀 Check my pan</button>
      <button className={auto ? "on" : "soft"} onClick={() => { looks.current = 0; setAuto(!auto); }}>
        {auto ? "Stop watching" : "Watch my pan"}
      </button>
      {message && <p role="status">{message}</p>}
      {result && (
        <p className={"verdict v-" + result.verdict.replace(/[^a-z]+/g, "-")}>
          <strong>{result.verdict}</strong><br />{result.reason} {result.next}
        </p>
      )}
      <p className="note">Judges looks only, not whether food is safe to eat.</p>
    </div>
  );
}
