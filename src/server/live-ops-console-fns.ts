import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Server functions for reTable's console home page, restaurant health and support access
// (db/migrations/0050). Who is asking always comes from the server session.

const SIGN_IN_AGAIN = { ok: false as const, message: "Sign in again." };

/** The console's home page numbers. */
export const platformOverviewFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { loadPlatformOverview }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-ops-console"),
  ]);
  const viewer = await readViewer();
  if (!viewer) return SIGN_IN_AGAIN;
  return loadPlatformOverview(viewer);
});

/** Every restaurant with its plan, numbers and the reasons it may need help. */
export const restaurantHealthFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { loadRestaurantHealth }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-ops-console"),
  ]);
  const viewer = await readViewer();
  if (!viewer) return SIGN_IN_AGAIN;
  return loadRestaurantHealth(viewer);
});

/** What one restaurant has been doing. */
export const restaurantActivityFn = createServerFn({ method: "GET" })
  .validator(z.object({ restaurantId: z.string().uuid() }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { loadRestaurantActivity }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-ops-console"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return SIGN_IN_AGAIN;
    return loadRestaurantActivity(viewer, data.restaurantId);
  });

/** Start working inside a restaurant's account. */
export const startSupportFn = createServerFn({ method: "POST" })
  .validator(z.object({ restaurantId: z.string().uuid(), reason: z.string().trim().min(3).max(300) }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { startSupport }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-ops-console"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return SIGN_IN_AGAIN;
    return startSupport(viewer, data.restaurantId, data.reason);
  });

/** Stop working inside a restaurant's account and go back to the console. */
export const endSupportFn = createServerFn({ method: "POST" }).handler(async () => {
  const [{ readViewer }, { endSupport }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-ops-console"),
  ]);
  const viewer = await readViewer();
  if (!viewer) return SIGN_IN_AGAIN;
  if (!viewer.support && viewer.role !== "operator") {
    return { ok: false as const, message: "You are not working in a restaurant's account." };
  }
  await endSupport(viewer.userId);
  return { ok: true as const };
});

/** The numbers beside the console's menu links. */
export const consoleCountsFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { loadConsoleCounts }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-ops-console"),
  ]);
  const viewer = await readViewer();
  if (!viewer) return SIGN_IN_AGAIN;
  return loadConsoleCounts(viewer);
});
