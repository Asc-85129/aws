// All sounds are generated in the browser, so there is nothing to license.
let audio: AudioContext | undefined;
let sizzleGain: GainNode | undefined;
let muted = false;

export function unlock() {
  if (audio) return void audio.resume();
  audio = new AudioContext();
  const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (Math.random() > 0.97 ? 1 : 0.25);
  const noise = audio.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 3500;
  sizzleGain = audio.createGain();
  sizzleGain.gain.value = 0;
  noise.connect(filter).connect(sizzleGain).connect(audio.destination);
  noise.start();
}

export function sizzle(level: number) {
  if (audio && sizzleGain) sizzleGain.gain.setTargetAtTime(muted ? 0 : level * 0.12, audio.currentTime, 0.2);
}

export function ding(notes: number[] = [880, 1320]) {
  if (!audio || muted) return;
  notes.forEach((frequency, i) => {
    const tone = audio!.createOscillator(), gain = audio!.createGain(), at = audio!.currentTime + i * 0.12;
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(0.2, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
    tone.connect(gain).connect(audio!.destination);
    tone.start(at);
    tone.stop(at + 0.5);
  });
}

export function setMuted(value: boolean) {
  muted = value;
  if (value) sizzle(0);
}
