import { createFileRoute, redirect } from "@tanstack/react-router";
import { freePlan, sitePlans } from "@/data/pricing";
import { useState } from "react";
import { demoRepo } from "@/data/repo";
import { requireRole } from "@/data/session";
import { Badge, EmptyState, FormField, PageHeader, StatCard, StatGrid } from "@/components/patron/dash";
import { getDataModeFn } from "@/server/live";
import { getBillingFn, startPaymentFn } from "@/server/live-billing-fns";
import type { LiveBilling } from "@/server/live-billing";
import { planBilling } from "@/config/plans";
import {
  FAILED_PAYMENT_RULES,
  invoiceStatusLabel,
  monthlyPaymentLine,
  paymentStatusLabel,
  randsToCentsOrNull,
} from "@/lib/live-billing";
import { DemoBilling } from "@/components/patron/DemoBilling";
import { formatRand } from "@/lib/live-campaigns";

export const Route = createFileRoute("/app/billing")({
  beforeLoad: async () => {
    const { mode } = await getDataModeFn();
    if (mode === "live") return;
    if (!requireRole("owner", "manager")(demoRepo.read().session)) throw redirect({ to: "/login" });
  },
  loader: async () => {
    const { mode } = await getDataModeFn();
    if (mode !== "live") return { mode, live: null };
    return { mode, live: await getBillingFn() };
  },
  component: BillingPage,
});

function BillingPage() {
  const data = Route.useLoaderData();
  if (data.mode === "live") return <LiveBillingPage billing={data.live} />;
  return <DemoBilling />;
}

function LiveBillingPage({ billing }: { billing: LiveBilling | null }) {
  const [topup, setTopup] = useState("500");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  if (!billing) {
    return (
      <main className="demo-hub page-width">
        <PageHeader eyebrow="Owner" title="Plan and billing" intro="We could not load your billing details." />
      </main>
    );
  }

  const planLimit = billing.maxLocations;
  const freeSms = planBilling[billing.planName]?.includedSmsCredit ?? 0;
  const monthly = billing.monthlyCents === null ? "Set by reTable" : formatRand(billing.monthlyCents);
  // Only Starter and Growth are paid online, and only until a monthly payment exists.
  // Done for you is invoiced. A running monthly payment is changed by reTable, never by paying twice.
  const payOnline = billing.planCode === "starter" || billing.planCode === "managed";
  const onlinePlans = ["Starter", "Growth"] as const;

  const send = async (request: { kind: "topup"; topupCents: number } | { kind: "subscription"; planName: "Starter" | "Growth" }) => {
    setBusy(true);
    setNotice("");
    const result = await startPaymentFn({ data: request });
    setBusy(false);
    if (!result.ok) {
      setNotice(result.message);
      return;
    }
    const form = document.createElement("form");
    form.method = "POST";
    form.action = result.url;
    for (const [name, value] of result.fields) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = value;
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
  };

  const topupCents = randsToCentsOrNull(Number(topup));

  return (
    <main className="demo-hub page-width">
      <PageHeader
        eyebrow="Owner"
        title="Plan and billing"
        intro="Your plan, what it includes, and your payments and invoices."
      />

      <StatGrid>
        <StatCard label="Current plan" value={billing.planName} />
        <StatCard label="Monthly price" value={monthly} />
        <StatCard label="SMS credit balance" value={formatRand(billing.creditBalanceCents)} />
        <StatCard label="Locations used" value={`${billing.activeLocations} of ${planLimit}`} />
      </StatGrid>

      {billing.paymentsOn || billing.subscription ? (
        <section className="builder-panel">
          <h2>Monthly payment</h2>
          <p>{monthlyPaymentLine(billing.subscription, billing.campaignsPaused)}</p>
        </section>
      ) : null}

      <section className="builder-panel">
        <h2>What your plan includes</h2>
        <ul>
          {(billing.planName === "Free" ? [...freePlan.features] : sitePlans.find((plan) => plan.name === billing.planName)?.highlights ?? [
            `Up to ${planLimit} location${planLimit === 1 ? "" : "s"}`,
          ]).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {freeSms > 0 && (
          <p>
            Your {freeSms} free SMS are added to your credit on the 1st of every month, after your first paid month.
            Free SMS you do not use carry over.
          </p>
        )}
        {billing.planName === "Free" && (
          <p>
            Starter adds your own card design, no limit on guests, specials, phone alert offers and 2 till phones.
            Growth adds SMS, automatic messages, the spin wheel, challenges and bring a friend. See all plans on the{" "}
            <a href="/pricing">pricing page</a>.
          </p>
        )}
        {billing.planName === "Starter" && (
          <p>
            SMS offers, automatic messages, the spin wheel, challenges, bring a friend, bonus stamps and levels come with
            Growth. See all plans on the <a href="/pricing">pricing page</a>.
          </p>
        )}
        <p>{FAILED_PAYMENT_RULES}</p>
      </section>

      <section className="builder-panel">
        <h2>Top up credit</h2>
        {billing.paymentsOn ? (
          <>
            <FormField label="Amount in rand" hint="Between R100 and R100 000.">
              <input
                inputMode="numeric"
                value={topup}
                onChange={(event) => setTopup(event.target.value)}
              />
            </FormField>
            <button
              type="button"
              className="builder-primary"
              disabled={busy || topupCents === null}
              onClick={() => {
                if (topupCents !== null) void send({ kind: "topup", topupCents });
              }}
            >
              Top up credit
            </button>
          </>
        ) : (
          <p>Online payments are not switched on yet. Ask reTable how to pay by bank transfer.</p>
        )}
      </section>

      {billing.paymentsOn && payOnline ? (
        <section className="builder-panel">
          <h2>Monthly plan</h2>
          {billing.hasMonthlyPayment ? (
            <p>Your monthly payment is set up. To change your plan or stop it, ask reTable.</p>
          ) : (
            <>
              <p>Pay for your plan by card each month. Your plan switches as soon as the first payment goes through.</p>
              {onlinePlans.map((name) => (
                <button
                  key={name}
                  type="button"
                  className="builder-secondary"
                  disabled={busy}
                  onClick={() => void send({ kind: "subscription", planName: name })}
                >
                  Pay for {name}, {formatRand(planBilling[name]!.monthlyCents ?? 0)} a month
                </button>
              ))}
            </>
          )}
        </section>
      ) : null}

      {notice ? <p role="status">{notice}</p> : null}

      <section className="builder-panel">
        <h2>Payment history</h2>
        {billing.payments.length === 0 ? (
          <EmptyState title="No payments yet" hint="Your payments will show here." />
        ) : (
          <ul>
            {billing.payments.map((payment) => (
              <li key={payment.id}>
                {new Date(payment.createdAt).toLocaleDateString("en-ZA", { timeZone: "Africa/Johannesburg" })} · {formatRand(payment.amountCents)} ·{" "}
                <Badge>{paymentStatusLabel(payment.status)}</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="builder-panel">
        <h2>Invoices</h2>
        {billing.invoices.length === 0 ? (
          <EmptyState title="No invoices" hint="Invoices from reTable will show here." />
        ) : (
          <ul>
            {billing.invoices.map((invoice) => (
              <li key={invoice.id}>
                {invoice.description} · {formatRand(invoice.amountCents)} · due {invoice.dueDate} ·{" "}
                <Badge>{invoiceStatusLabel(invoice.status)}</Badge>
              </li>
            ))}
          </ul>
        )}
        {billing.bankingDetails ? (
          <>
            <h3>How to pay by bank transfer</h3>
            <p>{billing.bankingDetails}</p>
          </>
        ) : null}
      </section>
    </main>
  );
}
