// BulkSMS.com adapter (https://www.bulksms.com/developer/json/v1/).
// Runs on Workers: uses fetch and WebCrypto-free string compare only.
//
// UNVERIFIED against a live account (see docs/decisions.md):
//  - exact status.type values beyond DELIVERED / FAILED / SENT / ACCEPTED
//  - whether an alphanumeric sender ID is accepted on the founder's account and routing group
//  - credit-to-rand conversion (BulkSMS reports creditCost in credits, not rand)

import type {
  SmsDeliveryEvent,
  SmsInboundEvent,
  SmsMessage,
  SmsProvider,
  SmsSendResult,
} from "./types";

export interface BulkSmsConfig {
  /** API token id (recommended) or account username. */
  tokenId: string;
  /** API token secret (or account password). Never log this. */
  tokenSecret: string;
  /** Shared secret appended to webhook URLs as ?secret=... (BulkSMS does not sign requests). */
  webhookSecret: string;
  /** Default sender, e.g. a registered alphanumeric ID or a dedicated number. */
  defaultFrom?: string;
  /** Rand per BulkSMS credit, used to estimate costCents. Omit to leave cost unknown. */
  randPerCredit?: number;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

interface BulkSmsMessage {
  id?: string;
  type?: string;
  from?: string;
  to?: string;
  body?: string;
  numberOfParts?: number;
  creditCost?: number;
  relatedSentMessageId?: string;
  submission?: { id?: string; date?: string };
  status?: { id?: string; type?: string; subtype?: string | null };
}

/** Constant-time string compare so the webhook secret cannot be guessed byte by byte. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function mapBulkSmsStatus(type: string | undefined): SmsDeliveryEvent["status"] | null {
  switch ((type ?? "").toUpperCase()) {
    case "DELIVERED":
      return "delivered";
    case "FAILED":
    case "REJECTED":
    case "UNDELIVERED":
      return "failed";
    case "SENT":
      return "sent";
    default:
      return null; // ACCEPTED, SCHEDULED and similar are not terminal; ignore them.
  }
}

function toE164Digits(value: string): string {
  // BulkSMS accepts and returns international numbers, with or without a leading +.
  const digits = value.replace(/[^\d]/g, "");
  return digits ? `+${digits}` : value;
}

async function readJsonArray(req: Request): Promise<BulkSmsMessage[]> {
  const raw: unknown = await req.json().catch(() => []);
  return Array.isArray(raw) ? (raw as BulkSmsMessage[]) : [];
}

export type BulkSmsWebhookScope = "SENT" | "RECEIVED";

interface BulkSmsWebhook {
  id?: number | string;
  name?: string;
  url?: string;
  triggerScope?: string;
  active?: boolean;
}

/** A setup call to BulkSMS failed. `reason` is the HTTP status, or no_secret when the webhook secret is missing. */
export class BulkSmsSetupError extends Error {
  constructor(readonly reason: number | "no_secret") {
    super(reason === "no_secret" ? "The SMS webhook secret is missing." : `BulkSMS answered with HTTP ${reason}`);
    this.name = "BulkSmsSetupError";
  }
}

/** A send BulkSMS refused. `detail` is BulkSMS's own reason, with long digit runs (numbers) removed. */
export class BulkSmsSendError extends Error {
  constructor(readonly status: number, readonly detail: string | null) {
    super(`BulkSMS send failed with HTTP ${status}`);
    this.name = "BulkSmsSendError";
  }
}

/** BulkSMS answers errors as {"title", "detail"}. Keep it short and never keep a phone number. */
async function problemDetail(response: Response): Promise<string | null> {
  const body = (await response.json().catch(() => null)) as { title?: unknown; detail?: unknown } | null;
  const text = [body?.title, body?.detail].filter((part): part is string => typeof part === "string" && part.trim() !== "").join(": ");
  if (!text) return null;
  return text.replace(/\+?\d[\d\s-]{5,}\d/g, "[number]").slice(0, 200);
}

/** A reference BulkSMS accepts: 1 to 20 letters or digits. */
export function bulkSmsReference(reference: string): string {
  const compact = reference.replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
  return compact.length > 0 ? compact : "patron";
}

/** Same address ignoring the query string, so an old secret still counts as ours. */
function sameAddress(a: string | undefined, b: string): boolean {
  if (!a) return false;
  try {
    const left = new URL(a);
    const right = new URL(b);
    return left.origin === right.origin && left.pathname === right.pathname
      && (left.searchParams.get("kind") ?? "") === (right.searchParams.get("kind") ?? "");
  } catch {
    return false;
  }
}

export class BulkSmsProvider implements SmsProvider {
  name = "bulksms";
  private readonly config: BulkSmsConfig;
  private readonly doFetch: typeof fetch;

  constructor(config: BulkSmsConfig) {
    this.config = config;
    // Call the global fetch through a wrapper: Cloudflare Workers refuses fetch called as a
    // method of another object ("Illegal invocation"), which broke every real send.
    this.doFetch = config.fetchImpl ?? ((input, init) => fetch(input, init));
  }

  private authHeader(): string {
    return `Basic ${btoa(`${this.config.tokenId}:${this.config.tokenSecret}`)}`;
  }

  async send(msg: SmsMessage): Promise<SmsSendResult> {
    const from = msg.from ?? this.config.defaultFrom;
    const payload = {
      to: msg.to.replace(/\s+/g, ""),
      body: msg.body,
      ...(from ? { from } : {}),
      // Our reference, shown in BulkSMS's reports. BulkSMS refuses more than 20 characters,
      // so keep letters and digits only and cut to 20. Delivery reports are matched by BulkSMS's own id.
      userSuppliedId: bulkSmsReference(msg.reference),
    };
    const response = await this.doFetch(`${this.config.baseUrl ?? "https://api.bulksms.com/v1"}/messages`, {
      method: "POST",
      headers: {
        Authorization: this.authHeader(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      // The message keeps the status only: the body may echo the number or message text.
      throw new BulkSmsSendError(response.status, await problemDetail(response));
    }
    const result: unknown = await response.json().catch(() => null);
    const first = (Array.isArray(result) ? result[0] : result) as BulkSmsMessage | undefined;
    if (!first?.id) throw new Error("BulkSMS send returned no message id");
    const credits = typeof first.creditCost === "number" ? first.creditCost : undefined;
    const { randPerCredit } = this.config;
    return {
      providerMessageId: first.id,
      ...(first.numberOfParts !== undefined ? { segments: first.numberOfParts } : {}),
      ...(credits !== undefined && randPerCredit !== undefined
        ? { costCents: Math.round(credits * randPerCredit * 100) }
        : {}),
    };
  }

  private async api(path: string, init?: { method: string; body?: unknown }): Promise<Response> {
    return this.doFetch(`${this.config.baseUrl ?? "https://api.bulksms.com/v1"}${path}`, {
      method: init?.method ?? "GET",
      headers: {
        Authorization: this.authHeader(),
        ...(init?.body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(init?.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    });
  }

  /** The credit left on the BulkSMS account, or throws BulkSmsSetupError. */
  async creditBalance(): Promise<number> {
    const response = await this.api("/profile");
    if (!response.ok) throw new BulkSmsSetupError(response.status);
    const profile = (await response.json().catch(() => null)) as { credits?: { balance?: number } } | null;
    return typeof profile?.credits?.balance === "number" ? profile.credits.balance : 0;
  }

  /** The two report addresses BulkSMS should call: delivery reports and guests' replies. */
  webhookTargets(origin: string): { scope: BulkSmsWebhookScope; name: string; url: string }[] {
    if (!this.config.webhookSecret) throw new BulkSmsSetupError("no_secret");
    const base = `${origin.replace(/\/$/, "")}/api/webhooks/sms/bulksms`;
    const secret = encodeURIComponent(this.config.webhookSecret);
    return [
      { scope: "SENT", name: "reTable delivery reports", url: `${base}?secret=${secret}` },
      { scope: "RECEIVED", name: "reTable replies", url: `${base}?kind=inbound&secret=${secret}` },
    ];
  }

  private async listWebhooks(): Promise<BulkSmsWebhook[]> {
    const response = await this.api("/webhooks");
    if (!response.ok) throw new BulkSmsSetupError(response.status);
    const raw: unknown = await response.json().catch(() => []);
    return Array.isArray(raw) ? (raw as BulkSmsWebhook[]) : [];
  }

  /** Whether each report address is already set up and switched on in BulkSMS. */
  async webhookStatus(origin: string): Promise<Record<BulkSmsWebhookScope, boolean>> {
    const hooks = await this.listWebhooks();
    const status: Record<BulkSmsWebhookScope, boolean> = { SENT: false, RECEIVED: false };
    for (const target of this.webhookTargets(origin)) {
      status[target.scope] = hooks.some(
        (hook) => hook.active !== false && hook.triggerScope === target.scope && hook.url === target.url,
      );
    }
    return status;
  }

  /**
   * Set up both report addresses in BulkSMS. Safe to run again: an address that is already right
   * is kept, one of ours with an old secret or switched off is updated, and anything else is left alone.
   */
  async connectWebhooks(origin: string): Promise<{ created: number; updated: number; kept: number }> {
    const hooks = await this.listWebhooks();
    const result = { created: 0, updated: 0, kept: 0 };
    for (const target of this.webhookTargets(origin)) {
      const ours = hooks.find(
        (hook) => hook.triggerScope === target.scope && sameAddress(hook.url, target.url),
      );
      if (ours && ours.url === target.url && ours.active !== false) {
        result.kept += 1;
        continue;
      }
      const body = { name: target.name, url: target.url, triggerScope: target.scope, active: true };
      const response = ours?.id !== undefined
        ? await this.api(`/webhooks/${ours.id}`, { method: "POST", body })
        : await this.api("/webhooks", { method: "POST", body });
      if (!response.ok) throw new BulkSmsSetupError(response.status);
      if (ours) result.updated += 1;
      else result.created += 1;
    }
    return result;
  }

  async verifyWebhook(req: Request): Promise<boolean> {
    const secret = new URL(req.url).searchParams.get("secret") ?? "";
    return this.config.webhookSecret.length > 0 && safeEqual(secret, this.config.webhookSecret);
  }

  async parseDeliveryWebhook(req: Request): Promise<SmsDeliveryEvent[]> {
    const items = await readJsonArray(req);
    const events: SmsDeliveryEvent[] = [];
    for (const item of items) {
      if (!item.id) continue;
      const status = mapBulkSmsStatus(item.status?.type);
      if (!status) continue;
      const at = item.submission?.date ? new Date(item.submission.date) : new Date();
      events.push({
        providerMessageId: item.id,
        status,
        ...(status === "failed" && item.status?.id ? { errorCode: item.status.id } : {}),
        at: Number.isNaN(at.getTime()) ? new Date() : at,
      });
    }
    return events;
  }

  async parseInboundWebhook(req: Request): Promise<SmsInboundEvent[]> {
    const items = await readJsonArray(req);
    const events: SmsInboundEvent[] = [];
    for (const item of items) {
      if ((item.type ?? "").toUpperCase() !== "RECEIVED" || !item.from) continue;
      const at = item.submission?.date ? new Date(item.submission.date) : new Date();
      events.push({
        from: toE164Digits(item.from),
        body: item.body ?? "",
        at: Number.isNaN(at.getTime()) ? new Date() : at,
      });
    }
    return events;
  }
}
