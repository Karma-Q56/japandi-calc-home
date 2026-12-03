import { createServerFn } from "@tanstack/react-start";

/** The signed-in restaurant's name, reward and colours for its printed QR signs. */
export const getQrSignFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { loadQrSign }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-qr-sign"),
  ]);
  return loadQrSign(await readViewer());
});
