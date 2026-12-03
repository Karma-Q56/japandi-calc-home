// The words printed on a restaurant's QR signs. Owners may change them; empty means our wording.

export type QrWords = { heading: string; line: string; small: string };

export const QR_WORD_LIMITS: Record<keyof QrWords, number> = { heading: 40, line: 90, small: 40 };

export function defaultQrWords(input: { rewardDescription: string; stampsRequired: number }): QrWords {
  return {
    heading: "Join our regulars.",
    line: `Scan to collect stamps and enjoy ${input.rewardDescription.toLowerCase()}.`,
    small: `${input.stampsRequired} stamps, no app needed`,
  };
}

const key = (slug: string) => `patron.qr-words.${slug}`;

/** The owner's own words for this restaurant on this device, or null. Never throws. */
export function readQrWords(slug: string): Partial<QrWords> | null {
  try {
    const raw = window.localStorage.getItem(key(slug));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const words: Partial<QrWords> = {};
    for (const field of Object.keys(QR_WORD_LIMITS) as (keyof QrWords)[]) {
      const value = parsed[field];
      if (typeof value === "string") words[field] = value.slice(0, QR_WORD_LIMITS[field]);
    }
    return words;
  } catch {
    return null;
  }
}

export function saveQrWords(slug: string, words: QrWords | null): void {
  try {
    if (words) window.localStorage.setItem(key(slug), JSON.stringify(words));
    else window.localStorage.removeItem(key(slug));
  } catch {
    // Private windows can refuse storage. The words still print this time.
  }
}

/** What to print: the owner's words where filled in, our wording where left empty. */
export function wordsToPrint(own: Partial<QrWords> | null, fallback: QrWords): QrWords {
  const pick = (field: keyof QrWords) => {
    const value = own?.[field]?.trim();
    return value ? value : fallback[field];
  };
  return { heading: pick("heading"), line: pick("line"), small: pick("small") };
}
