/** Motion and sound for the street on the home page. */

/** True once the page runs in a browser that is happy to see things move. */
export function motionAllowed() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };
let audio: AudioContext | null = null;

function context() {
  if (typeof window === "undefined") return null;
  const Maker = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
  if (!Maker) return null;
  audio ??= new Maker();
  if (audio.state === "suspended") void audio.resume();
  return audio;
}

function tone(
  from: number,
  to: number,
  start: number,
  length: number,
  type: OscillatorType,
  loud: number,
) {
  const ctx = context();
  if (!ctx) return;
  const at = ctx.currentTime + start;
  const note = ctx.createOscillator();
  const level = ctx.createGain();
  note.type = type;
  note.frequency.setValueAtTime(from, at);
  note.frequency.exponentialRampToValueAtTime(to, at + length);
  level.gain.setValueAtTime(loud, at);
  level.gain.exponentialRampToValueAtTime(0.001, at + length);
  note.connect(level).connect(ctx.destination);
  note.start(at);
  note.stop(at + length);
}

/** The sound of a stamp hitting a card. Only plays after the guest turns sound on. */
export function thunk() {
  tone(190, 55, 0, 0.18, "sine", 0.35);
  tone(900, 300, 0, 0.05, "square", 0.05);
}

export function tada() {
  [523, 659, 784, 1047].forEach((pitch, index) =>
    tone(pitch, pitch, 0.1 + index * 0.11, 0.28, "triangle", 0.18),
  );
}
