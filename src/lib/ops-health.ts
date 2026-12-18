// How reTable's console spots a restaurant that needs help, and plain words for its activity log.
// Pure functions: the numbers come from operator_restaurant_health (db/migrations/0050).

import { formatRandFromCents } from "@/lib/live-ops-restaurants";
import { planRules } from "@/config/plan-rules";
import type { PlatformOverview } from "@/server/live-ops-console";

const DAY = 86_400_000;

export interface RestaurantHealthInput {
  status: string;
  plan: string;
  createdAt: string;
  guests: number;
  visits30: number;
  visitsPrev30: number;
  lastVisitAt: string | null;
  campaigns30: number;
  autoRunning: number;
  smsAutomations: number;
  creditCents: number;
  subscriptionState: string | null;
  billingPaused: boolean;
  ownerLastSignIn: string | null;
}

export type HealthFlagKey =
  | "not_live"
  | "no_visits"
  | "visits_down"
  | "few_guests"
  | "no_marketing"
  | "payment"
  | "credit"
  | "owner_away";

export interface HealthFlag {
  key: HealthFlagKey;
  label: string;
  /** What reTable can do about it, in a few words. */
  hint: string;
  /** 2 is urgent, 1 is worth a look. */
  weight: 1 | 2;
}

export const LOW_CREDIT_CENTS = 2000;

/** The reasons this restaurant may need help. Closed restaurants have none. */
export function healthFlags(input: RestaurantHealthInput, now = Date.now()): HealthFlag[] {
  const flags: HealthFlag[] = [];
  if (input.status === "closed") return flags;
  const age = now - Date.parse(input.createdAt);
  const growth = planRules(input.plan).growthTools;

  if (input.status === "draft") {
    if (age > 7 * DAY) {
      flags.push({ key: "not_live", label: "Not live yet", hint: "Set up for over a week but never published. Help them finish.", weight: 2 });
    }
    return flags;
  }
  if (input.billingPaused || input.subscriptionState === "past_due") {
    flags.push({ key: "payment", label: "Payment overdue", hint: "The monthly payment did not go through.", weight: 2 });
  }
  if (input.status === "active") {
    const sinceVisit = input.lastVisitAt ? now - Date.parse(input.lastVisitAt) : age;
    if (sinceVisit > 14 * DAY && age > 14 * DAY) {
      flags.push({ key: "no_visits", label: "No visits in 14 days", hint: "Staff may have stopped stamping. Check in with them.", weight: 2 });
    } else if (input.visitsPrev30 >= 10 && input.visits30 < input.visitsPrev30 * 0.7) {
      const drop = Math.round((1 - input.visits30 / input.visitsPrev30) * 100);
      flags.push({ key: "visits_down", label: `Visits down ${drop}%`, hint: "Fewer visits than the 30 days before. Suggest an offer.", weight: 2 });
    }
    if (age > 30 * DAY && input.guests < 20) {
      flags.push({ key: "few_guests", label: "Few guests", hint: "Under 20 guests after a month. Is the QR code up at the till?", weight: 1 });
    }
    if (growth && age > 30 * DAY && input.campaigns30 === 0 && input.autoRunning === 0) {
      flags.push({ key: "no_marketing", label: "No offers in 30 days", hint: "Paying for Growth but sending nothing. Help them start.", weight: 1 });
    }
    if (input.creditCents < LOW_CREDIT_CENTS && input.smsAutomations > 0) {
      flags.push({ key: "credit", label: "Credit running low", hint: "Text automatic messages will stop when credit runs out.", weight: 1 });
    }
  }
  const sinceSignIn = input.ownerLastSignIn ? now - Date.parse(input.ownerLastSignIn) : age;
  if (sinceSignIn > 21 * DAY && age > 21 * DAY) {
    flags.push({ key: "owner_away", label: "Owner away 3 weeks", hint: "The owner has not signed in for over 3 weeks.", weight: 1 });
  }
  return flags;
}

/** Higher is more urgent. Used to sort the restaurants list. */
export function healthScore(flags: HealthFlag[]): number {
  return flags.reduce((sum, flag) => sum + flag.weight, 0);
}

/** "+12%" against the 30 days before, or a plain word when there is nothing to compare. */
export function changeAgainst(current: number, previous: number): string {
  if (previous === 0) return current === 0 ? "No change" : "New";
  const percent = Math.round(((current - previous) / previous) * 100);
  if (percent === 0) return "Same";
  return `${percent > 0 ? "+" : ""}${percent}%`;
}

const ACTIVITY_LABELS: Record<string, string> = {
  restaurant_created: "Restaurant created",
  restaurant_details_changed: "Changed the restaurant details",
  restaurant_status_changed: "Status changed",
  restaurant_plan_changed: "Plan changed",
  page_changed: "Changed the public page",
  design_changed: "Changed the card design",
  logo_removed: "Removed the logo",
  banner_updated: "Changed the page banner",
  banner_removed: "Removed the page banner",
  settings_changed: "Changed settings",
  spin_changed: "Changed the spin wheel",
  menu_item_created: "Added a menu item",
  menu_item_visibility: "Showed or hid a menu item",
  menu_section_created: "Added a menu section",
  campaign_approve: "Approved a campaign",
  campaign_approved: "Approved a campaign",
  campaign_cancel: "Cancelled a campaign",
  "campaign.redeemed": "A campaign code was used at the till",
  "special.redeemed": "A special was used at the till",
  auto_message_saved: "Saved an automatic message",
  auto_message_deleted: "Deleted an automatic message",
  auto_message_skipped: "An automatic message was skipped (not enough credit)",
  credit_added: "Credit added",
  topup_confirmed: "Top up confirmed",
  topup_rejected: "Top up refused",
  refund_recorded: "Refund recorded",
  payment_paid: "Payment received",
  subscription_renewed: "Monthly payment received",
  subscription_payment_failed: "Monthly payment failed",
  subscription_cancelled: "Monthly plan cancelled",
  subscription_set_by_operator: "Monthly plan changed by reTable",
  invoice_marked_paid: "Invoice paid",
  invoice_voided: "Invoice cancelled",
  low_credit_alert: "Low credit warning sent",
  location_added: "Added a branch",
  location_changed: "Changed a branch",
  location_deactivated: "Closed a branch",
  location_reactivated: "Reopened a branch",
  location_main_changed: "Changed the main branch",
  staff_branch_changed: "Moved a staff member to another branch",
  slug_changed: "Page address changed",
  growth_features_off: "Growth features switched off (moved to Starter)",
  feedback_received: "Sent feedback",
  idea_received: "Sent an idea",
  phone_reveal: "Viewed a guest's number",
  consent_withdrawn: "A guest stopped messages",
  birthday_added: "A guest added their birthday",
  support_started: "reTable's team started working in the account",
  support_ended: "reTable's team finished working in the account",
};

const ACTOR_LABELS: Record<string, string> = {
  owner: "Owner",
  staff: "Staff",
  operator: "reTable",
  system: "Automatic",
  customer: "Guest",
  support: "reTable's team",
};

/** Plain words for one activity log entry. Unknown actions are tidied, never shown raw. */
export function activityLabel(action: string): string {
  if (ACTIVITY_LABELS[action]) return ACTIVITY_LABELS[action];
  const words = action.replace(/[._]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function actorLabel(actorType: string): string {
  return ACTOR_LABELS[actorType] ?? "Someone";
}

/** Below this many credits on reTable's own BulkSMS account, the console warns. */
export const LOW_BULKSMS_CREDITS = 200;

type TodoInput = Pick<
  PlatformOverview,
  "pastDue" | "bulkSmsCredits" | "attempted7" | "failed7" | "pendingTopups" | "awaitingApproval" | "openInvoices" | "openInvoicesCents" | "openSupport"
>;

export type Todo = { key: string; text: string; href: string; urgent: boolean };

/** The jobs waiting for reTable's team, most urgent first. Empty when nothing is waiting. */
export function consoleTodos(overview: TodoInput): Todo[] {
  const todos: Todo[] = [];
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (overview.pastDue > 0) {
    todos.push({ key: "past-due", text: `${plural(overview.pastDue, "restaurant has", "restaurants have")} an overdue monthly payment`, href: "/ops/restaurants?show=help", urgent: true });
  }
  if (overview.bulkSmsCredits !== null && overview.bulkSmsCredits < LOW_BULKSMS_CREDITS) {
    todos.push({ key: "bulksms", text: `reTable's BulkSMS account has ${overview.bulkSmsCredits} credits left. Texts stop when it runs out.`, href: "/ops/outbox", urgent: true });
  }
  if (overview.attempted7 >= 20 && overview.failed7 / overview.attempted7 > 0.1) {
    todos.push({ key: "failures", text: `${Math.round((overview.failed7 / overview.attempted7) * 100)}% of messages failed in the last 7 days`, href: "/ops/outbox", urgent: true });
  }
  if (overview.pendingTopups > 0) {
    todos.push({ key: "topups", text: `${plural(overview.pendingTopups, "top up is", "top ups are")} waiting for you to check the payment`, href: "/ops/credit", urgent: false });
  }
  if (overview.awaitingApproval > 0) {
    todos.push({ key: "approval", text: `${plural(overview.awaitingApproval, "campaign is", "campaigns are")} waiting for approval`, href: "/ops/campaigns", urgent: false });
  }
  if (overview.openInvoices > 0) {
    todos.push({ key: "invoices", text: `${plural(overview.openInvoices, "invoice is", "invoices are")} not paid yet (${formatRandFromCents(overview.openInvoicesCents)})`, href: "/ops/credit", urgent: false });
  }
  if (overview.openSupport > 0) {
    todos.push({ key: "support", text: `${plural(overview.openSupport, "person from reTable is", "people from reTable are")} working inside a restaurant's account right now`, href: "/ops/restaurants", urgent: false });
  }
  return todos.sort((a, b) => Number(b.urgent) - Number(a.urgent));
}
