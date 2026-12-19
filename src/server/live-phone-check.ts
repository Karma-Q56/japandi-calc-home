import { sql } from "drizzle-orm";
import type { Viewer } from "./auth-viewer";
import { withContext } from "./db";
import { getDataMode } from "./db/mode";
import { createBulkSmsFromEnv, type SmsProvider } from "./sms";

// A guest confirms their mobile number with a code by SMS (db/migrations/0054). reTable pays for
// the text on every plan; it never comes out of a restaurant's SMS credit. The welcome treat on
// each card waits for the number to be confirmed.
//
// The code is made here and only its HMAC (with PIN_PEPPER) reaches the database. The guest
// comes from the server session; the browser only sends the code they typed.

export const PHONE_CODE_MINUTES = 10;

type Result = { ok: true; message: string } | { ok: false; message: string };

const NOT_GUEST = "Log in with your guest login first.";

const START_MESSAGES: Record<string, string> = {
  already: "Your number is already confirmed.",
  wait: "We just sent a code. Wait a minute before asking for another one.",
  too_many: "That is a lot of codes for one day. Try again tomorrow.",
};

const CONFIRM_MESSAGES: Record<string, string> = {
  already: "Your number is already confirmed.",
  none: "Ask for a code first.",
  expired: "That code has run out. Ask for a new one.",
  wrong: "That code is not right. Check the text and try again.",
  locked: "Too many wrong tries. Ask for a new code.",
};

let providerForTests: SmsProvider | null = null;

/** Tests swap the SMS sender. */
export function setPhoneCheckSmsProvider(provider: SmsProvider | null) {
  providerForTests = provider;
}

function smsProvider(): SmsProvider {
  return providerForTests ?? createBulkSmsFromEnv(process.env);
}

/** A six digit code, every digit equally likely. */
export function randomPhoneCode(): string {
  const digits: string[] = [];
  while (digits.length < 6) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1));
    if (byte !== undefined && byte < 250) digits.push(String(byte % 10));
  }
  return digits.join("");
}

/** Only the code's digits count, so "123 456" works too. */
export function cleanPhoneCode(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  return digits.length === 6 ? digits : null;
}

export async function phoneCodeHash(customerId: string, code: string): Promise<string> {
  const pepper = process.env["PIN_PEPPER"] ?? "";
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(`phone-check:${pepper}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`${customerId}:${code}`));
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function phoneCodeText(code: string): string {
  return `Your reTable code is ${code}. It works for ${PHONE_CODE_MINUTES} minutes. Do not share it with anyone.`;
}

function guestContext(viewer: Viewer | null) {
  if (getDataMode() !== "live" || !viewer || viewer.role !== "guest" || !viewer.customerId) return null;
  const url = process.env["DATABASE_URL"];
  if (!url) return null;
  return { databaseUrl: url, customerId: viewer.customerId, isOperator: false };
}

/** Whether the signed-in guest has confirmed their number, and the treat waiting at this place. */
export async function phoneCheckState(
  viewer: Viewer | null,
  slug: string,
): Promise<{ checked: boolean; treat: string | null } | null> {
  const context = guestContext(viewer);
  if (!context) return null;
  const rows = await withContext(context, async (tx) =>
    tx.execute<{ checked: boolean; treat: string | null }>(sql`
      select c.phone_checked_at is not null as checked,
             (select r.welcome_treat from restaurant r where r.slug = ${slug} and r.status = 'active' limit 1) as treat
      from customer c
      where c.id = ${context.customerId}::uuid
    `),
  );
  const row = rows.rows[0];
  if (!row) return null;
  return { checked: row.checked === true, treat: row.treat ?? null };
}

/** Text the guest a new code. */
export async function sendPhoneCode(viewer: Viewer | null): Promise<Result> {
  const context = guestContext(viewer);
  if (!context) return { ok: false, message: NOT_GUEST };
  const code = randomPhoneCode();
  const hash = await phoneCodeHash(context.customerId, code);
  let phone: string | null = null;
  try {
    const rows = await withContext(context, async (tx) =>
      tx.execute<{ out_result: string; out_phone: string | null }>(sql`
        select out_result, out_phone from start_phone_check(${context.customerId}::uuid, ${hash})
      `),
    );
    const row = rows.rows[0];
    if (!row) return { ok: false, message: "We could not send a code. Try again." };
    if (row.out_result !== "send" || !row.out_phone) {
      return { ok: false, message: START_MESSAGES[row.out_result] ?? "We could not send a code. Try again." };
    }
    phone = row.out_phone;
  } catch {
    return { ok: false, message: "We could not send a code. Try again." };
  }
  try {
    await smsProvider().send({
      to: phone,
      body: phoneCodeText(code),
      reference: `phone-check:${context.customerId}`,
    });
  } catch (error) {
    console.error("Phone check text failed", error);
    return { ok: false, message: "We could not send the text right now. Try again in a minute." };
  }
  return { ok: true, message: `We sent a code to the number ending ${phone.slice(-3)}.` };
}

/** Check the code the guest typed. On success the welcome treats land on their cards. */
export async function confirmPhoneCode(viewer: Viewer | null, input: string): Promise<Result> {
  const context = guestContext(viewer);
  if (!context) return { ok: false, message: NOT_GUEST };
  const code = cleanPhoneCode(input);
  if (!code) return { ok: false, message: "The code is 6 numbers. Check the text and try again." };
  const hash = await phoneCodeHash(context.customerId, code);
  try {
    const rows = await withContext(context, async (tx) =>
      tx.execute<{ outcome: string }>(sql`
        select confirm_phone_check(${context.customerId}::uuid, ${hash}) as outcome
      `),
    );
    const outcome = rows.rows[0]?.outcome ?? "";
    if (outcome === "ok") return { ok: true, message: "Number confirmed." };
    return { ok: false, message: CONFIRM_MESSAGES[outcome] ?? "That code could not be checked. Try again." };
  } catch {
    return { ok: false, message: "That code could not be checked. Try again." };
  }
}
