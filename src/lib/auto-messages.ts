// Automatic messages: what can trigger one, the ready-made starting points, and plain checks.
// Shared by the owner screen (live and demo) and the server. No database or network here.

export const AUTO_KINDS = ["miss_you", "birthday", "almost_reward", "welcome", "reward_waiting"] as const;
export type AutoKind = (typeof AUTO_KINDS)[number];
export type AutoChannel = "push" | "sms" | "both";

export interface AutoMessageSettings {
  /** Null until it is saved. */
  id: string | null;
  name: string;
  kind: AutoKind;
  enabled: boolean;
  channel: AutoChannel;
  body: string;
  /** Days: since the last visit (We miss you), since joining (Welcome), or since the reward (Reward waiting). */
  days: number;
  /** Almost at your reward: stamps left (1 to 3). */
  remaining: number;
}

/** Day choices for each trigger that waits a number of days. */
export const DAY_CHOICES: Partial<Record<AutoKind, readonly number[]>> = {
  miss_you: [14, 21, 30, 45, 60, 90],
  welcome: [1, 2, 3, 5, 7, 14],
  reward_waiting: [3, 7, 14, 21, 30],
};
export const ALMOST_REMAINING_CHOICES = [1, 2, 3] as const;
export const AUTO_BODY_MAX = 300;
export const AUTO_NAME_MAX = 60;

/** What starts each trigger, in plain words, for the trigger picker and each card. */
export const TRIGGERS: Record<AutoKind, { label: string; when: (settings: AutoMessageSettings) => string }> = {
  miss_you: {
    label: "A guest has not visited for a while",
    when: (s) => `Goes to guests who have not visited for ${s.days} days. Each guest gets it at most once every 60 days.`,
  },
  birthday: {
    label: "It is a guest's birthday",
    when: () => "Goes to guests on their birthday, if they gave it to us. Once a year.",
  },
  almost_reward: {
    label: "A guest is close to a reward",
    when: (s) =>
      `Goes to guests ${s.remaining} ${s.remaining === 1 ? "stamp" : "stamps"} or less from a reward. Once between two visits.`,
  },
  welcome: {
    label: "A guest joined a few days ago",
    when: (s) => `Goes to new guests ${s.days} ${s.days === 1 ? "day" : "days"} after they join. Once.`,
  },
  reward_waiting: {
    label: "A guest has a reward they have not used",
    when: (s) => `Goes to guests whose reward has waited ${s.days} days. Once per reward.`,
  },
};

/** Ready-made starting points. The owner can change every word. */
export const AUTO_PRESETS: AutoMessageSettings[] = [
  { id: null, name: "We miss you", kind: "miss_you", enabled: false, channel: "push", days: 30, remaining: 1, body: "Hi {first_name}, we miss you! Come and see us this week." },
  { id: null, name: "Happy birthday", kind: "birthday", enabled: false, channel: "push", days: 30, remaining: 1, body: "Happy birthday {first_name}! Come and celebrate with us this week." },
  { id: null, name: "Almost at your reward", kind: "almost_reward", enabled: false, channel: "push", days: 30, remaining: 1, body: "Hi {first_name}, you are almost at your reward. See you soon!" },
  { id: null, name: "Welcome", kind: "welcome", enabled: false, channel: "push", days: 3, remaining: 1, body: "Hi {first_name}, thanks for joining! Your next visit earns another stamp." },
  { id: null, name: "Your reward is waiting", kind: "reward_waiting", enabled: false, channel: "push", days: 7, remaining: 1, body: "Hi {first_name}, your reward is waiting for you. Come and enjoy it!" },
];

/** A blank message for "Start from scratch". */
export function blankAutoMessage(): AutoMessageSettings {
  return { id: null, name: "", kind: "miss_you", enabled: false, channel: "push", days: 30, remaining: 1, body: "" };
}

export const AUTO_CHANNEL_CHOICES: Array<{ channel: AutoChannel; label: string }> = [
  { channel: "push", label: "Push notification (free)" },
  { channel: "sms", label: "Text message (uses credit)" },
  { channel: "both", label: "Push first, then a text" },
];

/** When the trigger changes, keep the days inside that trigger's choices. */
export function withKind(settings: AutoMessageSettings, kind: AutoKind): AutoMessageSettings {
  const choices = DAY_CHOICES[kind];
  const days = choices && !choices.includes(settings.days) ? (AUTO_PRESETS.find((p) => p.kind === kind)?.days ?? choices[0]!) : settings.days;
  return { ...settings, kind, days };
}

/** A plain reason the settings cannot be saved, or null when they are fine. */
export function autoMessageProblem(settings: AutoMessageSettings): string | null {
  const name = settings.name.trim();
  const body = settings.body.trim();
  if (name.length === 0) return "Give it a name, so you can tell your messages apart.";
  if (name.length > AUTO_NAME_MAX) return `Keep the name under ${AUTO_NAME_MAX} characters.`;
  if (body.length === 0) return "Write the message first.";
  if (body.length > AUTO_BODY_MAX) return `Keep the message under ${AUTO_BODY_MAX} characters.`;
  if (!(AUTO_KINDS as readonly string[]).includes(settings.kind)) return "Pick when it goes out.";
  const choices = DAY_CHOICES[settings.kind];
  if (choices && !choices.includes(settings.days)) return "Pick how many days.";
  if (!(ALMOST_REMAINING_CHOICES as readonly number[]).includes(settings.remaining)) return "Pick how many stamps.";
  return null;
}

/** "2 of 3 running", or the Starter sentence. */
export function runningLine(running: number, allowed: number): string {
  if (allowed === 0) return "Automatic messages come with Growth and Done for you.";
  return `${running} of ${allowed} running on your plan.`;
}
