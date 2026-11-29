/** How the sky and the far buildings look at each point of the walk (0 to 1). */

type Look = { at: number; top: string; low: string; far: string; near: string; sun: string };

const day: Look[] = [
  { at: 0, top: "#7ccbff", low: "#ffe6c4", far: "#b4d9f2", near: "#7fb2d9", sun: "#ffe066" },
  { at: 0.28, top: "#35acff", low: "#c4ecff", far: "#a8d4f4", near: "#6aa5d6", sun: "#fff08a" },
  { at: 0.52, top: "#5aa6ee", low: "#ffd89a", far: "#d6b9c8", near: "#9c86b4", sun: "#ffc83d" },
  { at: 0.68, top: "#6b4bb0", low: "#ff8158", far: "#a45f9e", near: "#693d86", sun: "#ff7a3d" },
  { at: 0.86, top: "#130e38", low: "#4a2a7c", far: "#35246a", near: "#21164c", sun: "#ff5a3d" },
  { at: 1, top: "#0b0824", low: "#2c1c5e", far: "#2a1d5a", near: "#191040", sun: "#ff5a3d" },
];

function parts(colour: string) {
  return [1, 3, 5].map((start) => parseInt(colour.slice(start, start + 2), 16));
}

function blend(from: string, to: string, amount: number) {
  const a = parts(from);
  const b = parts(to);
  return `rgb(${a.map((value, index) => Math.round(value + (b[index]! - value) * amount)).join(" ")})`;
}

export function sceneryAt(progress: number) {
  const next = Math.max(
    1,
    day.findIndex((look) => look.at >= progress),
  );
  const from = day[next - 1]!;
  const to = day[next]!;
  const amount = Math.min(1, Math.max(0, (progress - from.at) / (to.at - from.at)));
  return {
    top: blend(from.top, to.top, amount),
    low: blend(from.low, to.low, amount),
    far: blend(from.far, to.far, amount),
    near: blend(from.near, to.near, amount),
    sun: blend(from.sun, to.sun, amount),
    /** How dark it is: lamps, windows and signs light up as this grows. */
    dark: Math.round(Math.min(1, Math.max(0, (progress - 0.58) / 0.28)) * 100) / 100,
  };
}
