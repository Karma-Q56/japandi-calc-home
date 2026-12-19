import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react";
import { PatronBrand } from "@/lib/patron-brand";
import { APP_NAME } from "@/config/app";
import { HelpBubble } from "@/components/patron/HelpBubble";
import { BackLink } from "@/components/patron/BackLink";

/** Business pages: the "For businesses" menu, and the footer column. */
const businessLinks: Array<{ href: string; label: string; note: string }> = [
  { href: "/for-business", label: "Overview", note: "What reTable does for your place" },
  { href: "/how-it-works", label: "How it works", note: "From the QR code to the free treat" },
  { href: "/pricing", label: "Pricing", note: "Starter, Growth and Done for you" },
  { href: "/case-studies", label: "Case studies", note: "How places use it" },
  { href: "/faq", label: "FAQ", note: "Answers before you sign up" },
  { href: "/resources", label: "Free resources", note: "Guides and tools for owners" },
];

const businessPaths = ["/for-business", "/how-it-works", "/case-studies", "/faq", "/pricing", "/resources"];

function useCurrentPath() {
  return useRouterState({
    select: (state) => state.location.pathname.replace(/\/+$/, "") || "/",
  });
}

const dinerLink = { href: "/for-diners", label: "For diners" };
const loginLink = { href: "/login", label: "Log in" };

/** The one marketing header. Every marketing page renders this, and only this. */
export function SiteHeader() {
  const path = useCurrentPath();
  const [menuOpen, setMenuOpen] = useState(false);
  const [businessOpen, setBusinessOpen] = useState(false);
  const businessMenu = useRef<HTMLDivElement>(null);
  // A mouse opens the menu on hover; a click right after must not close it again.
  const hoveredAt = useRef(0);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      setBusinessOpen(false);
    };
    const onClick = (event: MouseEvent) => {
      if (businessMenu.current && !businessMenu.current.contains(event.target as Node)) setBusinessOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, []);

  const closeNav = () => setMenuOpen(false);
  const inBusiness = businessPaths.includes(path);
  const current = (href: string) => (path === href ? "page" : undefined);

  return (
    <header className="mk-header">
      <div className="mk-header-bar">
        <PatronBrand />
        <nav className="mk-nav" aria-label="Main navigation">
          <a href={dinerLink.href} aria-current={current(dinerLink.href)}>
            {dinerLink.label}
          </a>
          <div
            className={`mk-nav-group${businessOpen ? " is-open" : ""}`}
            ref={businessMenu}
            onMouseEnter={() => {
              hoveredAt.current = Date.now();
              setBusinessOpen(true);
            }}
            onMouseLeave={() => setBusinessOpen(false)}
          >
            <button
              type="button"
              className={`mk-nav-trigger${inBusiness ? " is-current" : ""}`}
              aria-expanded={businessOpen}
              aria-controls="mk-business-menu"
              onClick={() => setBusinessOpen((open) => (Date.now() - hoveredAt.current < 600 ? true : !open))}
            >
              For businesses
              <ChevronDown size={16} aria-hidden="true" />
            </button>
            <div className="mk-nav-panel" id="mk-business-menu" hidden={!businessOpen}>
              {businessLinks.map((item) => (
                <a key={item.href} href={item.href} aria-current={current(item.href)} onClick={() => setBusinessOpen(false)}>
                  <strong>{item.label}</strong>
                  <small>{item.note}</small>
                </a>
              ))}
            </div>
          </div>
          <a href={loginLink.href} aria-current={current(loginLink.href)}>
            {loginLink.label}
          </a>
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
          <a href={dinerLink.href} onClick={closeNav} aria-current={current(dinerLink.href)}>
            {dinerLink.label}
          </a>
          <p className="mk-mobile-group">For businesses</p>
          {businessLinks.map((item) => (
            <a key={item.href} className="mk-mobile-sub" href={item.href} onClick={closeNav} aria-current={current(item.href)}>
              {item.label}
            </a>
          ))}
          <a href={loginLink.href} onClick={closeNav} aria-current={current(loginLink.href)}>
            {loginLink.label}
          </a>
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
              {link("/suggest", "Ask for a place")}
              {link("/login", "Log in")}
            </nav>
            <nav aria-label="Footer: for businesses">
              <h2>For businesses</h2>
              {businessLinks.map((item) => (
                <span key={item.href}>{link(item.href, item.label)}</span>
              ))}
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
          {APP_NAME}.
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
