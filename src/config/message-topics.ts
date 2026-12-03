/**
 * The kinds of messages a restaurant can send, and the channels a guest can get them on.
 * Guests choose per restaurant: for example specials by email but not by SMS.
 * Everything is on until the guest switches it off. Shared by demo and live, browser safe.
 * The database keeps the same names (db/migrations/0043_message_choices_dev.sql).
 */

export const MESSAGE_TOPICS = ["specials", "promotions", "challenges", "rewards", "news"] as const;
export type MessageTopic = (typeof MESSAGE_TOPICS)[number];

export const CHOICE_CHANNELS = ["sms", "push", "email"] as const;
export type ChoiceChannel = (typeof CHOICE_CHANNELS)[number];

/** Old campaigns without a kind count as promotions. */
export const DEFAULT_TOPIC: MessageTopic = "promotions";

export const TOPIC_INFO: Record<MessageTopic, { label: string; text: string }> = {
  specials: { label: "Specials", text: "Deals only members can get." },
  promotions: { label: "Offers", text: 'Discounts and "we miss you" offers.' },
  challenges: { label: "Challenges", text: "New challenges and ones about to end." },
  rewards: { label: "Rewards", text: "A reward waiting for you, a birthday treat or a spin." },
  news: { label: "News", text: "A new menu, events and opening times." },
};

export const CHANNEL_LABEL: Record<ChoiceChannel, string> = {
  sms: "SMS",
  push: "Push",
  email: "Email",
};

/** Only the "no" answers are kept. A missing answer means yes. */
export type MessageChoices = Partial<Record<MessageTopic, Partial<Record<ChoiceChannel, boolean>>>>;

export function isMessageTopic(value: unknown): value is MessageTopic {
  return typeof value === "string" && (MESSAGE_TOPICS as readonly string[]).includes(value);
}

/** May this guest get this kind of message on this channel? */
export function messageAllowed(
  choices: MessageChoices | undefined,
  topic: MessageTopic | undefined,
  channel: ChoiceChannel,
): boolean {
  return choices?.[topic ?? DEFAULT_TOPIC]?.[channel] ?? true;
}

/** Record one answer. A yes is stored by removing the no, so the default stays "everything on". */
export function withChoice(
  choices: MessageChoices | undefined,
  topic: MessageTopic,
  channel: ChoiceChannel,
  allowed: boolean,
): MessageChoices {
  const next: MessageChoices = { ...choices };
  const row = { ...next[topic] };
  if (allowed) delete row[channel];
  else row[channel] = false;
  if (Object.keys(row).length === 0) delete next[topic];
  else next[topic] = row;
  return next;
}
