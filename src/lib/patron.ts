import { siteDetails } from "@/config/site-details";
import { commercial, sitePlans } from "@/data/pricing";

export const brand = { name: 'reTable', location: siteDetails.location.split(',')[0] ?? 'Johannesburg' };

// Kept for older imports. The source of truth is src/config/site-details.ts.
export const contact = { whatsappNumber: siteDetails.whatsappNumber };

// Prices shown on the website live in src/data/pricing.ts.
export { commercial };
export const plans = sitePlans;

/** The contact form with this plan already picked. */
/** Owners sign themselves up for Free, Starter and Growth (every restaurant starts on Free and moves up on the Billing page). The done-for-you plan starts with a talk. */
export function planLink(name: string) {
  if (name === "Free" || name === "Starter" || name === "Growth") return `/signup?as=owner&plan=${encodeURIComponent(name)}`;
  return `/contact?kind=owner&plan=${encodeURIComponent(name)}#visit`;
}

/** The monthly fees the repeat-visit planner offers. */
export const plannerPlans = sitePlans.map((plan) => ({ name: plan.name, fee: plan.price }));

export const plannerDefaults = { spend: 160, visits: 250, lift: 3, margin: 35, plan: 'Growth' as const };

export const WEEKS_PER_MONTH = 4.333;

export function estimateRegulars(spend: number, guests: number, returningPercent: number) {
  const visits = guests * (returningPercent / 100) * 4.33;
  const revenue = visits * spend;
  return { monthlyVisits: Math.round(visits), monthlyRevenue: Math.round(revenue), annualRevenue: Math.round(revenue * 12) };
}

export function planRepeatVisits(input: { spend: number; visits: number; lift: number; margin: number; fee: number }) {
  const { spend, visits, lift, margin, fee } = input;
  const extraPerWeek = visits * (lift / 100);
  const extraPerMonth = extraPerWeek * WEEKS_PER_MONTH;
  const sales = extraPerMonth * spend;
  const contribution = sales * (margin / 100);
  const afterFee = contribution - fee;
  const perVisitContribution = spend * (margin / 100);
  const breakEvenPerWeek = perVisitContribution > 0 ? fee / perVisitContribution / WEEKS_PER_MONTH : null;
  return { extraPerWeek, extraPerMonth, sales, contribution, afterFee, breakEvenPerWeek };
}

/** South African rand, comma thousands: R1,299. Negative shown as −R620. */
export function rand(value: number) {
  const rounded = Math.round(Math.abs(value));
  const text = `R${rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  return value < 0 && rounded > 0 ? `−${text}` : text;
}

export function whatsappLink(message: string) {
  const base = `https://wa.me/${siteDetails.whatsappNumber}`;
  return `${base}?text=${encodeURIComponent(message)}`;
}
