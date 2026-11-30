import { sql } from "drizzle-orm";
import { getConsentWording } from "@/config/consent";
import {
  CHOICE_CHANNELS,
  isMessageTopic,
  withChoice,
  type ChoiceChannel,
  type MessageChoices,
  type MessageTopic,
} from "@/config/message-topics";
import type { Viewer } from "./auth-viewer";
import { withContext, type DatabaseTransaction } from "./db";

// Live: a guest's messages for one restaurant they joined (migration 0043).
//
// SECURITY:
// - The guest comes from the server session (viewer.customerId), never from the browser.
// - Rows are read and written with the guest's own context. Row security on message_choice only lets a
//   guest touch their own memberships; set_my_marketing checks the same and records consent.
// - The restaurant is found by its address among the guest's own cards, so another guest's card can
//   never be reached by guessing an address.

function databaseUrl(): string {
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("DATABASE_URL is not configured.");
  return url;
}

export type LiveMessageSettings = {
  membershipId: string;
  restaurantName: string;
  restaurantSlug: string;
  sms: boolean;
  push: boolean;
  choices: MessageChoices;
};

type Outcome<T> = ({ ok: true } & T) | { ok: false; message: string };

const isGuest = (viewer: Viewer | null): viewer is Viewer & { customerId: string } =>
  !!viewer && viewer.role === "guest" && typeof viewer.customerId === "string";

async function findCard(transaction: DatabaseTransaction, customerId: string, slug: string) {
  const rows = await transaction.execute<{
    id: string;
    name: string;
    slug: string;
    marketing_sms: string;
    marketing_push: string;
  }>(sql`
    select m.id, r.name, r.slug, m.marketing_sms::text as marketing_sms,
           m.marketing_push::text as marketing_push
    from membership m
    join restaurant r on r.id = m.restaurant_id
    where m.customer_id = ${customerId} and r.slug = ${slug}
    limit 1
  `);
  return rows.rows[0] ?? null;
}

async function readChoices(transaction: DatabaseTransaction, membershipId: string) {
  const rows = await transaction.execute<{ topic: string; channel: string; allowed: boolean }>(sql`
    select topic::text as topic, channel, allowed from message_choice where membership_id = ${membershipId}
  `);
  let choices: MessageChoices = {};
  for (const row of rows.rows) {
    if (!isMessageTopic(row.topic)) continue;
    if (!(CHOICE_CHANNELS as readonly string[]).includes(row.channel)) continue;
    choices = withChoice(choices, row.topic, row.channel as ChoiceChannel, row.allowed);
  }
  return choices;
}

async function settingsFor(
  transaction: DatabaseTransaction,
  customerId: string,
  slug: string,
): Promise<LiveMessageSettings | null> {
  const card = await findCard(transaction, customerId, slug);
  if (!card) return null;
  return {
    membershipId: card.id,
    restaurantName: card.name,
    restaurantSlug: card.slug,
    sms: card.marketing_sms === "opted_in",
    push: card.marketing_push === "opted_in",
    choices: await readChoices(transaction, card.id),
  };
}

/** One restaurant's message settings for the signed-in guest. */
export async function loadMyMessageSettings(
  viewer: Viewer | null,
  slug: string,
): Promise<LiveMessageSettings | null> {
  if (!isGuest(viewer)) return null;
  return withContext(
    { databaseUrl: databaseUrl(), customerId: viewer.customerId, isOperator: false },
    (transaction) => settingsFor(transaction, viewer.customerId, slug),
  );
}

/** Say yes or no to one kind of message on one channel. A yes removes the stored no. */
export async function saveMyMessageChoice(
  viewer: Viewer | null,
  input: { slug: string; topic: MessageTopic; channel: ChoiceChannel; allowed: boolean },
): Promise<Outcome<{ settings: LiveMessageSettings }>> {
  if (!isGuest(viewer)) return { ok: false, message: "Sign in to choose your messages." };
  if (!isMessageTopic(input.topic) || !CHOICE_CHANNELS.includes(input.channel)) {
    return { ok: false, message: "Pick a kind of message and a channel." };
  }
  return withContext(
    { databaseUrl: databaseUrl(), customerId: viewer.customerId, isOperator: false },
    async (transaction) => {
      const card = await findCard(transaction, viewer.customerId, input.slug);
      if (!card) return { ok: false as const, message: "You haven't joined this place." };
      if (input.allowed) {
        await transaction.execute(sql`
          delete from message_choice
          where membership_id = ${card.id} and topic = ${input.topic}::message_topic
            and channel = ${input.channel}
        `);
      } else {
        await transaction.execute(sql`
          insert into message_choice (membership_id, topic, channel, allowed)
          values (${card.id}, ${input.topic}::message_topic, ${input.channel}, false)
          on conflict (membership_id, topic, channel)
          do update set allowed = false, updated_at = now()
        `);
      }
      const settings = await settingsFor(transaction, viewer.customerId, input.slug);
      return settings
        ? { ok: true as const, settings }
        : { ok: false as const, message: "You haven't joined this place." };
    },
  );
}

/** Turn SMS or push on or off for one place, with the consent words recorded. */
export async function saveMyChannel(
  viewer: Viewer | null,
  input: { slug: string; channel: "sms" | "push"; on: boolean },
): Promise<Outcome<{ settings: LiveMessageSettings }>> {
  if (!isGuest(viewer)) return { ok: false, message: "Sign in to choose your messages." };
  if (input.channel !== "sms" && input.channel !== "push") {
    return { ok: false, message: "Pick SMS or push." };
  }
  const purpose = input.channel === "sms" ? "marketing_sms" : "marketing_push";
  return withContext(
    { databaseUrl: databaseUrl(), customerId: viewer.customerId, isOperator: false },
    async (transaction) => {
      const card = await findCard(transaction, viewer.customerId, input.slug);
      if (!card) return { ok: false as const, message: "You haven't joined this place." };
      const wording = getConsentWording(purpose, card.name);
      await transaction.execute(sql`
        select set_my_marketing(
          ${card.id}::uuid, ${purpose}, ${input.on}, ${wording.version}, ${wording.text}
        )
      `);
      const settings = await settingsFor(transaction, viewer.customerId, input.slug);
      return settings
        ? { ok: true as const, settings }
        : { ok: false as const, message: "You haven't joined this place." };
    },
  );
}
