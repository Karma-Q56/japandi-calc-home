import { useEffect, useState } from "react";
import { getBannerPreviewFn } from "@/server/live-banner-fns";

/**
 * The owner's own banner picture for previews. The public address only works once the page is
 * published, so the owner reads it through their session instead.
 */
export function useBannerPreview(hasBanner: boolean): [string | null, (next: string | null) => void] {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!hasBanner) return;
    let cancelled = false;
    getBannerPreviewFn()
      .then((value) => {
        if (!cancelled) setUrl(value);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [hasBanner]);
  return [url, setUrl];
}
