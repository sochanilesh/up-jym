/** The gym's local time zone. All "today" calculations use this, not the server's zone. */
export const GYM_TIMEZONE = process.env.GYM_TIMEZONE || "Asia/Kolkata";

export function formatLongDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: GYM_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function greeting(date: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", { timeZone: GYM_TIMEZONE, hour: "numeric", hourCycle: "h23" }).format(date),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** Current time in the gym's zone as "HH:MM" (24-hour). */
export function nowTime(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: GYM_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("hour")}:${get("minute")}`;
}

/** "18:05" → "6:05 pm" */
export function formatTime(hhmm: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return hhmm || "—";
  const h = Number(m[1]);
  const suffix = h < 12 ? "am" : "pm";
  return `${h % 12 === 0 ? 12 : h % 12}:${m[2]} ${suffix}`;
}

/** 95 → "1 h 35 min" */
export function formatDuration(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes) || minutes < 0) return "—";
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

/** Minutes from "HH:MM" to "HH:MM", `dayGap` days later. */
export function minutesBetween(fromHhmm: string, toHhmm: string, dayGap = 0): number | null {
  const parse = (t: string) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(t);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const a = parse(fromHhmm);
  const b = parse(toHhmm);
  if (a === null || b === null) return null;
  return dayGap * 1440 + b - a;
}

/** 17 → "5 PM" (hour of day, 24-hour). */
export function hourLabel(h: number): string {
  const suffix = h < 12 || h === 24 ? "AM" : "PM";
  return `${h % 12 === 0 ? 12 : h % 12} ${suffix}`;
}
