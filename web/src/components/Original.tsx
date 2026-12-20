import { useRef } from "react";

/** Plays exactly the seconds of the original video where something was said. */
export function useOriginal(src: string) {
  const video = useRef<HTMLVideoElement>(null);
  const stopAt = useRef(Infinity);
  const play = (start: number, end: number) => {
    const el = video.current;
    if (!el) return;
    stopAt.current = end + 0.3;
    el.currentTime = start;
    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    void el.play();
  };
  const player = src ? (
    <video ref={video} src={src} controls playsInline
      onTimeUpdate={(e) => {
        if (e.currentTarget.currentTime >= stopAt.current) {
          stopAt.current = Infinity;
          e.currentTarget.pause();
        }
      }} />
  ) : null;
  return { player, play };
}
