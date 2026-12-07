"use client";

import { formatTime } from "@/lib/time";
import { minutesToHhmm, useGymMinutes } from "@/lib/use-gym-clock";

/** Current gym time ("10:35 am"), ticking; renders nothing until hydrated. */
export function LiveClock({ timeZone }: { timeZone: string }) {
  const now = useGymMinutes(timeZone);
  if (now === null) return null;
  return (
    <>
      · <span className="tabular text-text">{formatTime(minutesToHhmm(now))}</span>
    </>
  );
}
