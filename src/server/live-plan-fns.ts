import { createServerFn } from "@tanstack/react-start";

// The signed-in owner's plan, so screens can show what it includes. The server still checks on save.
export const getMyPlanFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { getDataMode }] = await Promise.all([import("./auth-viewer"), import("./db/mode")]);
  const viewer = await readViewer();
  if (getDataMode() !== "live" || !viewer || !viewer.restaurantId || (viewer.role !== "owner" && viewer.role !== "manager")) {
    return { plan: null, tier: null, rules: null };
  }
  const { restaurantRules } = await import("./live-plan");
  const { plan, rules } = await restaurantRules(viewer.restaurantId);
  // "starter" keeps meaning "without the Growth tools" for the screens that already use it.
  return { plan: rules.growthTools ? ("growth" as const) : ("starter" as const), tier: plan, rules };
});

// How close a Free restaurant is to its guest limit, for the note at the top of the owner screens.
// Guests are never turned away at the till: past the limit the owner is asked to upgrade.
export const getGuestCapFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { getDataMode }] = await Promise.all([import("./auth-viewer"), import("./db/mode")]);
  const viewer = await readViewer();
  if (getDataMode() !== "live" || !viewer || !viewer.restaurantId || (viewer.role !== "owner" && viewer.role !== "manager")) {
    return null;
  }
  const { loadGuestCap } = await import("./live-plan");
  return loadGuestCap(viewer.restaurantId);
});
