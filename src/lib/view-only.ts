/**
 * The Vercel copy of the site is only for looking at. It always shows sample data and never
 * reaches a database, whatever settings Vercel holds. `src/server.ts` calls this when
 * `PATRON_VIEW_ONLY` was set at build time (vite.config.ts). It has to be a real call: this
 * package says it has no side effects, so a bare import would be dropped from the build.
 */
export function makeViewOnly(env: Record<string, string | undefined>): void {
  env["DATA_MODE"] = "demo";
  delete env["DATABASE_URL"];
  delete env["DATABASE_URL_MIGRATE"];
}
