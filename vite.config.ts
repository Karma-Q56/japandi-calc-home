import { defineConfig } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";

// The app is built for Cloudflare. Vercel cannot run that build, so on Vercel it is built as a
// view-only copy with sample data (see src/lib/view-only.ts).
const onVercel = Boolean(process.env["VERCEL"]);

export default defineConfig({
  define: { "import.meta.env.PATRON_VIEW_ONLY": JSON.stringify(onVercel) },
  // On Vercel, bundle every package in the first step. Left outside, the login library picks up
  // the app's older copy of zod and every page crashes.
  ...(onVercel ? { environments: { ssr: { resolve: { noExternal: true as const } } } } : {}),
  plugins: [
    onVercel ? nitro({ preset: "vercel" }) : cloudflare({ viteEnvironment: { name: "ssr" } }),
    tanstackStart({ server: { entry: "./server.ts" } }),
    react(),
    tailwindcss(),
  ],
  resolve: { tsconfigPaths: true },
});
