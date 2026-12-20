/** Speaking and listening with the browser's own voice features. */
export function speak(text: string, after?: () => void) {
  if (!("speechSynthesis" in window)) return after?.();
  speechSynthesis.cancel();
  const line = new SpeechSynthesisUtterance(text);
  line.lang = /[\u0900-\u097F]/.test(text) ? "hi-IN" : "en-IN";
  line.rate = 0.95;
  if (after) line.onend = after;
  speechSynthesis.speak(line);
}

type Recogniser = {
  lang: string;
  onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void;
  onend: () => void;
  onerror: () => void;
  start: () => void;
  abort: () => void;
};

const Engine = (window as unknown as Record<string, new () => Recogniser>)["SpeechRecognition"]
  ?? (window as unknown as Record<string, new () => Recogniser>)["webkitSpeechRecognition"];

export const canListen = Boolean(Engine);

export function listen(heard: (text: string) => void, done: () => void) {
  const ear = new Engine();
  ear.lang = "en-IN";
  ear.onresult = (e) => heard(e.results[0][0].transcript);
  ear.onend = done;
  ear.onerror = done;
  ear.start();
  return () => ear.abort();
}
