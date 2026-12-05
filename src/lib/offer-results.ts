// What an offer (a sent campaign, or one automatic message over its days) did, in plain numbers.
// "Came back" means a real visit, not a bonus stamp, within 7 days after that guest's message.
// It shows timing, not proof that the message caused the visit, and the screens say so.

export const CAME_BACK_DAYS = 7;

export interface OfferResultInput {
  key: string;
  name: string;
  automatic: boolean;
  /** How many days it went out (1 for a normal campaign). */
  sends: number;
  lastSentAt: string;
  costCents: number;
  /** Guests it reached (sent or delivered). */
  reached: number;
  cameBack: number;
  codeUsed: number;
  /** The campaign's own id when there is exactly one, for a link to its results page. */
  campaignId: string | null;
}

export interface OfferResult extends OfferResultInput {
  /** Whole percent of reached guests who came back, or null when nobody was reached. */
  cameBackPercent: number | null;
  /** Cost per guest who came back, in cents, or null when nobody came back or it cost nothing. */
  costPerReturnCents: number | null;
  /** True while the last send is less than 7 days old, so more guests may still come back. */
  stillCounting: boolean;
}

export function offerResult(input: OfferResultInput, now = Date.now()): OfferResult {
  return {
    ...input,
    cameBackPercent: input.reached === 0 ? null : Math.round((input.cameBack / input.reached) * 100),
    costPerReturnCents: input.cameBack === 0 || input.costCents === 0 ? null : Math.round(input.costCents / input.cameBack),
    stillCounting: now - Date.parse(input.lastSentAt) < CAME_BACK_DAYS * 86_400_000,
  };
}

/** "9 of 40 (23%)", or "None yet" when nobody was reached. */
export function cameBackLine(result: Pick<OfferResult, "cameBack" | "reached" | "cameBackPercent">): string {
  if (result.reached === 0 || result.cameBackPercent === null) return "None yet";
  return `${result.cameBack} of ${result.reached} (${result.cameBackPercent}%)`;
}
