import { sql } from "drizzle-orm";
import type { Viewer } from "./auth-viewer";
import { withContext } from "./db";
import { getDataMode, requireDatabaseUrl } from "./db/mode";
import { createBulkSmsFromEnv } from "./sms";
import { BulkSmsSendError, BulkSmsSetupError, type BulkSmsProvider } from "./sms/BulkSmsProvider";
import { isValidSAMobile, normalizePhone } from "@/lib/phone";

// SMS setup for reTable's own console: is BulkSMS connected, how much credit is left,
// connect the delivery reports and replies, and send a test text. Operators only.

type Failure = { ok: false; message: string };

export type SmsSetupStatus =
  | { ok: true; configured: false }
  | {
      ok: true;
      configured: true;
      credits: number;
      deliveryReports: boolean;
      replies: boolean;
      sender: string | null;
    };

const TEST_TEXTS_PER_HOUR = 5;

function refuse(viewer: Viewer | null): Failure | null {
  if (!viewer || viewer.role !== "operator") return { ok: false, message: "Only reTable's team can do this." };
  if (getDataMode() !== "live") return { ok: false, message: "SMS setup only works on the live app." };
  return null;
}

function provider(): BulkSmsProvider | null {
  try {
    return createBulkSmsFromEnv(process.env);
  } catch {
    return null;
  }
}

/** Plain words for a failed BulkSMS setup call. */
export function setupFailure(error: unknown): Failure {
  if (error instanceof BulkSmsSetupError) {
    if (error.reason === "no_secret") {
      return { ok: false, message: "The SMS link secret is missing. Run the deploy again, then try once more." };
    }
    if (error.reason === 401 || error.reason === 403) {
      return {
        ok: false,
        message: "BulkSMS did not accept the keys. Check BULKSMS_TOKEN_ID and BULKSMS_TOKEN_SECRET in GitHub, then deploy again.",
      };
    }
    return { ok: false, message: `BulkSMS said no (code ${error.reason}). Try again in a minute.` };
  }
  return { ok: false, message: "Could not reach BulkSMS. Try again in a minute." };
}

/** Where this app lives, so BulkSMS knows where to send reports. */
export function appOrigin(requestOrigin: string | null): string | null {
  const configured = process.env["BETTER_AUTH_URL"]?.trim();
  if (configured && /^https?:\/\//.test(configured)) return configured.replace(/\/$/, "");
  return requestOrigin;
}

export async function getSmsSetup(viewer: Viewer | null, origin: string | null): Promise<SmsSetupStatus | Failure> {
  const refused = refuse(viewer);
  if (refused) return refused;
  const sms = provider();
  if (!sms) return { ok: true, configured: false };
  const where = appOrigin(origin);
  if (!where) return { ok: false, message: "Could not work out this app's address." };
  try {
    const [credits, hooks] = await Promise.all([sms.creditBalance(), sms.webhookStatus(where)]);
    return {
      ok: true,
      configured: true,
      credits,
      deliveryReports: hooks.SENT,
      replies: hooks.RECEIVED,
      sender: process.env["SMS_DEFAULT_SENDER"]?.trim() || null,
    };
  } catch (error) {
    return setupFailure(error);
  }
}

export async function connectSms(
  viewer: Viewer | null,
  origin: string | null,
): Promise<{ ok: true; message: string } | Failure> {
  const refused = refuse(viewer);
  if (refused) return refused;
  const sms = provider();
  if (!sms) return { ok: false, message: "Add the BulkSMS keys in GitHub and deploy first." };
  const where = appOrigin(origin);
  if (!where) return { ok: false, message: "Could not work out this app's address." };
  try {
    const result = await sms.connectWebhooks(where);
    const changed = result.created + result.updated;
    return {
      ok: true,
      message: changed === 0 ? "Already connected. Nothing to change." : "Connected. BulkSMS will now send us delivery reports and replies.",
    };
  } catch (error) {
    return setupFailure(error);
  }
}

/** Count one test text for this operator. Five an hour, so a mistake cannot drain the credit. */
async function takeTestTry(userId: string): Promise<boolean> {
  return withContext({ databaseUrl: requireDatabaseUrl(), isOperator: true }, async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`sms-test:${userId}`}))`);
    const hits = await tx.execute<{ n: number | string }>(sql`
      select count(*)::int as n from rate_limit_hit
      where bucket = 'sms-test' and key = ${userId} and created_at > now() - interval '1 hour'
    `);
    if (Number(hits.rows[0]?.n ?? 0) >= TEST_TEXTS_PER_HOUR) return false;
    await tx.execute(sql`insert into rate_limit_hit (bucket, key) values ('sms-test', ${userId})`);
    return true;
  });
}

/** Plain words for a refused test send, with BulkSMS's own reason so we can fix it. */
export function testSendFailure(error: unknown): string {
  if (!(error instanceof BulkSmsSendError)) return "Could not reach BulkSMS. Try again in a minute.";
  const reason = error.detail ? ` BulkSMS said: "${error.detail}".` : "";
  if (error.status === 401) return `BulkSMS did not accept the keys (code 401).${reason}`;
  return `BulkSMS did not send it (code ${error.status}).${reason}`;
}

/** Remove this operator's latest test try, after BulkSMS refused the text. */
async function giveBackTestTry(userId: string): Promise<void> {
  await withContext({ databaseUrl: requireDatabaseUrl(), isOperator: true }, async (tx) => {
    await tx.execute(sql`
      delete from rate_limit_hit
      where ctid = (
        select ctid from rate_limit_hit
        where bucket = 'sms-test' and key = ${userId}
        order by created_at desc
        limit 1
      )
    `);
  });
}

export const TEST_SMS_BODY = "reTable test message: SMS is working. You do not need to reply.";

export async function sendTestSms(
  viewer: Viewer | null,
  phone: string,
): Promise<{ ok: true; message: string } | Failure> {
  const refused = refuse(viewer);
  if (refused || !viewer) return refused ?? { ok: false, message: "Sign in again." };
  const to = normalizePhone(phone);
  if (!to || !isValidSAMobile(to)) return { ok: false, message: "Type a South African cellphone number, like 082 123 4567." };
  const sms = provider();
  if (!sms) return { ok: false, message: "Add the BulkSMS keys in GitHub and deploy first." };
  if (!(await takeTestTry(viewer.userId))) {
    return { ok: false, message: "That is 5 test texts this hour. Try again later." };
  }
  try {
    await sms.send({ to, body: TEST_SMS_BODY, reference: `test-${crypto.randomUUID()}` });
    return { ok: true, message: "Sent. It should arrive within a minute." };
  } catch (error) {
    // A text that never went out costs nothing, so give the try back.
    await giveBackTestTry(viewer.userId).catch(() => undefined);
    return { ok: false, message: testSendFailure(error) };
  }
}
