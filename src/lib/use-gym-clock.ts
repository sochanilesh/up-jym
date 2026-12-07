"use client";

import { useSyncExternalStore } from "react";

/** Minutes since midnight in the gym's time zone (0–1439). */
function gymMinutes(timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get("hour") * 60 + get("minute");
}

function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 10_000);
  return () => window.clearInterval(id);
}

/**
 * The gym's current time of day in minutes, updated every few seconds.
 * Returns null during server rendering / hydration so markup always matches.
 */
export function useGymMinutes(timeZone: string): number | null {
  return useSyncExternalStore(
    subscribe,
    () => gymMinutes(timeZone),
    () => null,
  );
}

/** "HH:MM" → minutes since midnight, or null. */
export function hhmmToMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

export function minutesToHhmm(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}
