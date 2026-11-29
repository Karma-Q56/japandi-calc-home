import { useEffect, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { PatronBrand } from "@/lib/patron-brand";
import { APP_NAME } from "@/config/app";
import { HelpBubble } from "@/components/patron/HelpBubble";
import { BackLink } from "@/components/patron/BackLink";

/** Business pages. How it works and Case studies are tabs on the business page, not nav items. */
const businessLinks: Array<{ href: string; label: string }> = [
  { href: "/for-business", label: "Overview" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/case-studies", label: "Case studies" },
  { href: "/faq", label: "FAQ" },
];

const businessPaths = ["/for-business", "/how-it-works", "/case-studies", "/faq", "/pricing"];

function useCurrentPath() {
  return useRouterState({
    select: (state) => state.location.pathname.replace(/\/+$/, "") || "/",
  });
}

const mainLinks: Array<{ href: string; label: string }> = [
  { href: "/for-diners", label: "For diners" },
  { href: "/for-business", label: "For businesses" },
  { href: "/pricing", label: "Pricing" },
  { href: "/find", label: "Find a restaurant" },
  { href: "/login", label: "Log in" },
];

/** The one marketing header. Every marketing page renders this, and only this. */
export function SiteHeader() {
  const path = useCurrentPath();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const closeNav = () => setMenuOpen(false);
  const isCurrent = (href: string) =>
    href === "/for-business" ? businessPaths.includes(path) && path !== "/pricing" : path === href;

  return (
    <header className="mk-header">
      <div className="mk-header-bar">
        <PatronBrand />
        <nav className="mk-nav" aria-label="Main navigation">
          {mainLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              aria-current={isCurrent(link.href) ? "page" : undefined}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <a
          className="mk-btn mk-btn-solid mk-header-cta"
          href="/contact"
          aria-current={path === "/contact" ? "page" : undefined}
        >
          <span>Talk to us</span>
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
        <button
          type="button"
          className="mk-menu-toggle"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          <span>{menuOpen ? "Close" : "Menu"}</span>
        </button>
      </div>
      {menuOpen && (
        <nav className="mk-mobile-nav" aria-label="Mobile navigation">
          {mainLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={closeNav}
              aria-current={isCurrent(link.href) ? "page" : undefined}
            >
              {link.label}
            </a>
          ))}
          <a className="mk-btn mk-btn-solid" href="/contact" onClick={closeNav}>
            <span>Talk to us</span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </nav>
      )}
    </header>
  );
}

/** The one marketing footer, with the same links as the header. */
export function SiteFooter() {
  const path = useCurrentPath();
  const link = (href: string, label: string) => (
    <a href={href} aria-current={path === href ? "page" : undefined}>
      {label}
    </a>
  );
  return (
    <footer className="mk-footer">
      <div className="mk-wrap">
        <div className="mk-footer-top">
          <p className="mk-footer-line">Good food. Familiar faces.</p>
          <div className="mk-footer-columns">
            <nav aria-label="Footer: for diners">
              <h2>For diners</h2>
              {link("/for-diners", "What you get")}
              {link("/find", "Find a restaurant")}
              {link("/suggest", "Ask for a place")}
              {link("/login", "Log in")}
            </nav>
            <nav aria-label="Footer: for businesses">
              <h2>For businesses</h2>
              {businessLinks.map((item) => (
                <span key={item.href}>{link(item.href, item.label)}</span>
              ))}
              {link("/pricing", "Pricing")}
              {link("/blog", "Notes")}
            </nav>
            <nav aria-label="Footer: help">
              <h2>Help</h2>
              {link("/contact", "Talk to us")}
              {link("/feedback", "Send feedback")}
              {link("/privacy", "Privacy")}
              {link("/terms", "Terms")}
            </nav>
          </div>
        </div>
        <div className="mk-footer-word" aria-hidden="true">
          {APP_NAME.toLowerCase()}.
        </div>
        <p className="mk-footer-bottom">
          <span>© 2026 {APP_NAME}</span>
          <span>Made in South Africa</span>
        </p>
      </div>
    </footer>
  );
}

/**
 * Marketing page frame: the shared header, the page body, and the shared footer.
 * The "mk" class keeps the website look away from the app screens.
 * `afterMain` renders between the page body and the footer.
 */
export function MarketingShell({
  children,
  afterMain,
  back,
}: {
  children: ReactNode;
  afterMain?: ReactNode;
  back?: { to: string; label?: string };
}) {
  return (
    <div className="mk">
      <SiteHeader />
      <main>
        {back && (
          <div className="marketing-back mk-wrap">
            <BackLink to={back.to} {...(back.label ? { label: back.label } : {})} />
          </div>
        )}
        {children}
      </main>
      {afterMain}
      <SiteFooter />
      <HelpBubble />
    </div>
  );
}
