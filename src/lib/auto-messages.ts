// Automatic messages: the three kinds, their defaults and the plain words around them.
// Shared by the owner screen (live and demo) and the server. No database or network here.

export const AUTO_KINDS = ["miss_you", "birthday", "almost_reward"] as const;
export type AutoKind = (typeof AUTO_KINDS)[number];
export type AutoChannel = "push" | "sms" | "both";

export interface AutoMessageSettings {
  kind: AutoKind;
  enabled: boolean;
  channel: AutoChannel;
  body: string;
  /** We miss you: days since the last visit (14 to 90). */
  days: number;
  /** Almost at your reward: stamps left (1 to 3). */
  remaining: number;
}

export const MISS_YOU_DAY_CHOICES = [14, 21, 30, 45, 60, 90] as const;
export const ALMOST_REMAINING_CHOICES = [1, 2, 3] as const;
export const AUTO_BODY_MAX = 300;

export const AUTO_COPY: Record<AutoKind, { title: string; when: string; defaultBody: string }> = {
  miss_you: {
    title: "We miss you",
    when: "Goes to guests who have not visited for a while. Each guest gets it at most once every 60 days.",
    defaultBody: "Hi {first_name}, we miss you! Come and see us this week.",
  },
  birthday: {
    title: "Happy birthday",
    when: "Goes to guests on their birthday, if they gave it to us. Once a year.",
    defaultBody: "Happy birthday {first_name}! Come and celebrate with us this week.",
  },
  almost_reward: {
    title: "Almost at your reward",
    when: "Goes to guests who are close to a reward. Once between two visits.",
    defaultBody: "Hi {first_name}, you are almost at your reward. See you soon!",
  },
};

export const AUTO_CHANNEL_CHOICES: Array<{ channel: AutoChannel; label: string }> = [
  { channel: "push", label: "Push notification (free)" },
  { channel: "sms", label: "Text message (uses credit)" },
  { channel: "both", label: "Push first, then a text" },
];

export function defaultAutoMessage(kind: AutoKind): AutoMessageSettings {
  return { kind, enabled: false, channel: "push", body: AUTO_COPY[kind].defaultBody, days: 30, remaining: 1 };
}

/** Saved rows merged over the defaults, always in the same order. */
export function withAutoDefaults(saved: Partial<Record<AutoKind, AutoMessageSettings>>): AutoMessageSettings[] {
  return AUTO_KINDS.map((kind) => saved[kind] ?? defaultAutoMessage(kind));
}

/** A plain reason the settings cannot be saved, or null when they are fine. */
export function autoMessageProblem(settings: AutoMessageSettings): string | null {
  const body = settings.body.trim();
  if (body.length === 0) return "Write the message first.";
  if (body.length > AUTO_BODY_MAX) return `Keep the message under ${AUTO_BODY_MAX} characters.`;
  if (!(MISS_YOU_DAY_CHOICES as readonly number[]).includes(settings.days)) return "Pick how many days.";
  if (!(ALMOST_REMAINING_CHOICES as readonly number[]).includes(settings.remaining)) return "Pick how many stamps.";
  return null;
}
