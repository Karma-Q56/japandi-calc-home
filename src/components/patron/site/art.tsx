import { useId, type ReactNode } from "react";

/**
 * reTable's own food drawings, made in code so they stay sharp at every size.
 * They are decoration only: the words beside them always say the same thing.
 * Each drawing has soft shading and a shine so it reads as food, not clip art.
 */

type Stop = readonly [offset: number, colour: string];

/** A gradient for one drawing. `angle` 90 runs top to bottom, 0 runs left to right. */
function Grad({ id, stops, angle = 90 }: { id: string; stops: readonly Stop[]; angle?: number }) {
  const r = (angle * Math.PI) / 180;
  const x = Math.cos(r) / 2;
  const y = Math.sin(r) / 2;
  return (
    <linearGradient id={id} x1={0.5 - x} y1={0.5 - y} x2={0.5 + x} y2={0.5 + y}>
      {stops.map(([offset, colour]) => (
        <stop key={offset} offset={offset} stopColor={colour} />
      ))}
    </linearGradient>
  );
}

function Glow({
  id,
  stops,
  cx = 0.35,
  cy = 0.3,
}: {
  id: string;
  stops: readonly Stop[];
  cx?: number;
  cy?: number;
}) {
  return (
    <radialGradient id={id} cx={cx} cy={cy} r={0.75}>
      {stops.map(([offset, colour]) => (
        <stop key={offset} offset={offset} stopColor={colour} />
      ))}
    </radialGradient>
  );
}

/** Unique ids for the gradients inside one drawing, so many copies can share a page. */
function useIds() {
  const base = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (name: string) => `${base}-${name}`;
}

const url = (id: string) => `url(#${id})`;

function Art({
  children,
  defs,
  className = "",
}: {
  children: ReactNode;
  defs: ReactNode;
  className?: string | undefined;
}) {
  return (
    <svg
      className={`mk-art ${className}`.trim()}
      viewBox="0 0 96 96"
      aria-hidden="true"
      focusable="false"
    >
      <defs>{defs}</defs>
      <g className="mk-art-lines">{children}</g>
    </svg>
  );
}

/** The soft shadow under every drawing. */
function Ground({ y = 85, rx = 32 }: { y?: number; rx?: number }) {
  return <ellipse cx="48" cy={y} rx={rx} ry="4.5" fill="#33143a" opacity="0.14" stroke="none" />;
}

/** A soft white shine, drawn on top of a shape. */
function Shine({ d, width = 3 }: { d: string; width?: number }) {
  return <path d={d} fill="none" stroke="#ffffff" strokeWidth={width} opacity="0.45" />;
}

type ArtProps = { className?: string | undefined };

export function CoffeeArt({ className }: ArtProps) {
  const id = useIds();
  return (
    <Art
      className={className}
      defs={
        <>
          <Grad
            id={id("cup")}
            angle={0}
            stops={[
              [0, "#f47a55"],
              [0.45, "#e04a2b"],
              [1, "#a92f17"],
            ]}
          />
          <Grad
            id={id("saucer")}
            stops={[
              [0, "#ffffff"],
              [1, "#eadfd3"],
            ]}
          />
          <Glow
            id={id("drink")}
            cx={0.5}
            cy={0.45}
            stops={[
              [0, "#b9784c"],
              [0.7, "#7d4126"],
              [1, "#5c2c18"],
            ]}
          />
        </>
      }
    >
      <Ground y={86} rx={34} />
      <path
        d="M38 27c-5-5 5-8 0-14M50 27c-5-5 5-8 0-14"
        fill="none"
        stroke="#9c7d90"
        strokeWidth="2.4"
        opacity="0.6"
      />
      <ellipse cx="48" cy="78" rx="36" ry="9" fill={url(id("saucer"))} />
      <ellipse cx="47" cy="76.5" rx="22" ry="4.6" fill="#e3d6c8" stroke="none" />
      <path d="M70 47c15-3 16 21-2 20" fill="none" stroke="#b8361c" strokeWidth="5.5" />
      <path d="M18 40h56c0 22-10 36-28 36S18 62 18 40z" fill={url(id("cup"))} />
      <Shine d="M24 47c1 9 4 17 9 22" />
      <ellipse cx="46" cy="40" rx="28" ry="7.6" fill="#fbe3d6" />
      <ellipse cx="46" cy="40.8" rx="24.5" ry="5.8" fill={url(id("drink"))} stroke="none" />
      <path
        d="M46 45.2c-6.4-2.6-9.4-5.4-6.2-7 2.1-1 4.4-.2 6.2 1.6 1.8-1.8 4.1-2.6 6.2-1.6 3.2 1.6.2 4.4-6.2 7z"
        fill="#f7e8d2"
        stroke="none"
      />
    </Art>
  );
}

export function CroissantArt({ className }: ArtProps) {
  const id = useIds();
  const bake = id("bake");
  const tip = id("tip");
  return (
    <Art
      className={className}
      defs={
        <>
          <Grad
            id={bake}
            stops={[
              [0, "#fbd27c"],
              [0.55, "#ec9a3c"],
              [1, "#c4691f"],
            ]}
          />
          <Grad
            id={tip}
            stops={[
              [0, "#f0a64c"],
              [1, "#b35a1a"],
            ]}
          />
        </>
      }
    >
      <Ground y={78} rx={36} />
      <ellipse cx="17" cy="64" rx="10" ry="6.5" transform="rotate(-38 17 64)" fill={url(tip)} />
      <ellipse cx="79" cy="64" rx="10" ry="6.5" transform="rotate(38 79 64)" fill={url(tip)} />
      <ellipse cx="29" cy="53" rx="13.5" ry="11" transform="rotate(-32 29 53)" fill={url(bake)} />
      <ellipse cx="67" cy="53" rx="13.5" ry="11" transform="rotate(32 67 53)" fill={url(bake)} />
      <ellipse cx="48" cy="47" rx="16" ry="16.5" fill={url(bake)} />
      <path
        d="M36 42c7-4 17-4 24 0M35 52c8-4 18-4 26 0"
        fill="none"
        stroke="#b0581a"
        strokeWidth="1.8"
      />
      <Shine d="M41 37c3-2 8-2 11-1" width={3.4} />
      <Shine d="M23 48c2-2 5-3 7-3" width={2.6} />
      <Shine d="M64 45c2 0 5 1 7 3" width={2.6} />
    </Art>
  );
}

export function BowlArt({ className }: ArtProps) {
  const id = useIds();
  return (
    <Art
      className={className}
      defs={
        <>
          <Grad
            id={id("bowl")}
            angle={0}
            stops={[
              [0, "#f47a55"],
              [0.45, "#d9472a"],
              [1, "#9e2a11"],
            ]}
          />
          <Glow
            id={id("soup")}
            cx={0.5}
            cy={0.4}
            stops={[
              [0, "#f8cf8a"],
              [1, "#d78a3a"],
            ]}
          />
        </>
      }
    >
      <Ground y={88} rx={30} />
      <path d="M58 44 84 12M65 46 90 20" fill="none" stroke="#b9824a" strokeWidth="3.6" />
      <path d="M10 50h76c0 18-17 31-38 31S10 68 10 50z" fill={url(id("bowl"))} />
      <path
        d="M20 63c9 5 20 7 28 7s19-2 28-7"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.4"
        opacity="0.55"
      />
      <Shine d="M16 56c2 8 6 14 12 18" />
      <ellipse cx="48" cy="50" rx="38" ry="10" fill="#fbe0d2" />
      <ellipse cx="48" cy="50.5" rx="34.5" ry="7.8" fill={url(id("soup"))} stroke="none" />
      <path
        d="M24 50c4-3 7 3 11 0s7 3 11 0 7 3 11 0"
        fill="none"
        stroke="#fdecc0"
        strokeWidth="2.2"
      />
      <ellipse cx="34" cy="47.5" rx="8" ry="5" fill="#ffffff" />
      <circle cx="34" cy="47.5" r="2.9" fill="#f5a524" stroke="none" />
      <ellipse cx="59" cy="46" rx="7.5" ry="2.8" transform="rotate(18 59 46)" fill="#4caf6e" />
      <ellipse cx="66" cy="50" rx="6" ry="2.4" transform="rotate(-14 66 50)" fill="#2f8a52" />
      <path className="mk-art-foot" d="M35 80h26l-3 6H38z" fill="#7d2410" />
    </Art>
  );
}

export function BurgerArt({ className }: ArtProps) {
  const id = useIds();
  return (
    <Art
      className={className}
      defs={
        <>
          <Glow
            id={id("top")}
            cx={0.35}
            cy={0.25}
            stops={[
              [0, "#fdd08a"],
              [0.55, "#e8923a"],
              [1, "#b8641f"],
            ]}
          />
          <Grad
            id={id("base")}
            stops={[
              [0, "#eea04a"],
              [1, "#b8641f"],
            ]}
          />
          <Grad
            id={id("meat")}
            stops={[
              [0, "#8f4e2f"],
              [1, "#4f2614"],
            ]}
          />
          <Grad
            id={id("leaf")}
            stops={[
              [0, "#72c47d"],
              [1, "#2f8a52"],
            ]}
          />
        </>
      }
    >
      <Ground y={86} rx={34} />
      <path d="M16 68h64c0 8-6 13-15 13H31c-9 0-15-5-15-13z" fill={url(id("base"))} />
      <rect x="13" y="55" width="70" height="13" rx="6.5" fill={url(id("meat"))} />
      <path d="M22 60h3M36 62h3M52 59h3M66 62h3" stroke="#3a1a0d" strokeWidth="2" opacity="0.5" />
      <path
        d="M18 53h60l-7 5-3 9-6-9H41l-4 7-5-7z"
        fill="#ffc53d"
        stroke="#d99412"
        strokeWidth="1.2"
      />
      <rect x="15" y="49" width="66" height="6" rx="3" fill="#e8482a" />
      <path
        d="M11 46h74v4c-5 0-5 5-11 5s-6-5-12-5-6 5-12 5-6-5-12-5-6 5-12 5c-5 0-8-3-15-5z"
        fill={url(id("leaf"))}
      />
      <path
        d="M14 46c0-19 15-28 34-28s34 9 34 28c0 2-1 3-3 3H17c-2 0-3-1-3-3z"
        fill={url(id("top"))}
      />
      <ellipse
        cx="34"
        cy="28"
        rx="9"
        ry="3.6"
        transform="rotate(-22 34 28)"
        fill="#ffffff"
        opacity="0.4"
        stroke="none"
      />
      <g fill="#fff4dc" stroke="#d6a35c" strokeWidth="0.8">
        <ellipse cx="44" cy="26" rx="2.8" ry="1.6" transform="rotate(-15 44 26)" />
        <ellipse cx="56" cy="27" rx="2.8" ry="1.6" transform="rotate(20 56 27)" />
        <ellipse cx="65" cy="34" rx="2.8" ry="1.6" transform="rotate(35 65 34)" />
        <ellipse cx="48" cy="35" rx="2.8" ry="1.6" />
        <ellipse cx="30" cy="38" rx="2.8" ry="1.6" transform="rotate(-30 30 38)" />
      </g>
    </Art>
  );
}

export function CakeArt({ className }: ArtProps) {
  const id = useIds();
  return (
    <Art
      className={className}
      defs={
        <>
          <Grad
            id={id("plate")}
            stops={[
              [0, "#ffffff"],
              [1, "#e9ded2"],
            ]}
          />
          <Grad
            id={id("sponge")}
            stops={[
              [0, "#fff4dc"],
              [1, "#f1d29a"],
            ]}
          />
          <Grad
            id={id("icing")}
            stops={[
              [0, "#ffd6cc"],
              [1, "#f59a8a"],
            ]}
          />
          <Glow
            id={id("berry")}
            stops={[
              [0, "#ff7a62"],
              [0.6, "#e8482a"],
              [1, "#a92f17"],
            ]}
          />
        </>
      }
    >
      <ellipse cx="48" cy="80" rx="41" ry="8" fill={url(id("plate"))} />
      <ellipse cx="48" cy="77" rx="30" ry="4" fill="#33143a" opacity="0.1" stroke="none" />
      <path d="M16 46h64v31H16z" fill={url(id("sponge"))} />
      <path d="M16 55h64v4H16z" fill="#ffffff" stroke="none" />
      <path d="M16 59h64v6H16z" fill="#e8482a" stroke="none" />
      <path d="M16 65h64v3H16z" fill="#ffffff" stroke="none" />
      <path d="M16 46h64v31H16z" fill="none" />
      <path
        d="M14 46c0-8 9-15 20-17l30-6c10 2 18 11 18 23v3c-4 0-4 5-9 5s-5-5-10-5-5 5-10 5-5-5-10-5-5 5-10 5-6-5-15-4z"
        fill={url(id("icing"))}
      />
      <Shine d="M24 38c8-4 20-7 30-8" />
      <path d="M62 12c2-4 6-6 10-6" fill="none" stroke="#2f8a52" strokeWidth="2.4" />
      <path
        d="M53 22c0-6 5-10 11-10s11 4 11 10c0 7-6 13-11 13s-11-6-11-13z"
        fill={url(id("berry"))}
      />
      <path
        d="M57 15c3 1 5 0 7-3 2 3 4 4 7 3-2 3-4 4-7 4s-5-1-7-4z"
        fill="#3f9d66"
        stroke="#2a7444"
        strokeWidth="0.8"
      />
      <g fill="#ffe7a8" stroke="none">
        <circle cx="60" cy="23" r="0.9" />
        <circle cx="67" cy="23" r="0.9" />
        <circle cx="63" cy="28" r="0.9" />
        <circle cx="69" cy="28" r="0.9" />
        <circle cx="58" cy="28" r="0.9" />
      </g>
    </Art>
  );
}

export function GiftArt({ className }: ArtProps) {
  const id = useIds();
  return (
    <Art
      className={className}
      defs={
        <>
          <Grad
            id={id("box")}
            angle={0}
            stops={[
              [0, "#f06a47"],
              [0.6, "#d9472a"],
              [1, "#a92f17"],
            ]}
          />
          <Grad
            id={id("lid")}
            stops={[
              [0, "#f47a55"],
              [1, "#c93d20"],
            ]}
          />
          <Grad
            id={id("ribbon")}
            angle={0}
            stops={[
              [0, "#ffd66b"],
              [0.5, "#ffc53d"],
              [1, "#e0a017"],
            ]}
          />
        </>
      }
    >
      <Ground y={88} rx={30} />
      <path d="M18 43h60v39c0 2-2 4-4 4H22c-2 0-4-2-4-4z" fill={url(id("box"))} />
      <path d="M18 43h60v6H18z" fill="#33143a" opacity="0.18" stroke="none" />
      <path d="M13 30h70v14H13z" fill={url(id("lid"))} />
      <path d="M41 30h14v56H41z" fill={url(id("ribbon"))} />
      <path d="M48 29C36 28 24 22 27 14c4-9 18-1 21 15z" fill={url(id("ribbon"))} />
      <path d="M48 29c12-1 24-7 21-15-4-9-18-1-21 15z" fill={url(id("ribbon"))} />
      <Shine d="M17 33h20" width={2.4} />
      <Shine d="M23 50v28" width={2.6} />
    </Art>
  );
}

/** The sign on the counter that guests scan. */
export function SignArt({ className }: ArtProps) {
  const id = useIds();
  return (
    <Art
      className={className}
      defs={
        <>
          <Grad
            id={id("card")}
            stops={[
              [0, "#ffffff"],
              [1, "#f1e8de"],
            ]}
          />
          <Grad
            id={id("stand")}
            stops={[
              [0, "#5a2c62"],
              [1, "#2a0f30"],
            ]}
          />
        </>
      }
    >
      <Ground y={88} rx={30} />
      <path d="M30 74h36l9 13H21z" fill={url(id("stand"))} />
      <rect x="19" y="8" width="58" height="68" rx="8" fill={url(id("card"))} />
      <g fill="#33143a" stroke="none">
        <path
          d="M28 18h14v14H28zm4 4v6h6v-6zM54 18h14v14H54zm4 4v6h6v-6zM28 44h14v14H28zm4 4v6h6v-6z"
          fillRule="evenodd"
        />
        <path d="M46 20h4v8h-4zM46 34h8v5h-8zM58 37h10v5H58zM46 44h5v7h-5zM55 47h6v6h-6zM63 54h5v5h-5zM48 55h6v4h-6z" />
      </g>
      <path d="M34 67h28" fill="none" stroke="#e8482a" strokeWidth="5" />
      <Shine d="M24 14v20" width={2.4} />
    </Art>
  );
}

/** A rubber stamp, for adding a stamp to a card. */
export function StampToolArt({ className }: ArtProps) {
  const id = useIds();
  return (
    <Art
      className={className}
      defs={
        <>
          <Grad
            id={id("wood")}
            angle={0}
            stops={[
              [0, "#f6b768"],
              [0.5, "#e0893a"],
              [1, "#a85a1f"],
            ]}
          />
          <Glow
            id={id("knob")}
            stops={[
              [0, "#ff8a6c"],
              [0.55, "#e04a2b"],
              [1, "#9e2a11"],
            ]}
          />
          <Grad
            id={id("base")}
            stops={[
              [0, "#5a2c62"],
              [1, "#2a0f30"],
            ]}
          />
        </>
      }
    >
      <Ground y={89} rx={32} />
      <path d="M40 32h16l5 22H35z" fill={url(id("wood"))} />
      <circle cx="48" cy="22" r="15" fill={url(id("knob"))} />
      <ellipse
        cx="43"
        cy="16"
        rx="5"
        ry="3"
        transform="rotate(-30 43 16)"
        fill="#ffffff"
        opacity="0.45"
        stroke="none"
      />
      <rect x="18" y="54" width="60" height="16" rx="6" fill={url(id("base"))} />
      <Shine d="M24 58h30" width={2.4} />
      <path d="M24 70h48v6H24z" fill="#ffc53d" />
      <path d="M18 85h60" fill="none" stroke="#e8482a" strokeWidth="4" strokeDasharray="1 9" />
    </Art>
  );
}
