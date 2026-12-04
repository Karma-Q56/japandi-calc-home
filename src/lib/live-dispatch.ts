// Pure rules for live sending (phase D16). No database or network access here, so these
// are unit tested directly. The server modules call these helpers.

import { STOP_FOOTER, inQuietHours, nextEightAm, renderBody } from "@/domain/campaigns";
import { countSegments, hasNonGsm7, sanitizeForGsm7 } from "@/lib/segments";
import type { SendOutcome } from "@/server/push/channel";

/** Words a guest can text to withdraw marketing consent. Matched on the whole message. */
const STOP_WORDS = new Set(["stop", "stopall", "unsubscribe", "cancel", "end", "quit"]);

/** True when a guest asks to stop texts from every restaurant ("STOP ALL", "stopall", "Stop all."). */
export function isStopAllReply(body: string): boolean {
  return body.replace(/\s+/gu, "").replace(/[.!]+$/u, "").toLowerCase() === "stopall";
}

/** The reply after STOP ALL. It never carries the STOP footer. */
export function stopAllConfirmation(): string {
  return "You are unsubscribed from every restaurant on Patron. You will not get any more marketing texts.";
}

/** True when an inbound SMS is an opt-out keyword (case, spacing and end punctuation ignored, so "Stop All." counts). */
export function isStopReply(body: string): boolean {
  const word = body.replace(/\s+/gu, "").replace(/[.!]+$/u, "").toLowerCase();
  return STOP_WORDS.has(word);
}

/** The one-line reply after a STOP. It never carries the STOP footer: the guest has just opted out. */
export function stopConfirmation(restaurantName: string): string {
  const name = restaurantName.trim() || "this restaurant";
  return `You are unsubscribed from ${name}. You will not get any more messages from them. Reply STOP ALL to stop texts from every restaurant.`;
}

/**
 * When a due message should go out. Messages due during quiet hours wait until 08:00 SAST.
 * Returns the epoch ms to send at, which is `now` when sending is allowed.
 */
export function sendAtOrDefer(nowMs: number): number {
  return inQuietHours(nowMs) ? nextEightAm(nowMs) : nowMs;
}

/** The body actually sent: the campaign copy plus the STOP footer, once. Always ends with the footer. */
export function withStopFooter(body: string): string {
  return body.trimEnd().endsWith(STOP_FOOTER.trim()) ? body : `${body}${STOP_FOOTER}`;
}

/** First word of the guest's name for "Hi {first_name}", or a friendly fallback when there is no name. */
export function firstNameOf(name: string | null | undefined): string {
  const first = (name ?? "").trim().split(/\s+/u)[0] ?? "";
  return first.length > 0 ? first : "friend";
}

/** Longest restaurant name put at the start of a text. Longer names are cut. */
export const SMS_NAME_MAX = 20;

/**
 * The restaurant name as it starts a text: plain characters only (a curly quote or emoji would make
 * the whole text cost more), at most SMS_NAME_MAX characters. Empty when nothing usable is left.
 */
export function smsName(restaurantName: string | null | undefined): string {
  const plain = sanitizeForGsm7(restaurantName ?? "").text;
  const kept = [...plain].filter((character) => !hasNonGsm7(character)).join("");
  return kept.replace(/\s+/gu, " ").trim().slice(0, SMS_NAME_MAX).trim();
}

/**
 * The text a guest receives: the restaurant's name first (every restaurant texts from the same
 * Patron number, so the guest must see who it is from), then the fill-ins, then the STOP line.
 */
export function guestMessage(
  template: string,
  name: string | null | undefined,
  restaurantName?: string | null,
): string {
  const text = renderBody(template, firstNameOf(name));
  const label = smsName(restaurantName);
  const named = label && !text.toLowerCase().startsWith(label.toLowerCase()) ? `${label}: ${text}` : text;
  return withStopFooter(named);
}

/** Message parts for a live campaign text, counted with the longest name and a long first name. */
export function liveTextSegments(template: string, sampleFirstName: string): number {
  return Math.max(1, countSegments(withStopFooter(`${"X".repeat(SMS_NAME_MAX)}: ${renderBody(template, sampleFirstName)}`)));
}

/** Retry rule: a message can be attempted again until it has used MAX_ATTEMPTS tries. */
export function canRetry(attempts: number, maxAttempts: number): boolean {
  return attempts < maxAttempts;
}

/** Normalise a South African mobile number to E.164 digits, or null when it is not usable. */
export function toE164(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, "");
  if (digits.length === 11 && digits.startsWith("27")) return `+${digits}`;
  if (digits.length === 10 && digits.startsWith("0")) return `+27${digits.slice(1)}`;
  return null;
}

/** What a push to one guest came to, after trying each of the guest's devices. */
export type PushVerdict = "delivered" | "retry" | "failed";

/**
 * One guest can have several devices. The push counts as delivered if any device took it.
 * If none did and at least one asked to be tried again, try the guest again later.
 * Otherwise (every device gone or refused) it failed for good.
 */
export function pushVerdict(outcomes: SendOutcome[]): PushVerdict {
  if (outcomes.includes("delivered")) return "delivered";
  if (outcomes.includes("retry")) return "retry";
  return "failed";
}

/** The push a guest sees: the restaurant's name on top, the offer under it, a tap opens their card. */
export function guestPush(
  template: string,
  name: string | null | undefined,
  restaurantName: string,
  slug: string,
): { title: string; body: string; url: string } {
  return {
    title: restaurantName.trim() || "Patron",
    body: renderBody(template, firstNameOf(name)),
    url: `/r/${slug}`,
  };
}
