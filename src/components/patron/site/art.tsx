import type { ReactNode } from "react";

/**
 * Patron's own food drawings, made in code so they stay sharp at every size.
 * They are decoration only: the words beside them always say the same thing.
 * Colours come from the website tokens in marketing.css.
 */

function Art({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <svg
      className={`mk-art ${className}`.trim()}
      viewBox="0 0 96 96"
      aria-hidden="true"
      focusable="false"
    >
      <g className="mk-art-lines">{children}</g>
    </svg>
  );
}

type ArtProps = { className?: string | undefined };

export function CoffeeArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path d="M36 28c-7-7 7-10 0-19M54 28c-7-7 7-10 0-19" fill="none" />
      <ellipse className="f-white" cx="45" cy="78" rx="35" ry="9" />
      <path d="M69 47c17-3 18 22-3 20" fill="none" strokeWidth="6" />
      <path className="f-tomato" d="M17 43h56v8c0 17-12 27-28 27S17 68 17 51z" />
      <ellipse className="f-coffee" cx="45" cy="43" rx="28" ry="8" />
      <path
        className="f-cream"
        d="M45 48c-9-4-13-8-8-10 3-1 6 0 8 2 2-2 5-3 8-2 5 2 1 6-8 10z"
        strokeWidth="1.5"
      />
    </Art>
  );
}

export function CroissantArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path className="f-crust" d="M22 55C13 57 7 65 10 76c8-1 15-5 21-11z" />
      <path className="f-crust" d="M74 55c9 2 15 10 12 21-8-1-15-5-21-11z" />
      <path className="f-gold" d="M36 31c-12 2-22 12-25 27l18 11 12-31z" />
      <path className="f-gold" d="M60 31c12 2 22 12 25 27L67 69 55 38z" />
      <path className="f-bake" d="M35 31c7-8 19-8 26 0l8 36c-12 10-30 10-42 0z" />
      <path d="M40 40c5-3 11-3 16 0M37 53c7-3 15-3 22 0" fill="none" strokeWidth="2" />
    </Art>
  );
}

export function BowlArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path d="M62 40 84 10M70 42 90 18" fill="none" strokeWidth="4" />
      <path d="M28 26c-5-5 5-8 0-14M44 24c-5-5 5-8 0-14" fill="none" />
      <path className="f-gold" d="M16 49c1-13 15-18 25-12 7-11 28-10 31 3 7 0 11 4 11 9z" />
      <ellipse className="f-leaf" cx="33" cy="42" rx="8" ry="4" transform="rotate(-24 33 42)" />
      <circle className="f-tomato" cx="52" cy="40" r="5" />
      <ellipse className="f-leaf" cx="67" cy="43" rx="7" ry="3.5" transform="rotate(22 67 43)" />
      <path className="f-tomato" d="M10 49h76c0 19-17 32-38 32S10 68 10 49z" />
      <path d="M22 62c14 7 38 7 52 0" fill="none" className="s-cream" />
      <path className="f-plum" d="M34 81h28l-3 7H37z" />
    </Art>
  );
}

export function BurgerArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path className="f-bake" d="M14 44c0-20 15-28 34-28s34 8 34 28z" />
      <g className="f-cream" strokeWidth="1.5">
        <ellipse cx="34" cy="28" rx="3.5" ry="2" transform="rotate(-25 34 28)" />
        <ellipse cx="50" cy="24" rx="3.5" ry="2" />
        <ellipse cx="65" cy="31" rx="3.5" ry="2" transform="rotate(28 65 31)" />
      </g>
      <path className="f-coffee" d="M14 55h68v8c0 3-2 5-5 5H19c-3 0-5-2-5-5z" />
      <path
        className="f-leaf"
        d="M11 46h74v6c-5 0-5 7-12 7s-6-7-13-7-6 7-13 7-6-7-13-7-6 5-12 5c-4 0-7-3-11-5z"
      />
      <path className="f-gold" d="M24 51h48L60 65 50 53z" />
      <path className="f-bake" d="M15 68h66c0 9-7 13-16 13H31c-9 0-16-4-16-13z" />
    </Art>
  );
}

export function CakeArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <ellipse className="f-white" cx="48" cy="80" rx="41" ry="8" />
      <path className="f-cream" d="M16 47h64v30H16z" />
      <path className="f-tomato" d="M16 58h64v8H16z" />
      <path
        className="f-blush"
        d="M16 47 62 25c12 3 18 11 18 22v4c-4 0-4 5-9 5s-5-5-10-5-5 5-10 5-5-5-10-5-5 5-10 5-6-5-15-4z"
      />
      <path d="M62 17c1-6 5-9 10-10" fill="none" />
      <circle className="f-tomato" cx="61" cy="24" r="8" />
    </Art>
  );
}

export function GiftArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path className="f-tomato" d="M18 42h60v40c0 2-2 4-4 4H22c-2 0-4-2-4-4z" />
      <path className="f-tomato" d="M13 30h70v14H13z" />
      <path className="f-gold" d="M41 30h14v56H41z" />
      <path className="f-gold" d="M48 29C36 28 24 22 27 14c4-9 18-1 21 15z" />
      <path className="f-gold" d="M48 29c12-1 24-7 21-15-4-9-18-1-21 15z" />
    </Art>
  );
}

/** The sign on the counter that guests scan. */
export function SignArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path className="f-plum" d="M30 74h36l9 13H21z" />
      <rect className="f-white" x="19" y="8" width="58" height="68" rx="8" />
      <g className="f-plum" stroke="none">
        <path
          d="M28 18h14v14H28zm4 4v6h6v-6zM54 18h14v14H54zm4 4v6h6v-6zM28 44h14v14H28zm4 4v6h6v-6z"
          fillRule="evenodd"
        />
        <path d="M46 20h4v8h-4zM46 34h8v5h-8zM58 37h10v5H58zM46 44h5v7h-5zM55 47h6v6h-6zM63 54h5v5h-5zM48 55h6v4h-6z" />
      </g>
      <path className="s-tomato" d="M34 67h28" fill="none" strokeWidth="5" />
    </Art>
  );
}

/** A rubber stamp, for adding a stamp to a card. */
export function StampToolArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <path className="f-bake" d="M40 32h16l5 22H35z" />
      <circle className="f-tomato" cx="48" cy="22" r="15" />
      <rect className="f-plum" x="18" y="54" width="60" height="16" rx="6" />
      <path className="f-gold" d="M24 70h48v6H24z" />
      <path className="s-tomato" d="M18 87h60" fill="none" strokeWidth="5" strokeDasharray="1 9" />
    </Art>
  );
}
