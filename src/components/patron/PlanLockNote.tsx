import { useEffect, useState } from "react";
import type { PlanRules } from "@/config/plan-rules";
import { getMyPlanFn } from "@/server/live-plan-fns";

// A short note on a screen whose main feature the restaurant's plan does not include. Live only:
// the demo has no plan, so nothing shows there. The server refuses the save either way.

export function PlanLockNote(props: { has: (rules: PlanRules) => boolean; text: string }) {
  const [locked, setLocked] = useState<string | null>(null);
  const { has } = props;
  useEffect(() => {
    let cancelled = false;
    void getMyPlanFn()
      .then((result) => {
        if (!cancelled && result.rules && !has(result.rules)) setLocked(result.rules.name);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [has]);
  if (!locked) return null;
  return (
    <p className="demo-data-note" role="status" data-testid="plan-lock-note">
      {props.text} You are on {locked}. <a href="/app/billing">See plans</a>
    </p>
  );
}
