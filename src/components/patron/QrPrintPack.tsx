import { useEffect, useMemo, useState } from "react";
import { APP_URL } from "@/config/app";
import { downloadQrPng, qrSvg } from "@/lib/qr";
import { downloadBlob, loadLogoJpeg, qrPdf } from "@/lib/qr-pdf";
import { markQrPrinted } from "@/lib/start-steps";
import { joinUrl } from "@/lib/qr-links";
import type { Restaurant } from "@/data/types";
import { FormField } from "@/components/patron/dash";
import {
  QR_WORD_LIMITS,
  defaultQrWords,
  readQrWords,
  saveQrWords,
  wordsToPrint,
  type QrWords,
} from "@/lib/qr-words";

/** What the signs need from a restaurant, in the demo and live. */
export type QrSignSource = Pick<
  Restaurant,
  "slug" | "name" | "theme" | "rewardDescription" | "stampsRequired"
>;

const LAYOUTS = [
  { id: "table-tent", label: "Table tent", source: "table-tent", hint: "A5, folded. Sits beside the salt." },
  { id: "counter-sign", label: "Counter sign", source: "counter-sign", hint: "A5, upright. For the till or door." },
  { id: "sticker", label: "Square sticker", source: "sticker", hint: "80mm square. Bags, cups and windows." },
  { id: "poster", label: "A4 poster", source: "poster", hint: "A4. For the wall or the window." },
] as const;

type LayoutId = (typeof LAYOUTS)[number]["id"];

export function QrPrintPack({
  restaurant,
  logoVersion = null,
}: {
  restaurant: QrSignSource;
  /** Live logo version. When set, the QR shows the logo unless the plain switch is on. */
  logoVersion?: number | null;
}) {
  const [layoutId, setLayoutId] = useState<LayoutId>("table-tent");
  const [plain, setPlain] = useState(false);
  const [notice, setNotice] = useState("");
  const ourWords = defaultQrWords(restaurant);
  const [own, setOwn] = useState<Partial<QrWords>>({});
  // Read the owner's words after the first render, so the server and browser markup match.
  useEffect(() => setOwn(readQrWords(restaurant.slug) ?? {}), [restaurant.slug]);
  const words = wordsToPrint(own, ourWords);
  const setWord = (field: keyof QrWords, value: string) => {
    const next = { ...ourWords, ...own, [field]: value.slice(0, QR_WORD_LIMITS[field]) };
    setOwn(next);
    saveQrWords(restaurant.slug, next);
  };
  const ownWords = Object.values(own).some((value) => typeof value === "string" && value.trim() !== "");
  const logo =
    logoVersion !== null && !plain
      ? { href: `/r/${restaurant.slug}/logo?v=${logoVersion}` }
      : undefined;
  const layout = LAYOUTS.find((item) => item.id === layoutId) ?? LAYOUTS[0];
  // Start with the configured address on both server and client, then use the
  // browser's own origin after mount. Reading window during the first render
  // made the server and client markup disagree.
  const [origin, setOrigin] = useState(APP_URL);
  useEffect(() => setOrigin(window.location.origin), []);
  const url = useMemo(
    () => joinUrl(origin, restaurant.slug, layout.source),
    [origin, restaurant.slug, layout.source],
  );
  const foreground = restaurant.theme.ink;
  const background = restaurant.theme.paper;

  const downloadPng = async () => {
    try {
      await downloadQrPng(
        url,
        `${restaurant.slug}-${layout.id}.png`,
        foreground,
        background,
      );
      markQrPrinted(restaurant.slug);
      setNotice("PNG downloaded. It uses your card colours.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not export the QR code.");
    }
  };

  const downloadPdf = async () => {
    // The logo is optional on the PDF. If it cannot load, the PDF is made with the plain code.
    let logoJpeg: Awaited<ReturnType<typeof loadLogoJpeg>> | undefined;
    let logoFailed = false;
    if (logo) {
      try {
        logoJpeg = await loadLogoJpeg(logo.href);
      } catch {
        logoFailed = true;
      }
    }
    markQrPrinted(restaurant.slug);
    downloadBlob(
      qrPdf({
        url,
        restaurantName: restaurant.name,
        reward: restaurant.rewardDescription,
        label: layout.label,
        heading: words.heading,
        line: words.line,
        foreground,
        background,
        logo: logoJpeg,
      }),
      `${restaurant.slug}-${layout.id}.pdf`,
    );
    setNotice(
      logoFailed
        ? "PDF downloaded at A4 size with the plain code, because the logo could not load."
        : "PDF downloaded at A4 size, ready to print.",
    );
  };

  return (
    <section className="qr-pack">
      <div className="qr-pack-controls">
        <label className="builder-field">
          Layout
          <select value={layoutId} onChange={(event) => setLayoutId(event.target.value as LayoutId)}>
            {LAYOUTS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        {logoVersion !== null && (
          <label className="builder-field">
            <input type="checkbox" checked={plain} onChange={(event) => setPlain(event.target.checked)} />
            Use plain QR code
          </label>
        )}
        <button className="builder-secondary no-print" onClick={() => {
            markQrPrinted(restaurant.slug);
            window.print();
          }}>
          Print this layout
        </button>
        <button className="builder-primary no-print" onClick={() => void downloadPng()}>
          Download PNG
        </button>
        <button className="builder-secondary no-print" onClick={downloadPdf}>
          Download PDF
        </button>
      </div>
      <section className="qr-words no-print" aria-labelledby="qr-words-title">
        <h2 id="qr-words-title">Words on your sign</h2>
        <p className="te-help">
          Write it your way. Leave a box empty to use our words. Your words are kept on this device.
        </p>
        <div className="builder-fields">
          <FormField label={`Big line · up to ${QR_WORD_LIMITS.heading} letters`}>
            <input
              value={own.heading ?? ourWords.heading}
              maxLength={QR_WORD_LIMITS.heading}
              onChange={(event) => setWord("heading", event.target.value)}
            />
          </FormField>
          <FormField label={`Small line · up to ${QR_WORD_LIMITS.line} letters`}>
            <input
              value={own.line ?? ourWords.line}
              maxLength={QR_WORD_LIMITS.line}
              onChange={(event) => setWord("line", event.target.value)}
            />
          </FormField>
          <FormField label={`Bottom note · up to ${QR_WORD_LIMITS.small} letters`}>
            <input
              value={own.small ?? ourWords.small}
              maxLength={QR_WORD_LIMITS.small}
              onChange={(event) => setWord("small", event.target.value)}
            />
          </FormField>
        </div>
        {ownWords && (
          <button
            type="button"
            className="builder-secondary"
            onClick={() => {
              setOwn({});
              saveQrWords(restaurant.slug, null);
            }}
          >
            Use our words again
          </button>
        )}
      </section>

      <p className="demo-data-note no-print">
        {layout.hint} The preview uses your card colours and logo. Every code points to{" "}
        <code>/r/{restaurant.slug}/join</code> with a tag for this layout.
      </p>

      <article
        className={`qr-print-card qr-layout-${layout.id}`}
        style={{
          background,
          color: foreground,
          borderColor: `color-mix(in oklab, ${foreground} 24%, ${background})`,
        }}
        aria-label={`${layout.label} preview`}
      >
        {restaurant.theme.logo && (
          <img className="qr-logo" src={restaurant.theme.logo} alt={`${restaurant.name} logo`} />
        )}
        <div
          className="qr-code"
          style={{ background }}
          dangerouslySetInnerHTML={{ __html: qrSvg(url, foreground, background, logo) }}
        />
        <div className="qr-copy">
          <span className="eyebrow" style={{ color: foreground }}>
            {restaurant.name}
          </span>
          <h2 style={{ color: foreground }}>{words.heading}</h2>
          <p style={{ color: foreground }}>{words.line}</p>
          <small>{words.small}</small>
        </div>
      </article>

      <p className="demo-data-note no-print">
        The QR image is the real code for this layout. Check one print before you order a stack.
      </p>
      {notice && (
        <p className="demo-data-note no-print" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
