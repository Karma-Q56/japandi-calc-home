import { createServerFn } from "@tanstack/react-start";

/** The signed-in owner's Getting started facts, or null. */
export const getStartFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ readViewer }, { loadStart }] = await Promise.all([
    import("./auth-viewer"),
    import("./live-start"),
  ]);
  return loadStart(await readViewer());
});
