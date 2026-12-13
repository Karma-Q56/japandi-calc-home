import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { type ReactNode } from "react";
import { DemoControlBar } from "../components/patron/DemoControlBar";
import { PageChangeBar } from "../components/patron/PageChangeBar";

import appCss from "../styles.css?url";
import uiCss from "../ui.css?url";
import kitCss from "../components/patron/kit/kit.css?url";
import marketingCss from "../marketing.css?url";
import ownerHomeCss from "../owner-home.css?url";
import themeCss from "../theme.css?url";
import { NoticePage } from "@/components/patron/NoticePage";
import { BowlArt, CroissantArt } from "@/components/patron/site/art";

function NotFoundComponent() {
  return (
    <NoticePage
      title="Page not found"
      text="The page you're looking for doesn't exist or has been moved."
      art={<CroissantArt />}
      actions={
        <Link to="/" className="builder-primary">
          Go home
        </Link>
      }
    />
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <NoticePage
      title="This page didn't load"
      text="Something went wrong on our end. You can try refreshing or head back home."
      art={<BowlArt />}
      actions={
        <>
          <button
            type="button"
            className="builder-primary"
            onClick={() => {
              router.invalidate();
              reset();
            }}
          >
            Try again
          </button>
          <a className="builder-secondary" href="/">
            Go home
          </a>
        </>
      }
    />
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "reTable: A little loyalty goes a long way" },
      { name: "description", content: "Digital stamp cards and thoughtful SMS specials for independent South African restaurants." },
      { property: "og:title", content: "reTable: A little loyalty goes a long way" },
      { property: "og:description", content: "Turn first-timers into regulars with phone-based loyalty and thoughtful SMS specials." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "stylesheet", href: uiCss },
      { rel: "stylesheet", href: kitCss },
      { rel: "stylesheet", href: marketingCss },
      { rel: "stylesheet", href: ownerHomeCss },
      { rel: "stylesheet", href: themeCss },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;500;600;700;800&family=DM+Sans:wght@400;500;600;700&family=Lora:ital,wght@1,500;1,600&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <PageChangeBar />
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <DemoControlBar />
    </QueryClientProvider>
  );
}
