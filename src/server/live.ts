import { createHash } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { z } from "zod";
import { getDataMode } from "./db/mode";
import { getRepos } from "./repos";
import { verifyScanToken } from "@/lib/scan";

// Live-path server functions. The UI calls these instead of reading demoRepo
// directly when DATA_MODE=live (demo stays the default).
//
// SECURITY: the client never receives operator context and cannot send it
// either, every function below builds its context server-side with
// isOperator: false. Tenant ids are validated identifiers (slugs, RLS-confined
// row ids); the RLS policies plus the till PIN are the authority, not the
// caller. Full session binding (signed-in customer/staff) arrives with the
// auth slice; until then these ids are claims confined by RLS.
//
// Input validation: every function validates with a real zod schema (trimmed
// strings with max lengths, slug pattern, uuids, E.164 phones, 4-digit PIN,
// bounded key). Bad input is rejected with a clear error before any database
// work.

const slugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9-]{1,60}$/, "Invalid restaurant link.");

const uuidSchema = z.string().uuid("Invalid id.");

// E.164 (+country, 8 to 15 digits). Spaces/dashes typed by users are stripped
// first; anything else that is not E.164 is rejected.
const e164Schema = z.preprocess(
  (v) => (typeof v === "string" ? v.replace(/[\s-]/g, "") : v),
  z.string().regex(/^\+[1-9]\d{7,14}$/, "Enter a valid phone number in international format."),
);

const pinSchema = z.string().regex(/^\d{4}$/, "PIN required.");

const keySchema = z.string().trim().min(1, "Key required.").max(64);

const shortText = (max: number) => z.string().trim().max(max).optional();

function serverEnv() {
  return {
    DATA_MODE: process.env["DATA_MODE"],
    DATABASE_URL: process.env["DATABASE_URL"],
  };
}

/**
 * Hash the caller IP for rate limiting (SHA-256, never the raw address).
 * Trusts cf-connecting-ip first (Cloudflare sets it and clients cannot
 * spoof it). x-forwarded-for / x-real-ip are only honored when DATA_MODE is
 * not production, where any proxy or client can spoof them.
 */
function requestIpHash(): string | undefined {
  try {
    const headers = getRequestHeaders();
    const cf = headers.get("cf-connecting-ip")?.trim();
    let raw = cf || undefined;
    if (!raw && (process.env["DATA_MODE"] ?? "").toLowerCase() !== "production") {
      raw =
        headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        headers.get("x-real-ip")?.trim() ||
        undefined;
    }
    if (!raw) return undefined;
    return createHash("sha256").update(`patron-lead:${raw}`).digest("hex");
  } catch {
    return undefined;
  }
}

const dataModeServerFn = createServerFn({ method: "GET" }).handler(() => ({
  mode: getDataMode(),
}));

type DataModeAnswer = Awaited<ReturnType<typeof dataModeServerFn>>;
let browserDataMode: Promise<DataModeAnswer> | null = null;

/**
 * Demo or live. It never changes while the app runs, so the browser asks the server once and
 * remembers the answer. Before, every page change asked again (two or three trips to the server),
 * which made switching pages on the hosted copy feel like the click had not worked.
 */
export function getDataModeFn(): Promise<DataModeAnswer> {
  if (typeof window === "undefined") return dataModeServerFn();
  if (!browserDataMode) {
    browserDataMode = dataModeServerFn().catch((error: unknown) => {
      browserDataMode = null;
      throw error;
    });
  }
  return browserDataMode;
}

export const getPublicPageFn = createServerFn({ method: "GET" })
  .validator(z.object({ slug: slugSchema }))
  .handler(async ({ data }) => {
    const { repos } = getRepos(serverEnv());
    return { page: await repos.getPublicPage(data.slug) };
  });

export const submitLeadFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      kind: z.enum(["owner", "diner", "other"]).optional(),
      restaurantName: z.string().trim().min(1, "Restaurant name required.").max(200),
      contactName: z.string().trim().min(1, "Your name required.").max(120),
      phone: e164Schema,
      email: z.string().trim().email("Invalid email.").max(254).optional(),
      role: shortText(120),
      venueType: shortText(120),
      suburb: shortText(200),
      quietTime: shortText(120),
      weeklyGuests: shortText(120),
      planInterest: shortText(120),
      visitWanted: z.boolean().optional(),
      preferredDay: shortText(120),
      consent: z.boolean(),
      consentVersion: shortText(32),
      notes: shortText(2000),
      website: shortText(2000),
    }),
  )
  .handler(async ({ data }) => {
    const { repos } = getRepos(serverEnv());
    try {
      const saved = await repos.submitLead({ ...data, ipHash: requestIpHash() });
      return { ok: true as const, id: saved.id, reference: saved.reference };
    } catch (error) {
      return { ok: false as const, message: error instanceof Error ? error.message : "Could not submit." };
    }
  });

/**
 * A signed-in guest adds a restaurant's card (live). Name and number come from their own
 * login; the browser only chooses the restaurant and the message consent.
 */
export const joinCardFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      slug: slugSchema,
      agreed: z.literal(true, { message: "Please agree to the terms to join." }),
      marketingSms: z.boolean(),
      source: z.string().trim().min(1).max(64),
      referralCode: z.string().trim().min(1).max(20).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { readViewer } = await import("./auth-viewer");
    const { joinForViewer } = await import("./live-join");
    return joinForViewer(await readViewer(), data);
  });

/** Verify a signed card token on the server (live mode). The secret never
 *  reaches the browser; a missing secret fails closed. */
export const verifyScanFn = createServerFn({ method: "POST" })
  .validator(z.object({ token: z.string().trim().min(1).max(200) }))
  .handler(async ({ data }) => {
    const secret = process.env["SCAN_TOKEN_SECRET"];
    if (!secret) {
      return {
        ok: false as const,
        message: "Card scanning is not configured on this server. Type the member code.",
      };
    }
    const check = await verifyScanToken(data.token, { secret });
    if (!check.ok) {
      return {
        ok: false as const,
        message:
          check.reason === "expired"
            ? "That card code has expired. Ask the guest to refresh it and scan again."
            : "That card code is not valid.",
      };
    }
    return { ok: true as const, memberCode: check.memberCode };
  });

// The guest in the session owns the card. A customer id from the browser is
// never trusted here: it could otherwise be changed to read another card.
export const getCardFn = createServerFn({ method: "GET" })
  .validator(z.object({ slug: slugSchema }))
  .handler(async ({ data }) => {
    const { readViewer } = await import("./auth-viewer");
    const viewer = await readViewer();
    if (!viewer || viewer.role !== "guest" || !viewer.customerId) return { card: null };
    const { repos } = getRepos(serverEnv());
    return { card: await repos.getCard(data.slug, viewer.customerId) };
  });

export const listCardsFn = createServerFn({ method: "GET" }).handler(async () => {
  const { readViewer } = await import("./auth-viewer");
  const viewer = await readViewer();
  if (!viewer || viewer.role !== "guest" || !viewer.customerId) return { cards: [] };
  const { repos } = getRepos(serverEnv());
  return { cards: await repos.listCards(viewer.customerId) };
});

export const recordStampFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      restaurantId: uuidSchema,
      membershipId: uuidSchema,
      staffId: uuidSchema,
      key: keySchema,
      pin: pinSchema,
    }),
  )
  .handler(async ({ data }) => {
    const { repos } = getRepos(serverEnv());
    try {
      const outcome = await repos.recordStamp(data);
      return { ok: true as const, outcome };
    } catch (error) {
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : "Could not stamp.",
      };
    }
  });

/**
 * Signed-in owner overview. The restaurant comes from the session, never from
 * the caller, and the query runs inside that restaurant's RLS context.
 */
export const getOwnerOverviewFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { loadOwnerOverview }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-dashboard"),
  ]);
  const viewer = await readViewer();
  if (!viewer) return null;
  return loadOwnerOverview(viewer);
});

/** Signed-in guest cards. The customer id comes from the session. */
export const getMyCardsFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { loadMyCards }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-dashboard"),
  ]);
  const viewer = await readViewer();
  if (!viewer) return null;
  return loadMyCards(viewer);
});

/** Session lookup for route guards. The auth module stays off the client graph. */
export const getViewerFn = createServerFn({ method: "GET" }).handler(async () => {
  const { readViewer } = await import("./auth-viewer");
  return readViewer();
});

/** Finish the phone step for a Google account. */
export const completePhoneFn = createServerFn({ method: "POST" })
  .validator((value: unknown) => (typeof value === "string" ? value : ""))
  .handler(async ({ data }) => {
    const { completePhone } = await import("./auth-viewer");
    return completePhone(data);
  });

/** The signed-in owner's guest list. */
export const getCustomerListFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { loadCustomerList }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-dashboard"),
  ]);
  const viewer = await readViewer();
  if (!viewer) return null;
  return loadCustomerList(viewer);
});

/** The signed-in owner's campaign list. */
export const getCampaignListFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { loadCampaignList }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-dashboard"),
  ]);
  const viewer = await readViewer();
  if (!viewer) return null;
  return loadCampaignList(viewer);
});

/** One live guest profile for the signed-in owner. */
export const getCustomerProfileFn = createServerFn({ method: "GET" })
  .validator(z.object({ customerId: uuidSchema }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { loadCustomerProfile }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-dashboard"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return null;
    return loadCustomerProfile(viewer, data.customerId);
  });

/** One live campaign result for the signed-in owner. */
export const getCampaignResultsFn = createServerFn({ method: "GET" })
  .validator(z.object({ campaignId: uuidSchema }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { loadCampaignResults }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-dashboard"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return null;
    return loadCampaignResults(viewer, data.campaignId);
  });

/** Withdraw one guest's SMS consent. Owners cannot grant it. */
export const withdrawSmsConsentFn = createServerFn({ method: "POST" })
  .validator(z.object({ membershipId: uuidSchema }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { withdrawSmsConsent }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-actions"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return { ok: false as const, message: "Sign in again." };
    return withdrawSmsConsent(viewer, data.membershipId);
  });

/** Reveal a guest's phone number, with an audit event. */
export const revealCustomerPhoneFn = createServerFn({ method: "POST" })
  .validator(z.object({ customerId: uuidSchema }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { revealPhone }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-actions"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return { ok: false as const, message: "Sign in again." };
    return revealPhone(viewer, data.customerId);
  });

/** Approve a pending campaign without sending it. */
export const approveCampaignFn = createServerFn({ method: "POST" })
  .validator(z.object({ campaignId: uuidSchema }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { approveCampaign }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-actions"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return { ok: false as const, message: "Sign in again." };
    return approveCampaign(viewer, data.campaignId);
  });

/** Cancel a scheduled campaign and release its reservation. */
export const cancelCampaignFn = createServerFn({ method: "POST" })
  .validator(z.object({ campaignId: uuidSchema }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { cancelCampaign }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-actions"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return { ok: false as const, message: "Sign in again." };
    return cancelCampaign(viewer, data.campaignId);
  });

/** Read the live loyalty rules for the signed-in owner's restaurant. */
export const getLoyaltySettingsFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { loadLoyaltySettings }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-loyalty"),
  ]);
  const viewer = await readViewer();
  if (!viewer) return null;
  return loadLoyaltySettings(viewer);
});

/** Save the live loyalty rules with validation and an audit event. */
export const updateLoyaltySettingsFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      stampsRequired: z.number().int().min(2).max(30),
      rewardDescription: z.string().trim().min(1).max(120),
      rewardKind: z.enum(["free_item", "percent_off", "amount_off"]),
      rewardPercentOff: z.number().int().min(1).max(100).nullable(),
      rewardAmountOffCents: z.number().int().min(1).nullable(),
      rewardValidDays: z.number().int().min(1).max(365).nullable(),
      visitWindowMinutes: z.number().int().min(0).max(1440),
      welcomeStamp: z.boolean(),
      marketingWeeklyCap: z.number().int().min(0).max(14),
      memberWeeklyCap: z.number().int().min(0).max(14),
    }),
  )
  .handler(async ({ data }) => {
    const [{ readViewer }, { saveLoyaltySettings }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-loyalty"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return { ok: false as const, message: "Sign in again." };
    return saveLoyaltySettings(viewer, data);
  });

/** Read the live menu for the signed-in owner. */
export const getMenuFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { loadMenu }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-menu"),
  ]);
  const viewer = await readViewer();
  if (!viewer) return null;
  return loadMenu(viewer);
});

/** Add a live menu section. */
export const createMenuSectionFn = createServerFn({ method: "POST" })
  .validator(z.object({ name: z.string().trim().min(1).max(80) }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { createSection }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-menu"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return { ok: false as const, message: "Sign in again." };
    return createSection(viewer, data.name);
  });

/** Add a live menu item. */
export const createMenuItemFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      sectionId: z.string().uuid(),
      name: z.string().trim().min(1).max(120),
      description: z.string().trim().max(300),
      priceCents: z.number().int().min(0),
    }),
  )
  .handler(async ({ data }) => {
    const [{ readViewer }, { createItem }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-menu"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return { ok: false as const, message: "Sign in again." };
    return createItem(viewer, data);
  });

/** Show or hide a live menu item. */
export const setMenuItemAvailableFn = createServerFn({ method: "POST" })
  .validator(z.object({ itemId: z.string().uuid(), available: z.boolean() }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { setItemAvailable }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-menu"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return { ok: false as const, message: "Sign in again." };
    return setItemAvailable(viewer, data.itemId, data.available);
  });

// ---------------------------------------------------------------- live till

/** Team list for the signed-in owner. Managers get null. */
export const getTeamFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { loadTeam }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-till"),
  ]);
  const viewer = await readViewer();
  if (!viewer) return null;
  return loadTeam(viewer);
});

/** Add a staff member and return their one-time PIN. Owner only. */
export const addStaffFn = createServerFn({ method: "POST" })
  .validator(z.object({ name: z.string().trim().min(1).max(40) }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { addStaffMember }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-till"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return { ok: false as const, message: "Sign in again." };
    return addStaffMember(viewer, data.name);
  });

/** Deactivate or reactivate a staff member. Owner only. */
export const setStaffActiveFn = createServerFn({ method: "POST" })
  .validator(z.object({ staffId: uuidSchema, active: z.boolean() }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { setStaffActive }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-till"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return { ok: false as const, message: "Sign in again." };
    return setStaffActive(viewer, data.staffId, data.active);
  });

/** New one-time PIN for a staff member. Owner only. */
export const resetStaffPinFn = createServerFn({ method: "POST" })
  .validator(z.object({ staffId: uuidSchema }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { resetStaffPin }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-till"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return { ok: false as const, message: "Sign in again." };
    return resetStaffPin(viewer, data.staffId);
  });

/** Create an 8 character pairing code, shown once. Owner only. */
export const createTillPairingFn = createServerFn({ method: "POST" })
  .validator(z.object({ locationId: uuidSchema.nullable().optional() }).optional())
  .handler(async ({ data }) => {
    const [{ readViewer }, { createPairingCode }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-till"),
    ]);
    const viewer = await readViewer();
    if (!viewer) return { ok: false as const, message: "Sign in again." };
    return createPairingCode(viewer, data?.locationId ?? null);
  });

/** The till phones paired now and the plan's limit. Owner only. */
export const getTillDevicesFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { listTillDevices }] = await Promise.all([import("./auth-viewer"), import("./live-till")]);
  const viewer = await readViewer();
  if (!viewer) return { ok: false as const, message: "Sign in again." };
  return listTillDevices(viewer);
});

/** Remove a paired till phone. Owner only. */
export const removeTillDeviceFn = createServerFn({ method: "POST" })
  .validator(z.object({ deviceId: uuidSchema }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { removeTillDevice }] = await Promise.all([import("./auth-viewer"), import("./live-till")]);
    const viewer = await readViewer();
    if (!viewer) return { ok: false as const, message: "Sign in again." };
    return removeTillDevice(viewer, data.deviceId);
  });

/** Pair this browser as a till. Single use, rate limited per IP. */
export const pairTillFn = createServerFn({ method: "POST" })
  .validator(z.object({ code: z.string().trim().min(1).max(40) }))
  .handler(async ({ data }) => {
    const { pairTill } = await import("./live-till");
    let agent = "";
    try {
      agent = getRequestHeaders().get("user-agent") ?? "";
    } catch {
      agent = "";
    }
    return pairTill(data.code, requestIpHash(), agent);
  });

export const getTillStateFn = createServerFn({ method: "GET" }).handler(async () => {
  const { loadTillState } = await import("./live-till");
  return loadTillState();
});

export const tillSignInFn = createServerFn({ method: "POST" })
  .validator(z.object({ staffId: uuidSchema, pin: pinSchema }))
  .handler(async ({ data }) => {
    const { signInTill } = await import("./live-till");
    return signInTill(data.staffId, data.pin);
  });

export const tillSignOutFn = createServerFn({ method: "POST" }).handler(async () => {
  const { signOutTill } = await import("./live-till");
  return signOutTill();
});

export const tillUnpairFn = createServerFn({ method: "POST" }).handler(async () => {
  const { unpairTill } = await import("./live-till");
  return unpairTill();
});

export const lookupGuestFn = createServerFn({ method: "POST" })
  .validator(z.object({ code: z.string().trim().min(1).max(80) }))
  .handler(async ({ data }) => {
    const { lookupGuest } = await import("./live-till");
    return lookupGuest(data.code);
  });

export const tillRecordStampFn = createServerFn({ method: "POST" })
  .validator(z.object({ membershipId: uuidSchema, key: keySchema }))
  .handler(async ({ data }) => {
    const { recordStampAtTill } = await import("./live-till");
    return recordStampAtTill(data.membershipId, data.key);
  });

export const tillRedeemRewardFn = createServerFn({ method: "POST" })
  .validator(z.object({ membershipId: uuidSchema, rewardId: uuidSchema }))
  .handler(async ({ data }) => {
    const { redeemRewardAtTill } = await import("./live-till");
    return redeemRewardAtTill(data.membershipId, data.rewardId);
  });

export const tillRedeemOfferFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      membershipId: uuidSchema,
      code: z.string().trim().min(1, "Type the offer code.").max(20),
      key: keySchema,
    }),
  )
  .handler(async ({ data }) => {
    const { redeemOfferAtTill } = await import("./live-till");
    return redeemOfferAtTill(data.membershipId, data.code, data.key);
  });

export const tillUndoRedeemFn = createServerFn({ method: "POST" })
  .validator(z.object({ rewardId: uuidSchema }))
  .handler(async ({ data }) => {
    const { undoRedeemAtTill } = await import("./live-till");
    return undoRedeemAtTill(data.rewardId);
  });

/** Is this page address free? Signed-in guests only. */
export const checkSlugFn = createServerFn({ method: "POST" })
  .validator(z.object({ slug: z.string().max(80) }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { checkSlug }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-onboarding"),
    ]);
    return checkSlug(await readViewer(), data.slug);
  });

/** Create the signed-in guest's own restaurant. Returns only the page address. */
export const createRestaurantFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      name: z.string().max(200),
      slug: z.string().max(80),
      suburb: z.string().max(80),
      city: z.string().max(80),
    }),
  )
  .handler(async ({ data }) => {
    const [{ readViewer }, { createRestaurantForGuest }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-onboarding"),
    ]);
    return createRestaurantForGuest(await readViewer(), data);
  });

/** The signed-in owner's page address and published state. The restaurant comes from the session. */
export const getMyRestaurantFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { loadMyRestaurant }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-onboarding"),
  ]);
  return loadMyRestaurant(await readViewer());
});
