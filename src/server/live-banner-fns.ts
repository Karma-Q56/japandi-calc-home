import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Live server functions for the public page banner. The restaurant comes from the server session.

/** The signed-in restaurant's banner as a data link for the owner's preview, or null. */
export const getBannerPreviewFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { loadBannerPreview }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-banner"),
  ]);
  return loadBannerPreview(await readViewer());
});

// The browser sends base64 bytes. The size cap stops oversized bodies before decoding (1 MB as base64).
const base64Schema = z.string().min(1).max(1_400_000);

/** Save a new banner (WebP or JPEG, already shrunk in the browser). */
export const saveBannerFn = createServerFn({ method: "POST" })
  .validator(z.object({ image: base64Schema }))
  .handler(async ({ data }) => {
    const [{ readViewer }, { saveBanner }] = await Promise.all([
      import("./auth-viewer"),
      import("./live-banner"),
    ]);
    return saveBanner(await readViewer(), new Uint8Array(Buffer.from(data.image, "base64")));
  });

/** Take the banner off the public page. */
export const removeBannerFn = createServerFn({ method: "POST" }).handler(async () => {
  const [{ readViewer }, { removeBanner }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-banner"),
  ]);
  return removeBanner(await readViewer());
});
