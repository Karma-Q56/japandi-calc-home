import { createServerFn } from "@tanstack/react-start";

// The signed-in owner's plan, so screens can show what it includes. The server still checks on save.
export const getMyPlanFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { getDataMode }] = await Promise.all([import("./auth-viewer"), import("./db/mode")]);
  const viewer = await readViewer();
  if (getDataMode() !== "live" || !viewer || !viewer.restaurantId || (viewer.role !== "owner" && viewer.role !== "manager")) {
    return { plan: null };
  }
  const { onStarter } = await import("./live-plan");
  const { withContext } = await import("./db");
  const url = process.env["DATABASE_URL"];
  if (!url) return { plan: null };
  const starter = await withContext({ databaseUrl: url, restaurantId: viewer.restaurantId, isOperator: false }, (tx) =>
    onStarter(tx, viewer.restaurantId!),
  );
  return { plan: starter ? ("starter" as const) : ("growth" as const) };
});
