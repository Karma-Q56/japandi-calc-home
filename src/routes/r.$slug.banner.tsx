import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

// Public banner picture for a restaurant's page (live mode). Only active restaurants have a readable banner.
// A versioned URL (?v=<version>) can be cached for a long time because a new upload changes it.

const slugSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(40);

export const Route = createFileRoute("/r/$slug/banner")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const slug = slugSchema.safeParse(params.slug);
        if (!slug.success) return new Response("Not found", { status: 404 });
        const { readPublicBanner } = await import("@/server/live-banner");
        const banner = await readPublicBanner(slug.data);
        if (!banner) {
          // An old address goes to the new one, so a banner link saved earlier still works.
          const { resolveSlugRedirect } = await import("@/server/live-slug");
          const next = await resolveSlugRedirect(slug.data).catch(() => null);
          if (next) {
            const search = new URL(request.url).search;
            return new Response(null, { status: 301, headers: { Location: `/r/${next}/banner${search}` } });
          }
          return new Response("Not found", { status: 404 });
        }
        const version = new URL(request.url).searchParams.get("v");
        const cache =
          version !== null && version === String(banner.version)
            ? "public, max-age=31536000, immutable"
            : "public, max-age=0, must-revalidate";
        return new Response(new Uint8Array(banner.image), {
          status: 200,
          headers: {
            "Content-Type": banner.mime,
            "Cache-Control": cache,
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
