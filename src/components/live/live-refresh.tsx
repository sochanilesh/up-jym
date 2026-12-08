"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Re-fetches the page's server data every `seconds` while the tab is visible
 * and online, and right away when the tab comes back into view. Typing in
 * search boxes and filters is kept, because client state survives a refresh.
 * Shows a small "Live" pill.
 */
export function LiveRefresh({ seconds = 30, label = "Live" }: { seconds?: number; label?: string }) {
  const router = useRouter();

  useEffect(() => {
    let last = Date.now();
    const refresh = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      last = Date.now();
      router.refresh();
    };
    const id = window.setInterval(refresh, seconds * 1000);
    const onVisible = () => {
      // Coming back to the tab after a while: update now.
      if (document.visibilityState === "visible" && Date.now() - last > 10_000) refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refresh);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", refresh);
    };
  }, [router, seconds]);

  return (
    <span
      className="inline-flex items-center gap-2 rounded-full bg-success/15 px-3 py-1 ring-1 ring-inset ring-success/20 text-xs font-semibold text-success"
      title={`Updates automatically every ${seconds} seconds`}
    >
      <span className="live-dot h-2 w-2 rounded-full bg-success" aria-hidden />
      {label}
    </span>
  );
}
