"use client";

import { useEffect } from "react";

/**
 * Puts the "waiting on you" count in the browser tab title, e.g.
 * "(3) Legg Tutoring", and on the app icon when the portal is installed as
 * a desktop app (Chrome/Edge on Windows show it on the taskbar).
 */
export default function AttentionBadge({ count }: { count: number }) {
  useEffect(() => {
    const apply = () => {
      const base = document.title.replace(/^\(\d+\)\s*/, "");
      document.title = count > 0 ? `(${count}) ${base}` : base;
    };
    apply();
    // Page titles change on navigation; reapply after Next sets the new one.
    const t = window.setTimeout(apply, 300);

    const nav = navigator as Navigator & {
      setAppBadge?: (n?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (count > 0) nav.setAppBadge?.(count).catch(() => {});
    else nav.clearAppBadge?.().catch(() => {});

    return () => window.clearTimeout(t);
  }, [count]);

  return null;
}
