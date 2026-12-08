"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

const AVATAR = [
  "bg-primary/15 text-primary",
  "bg-info/15 text-[#38bdf8]",
  "bg-accent/15 text-[#a78bfa]",
  "bg-success/15 text-success",
  "bg-warning/15 text-warning",
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

/** Photo if it loads; otherwise (no photo, or Drive unreachable) the coloured initials. */
export function MemberAvatar({
  id,
  name,
  photoUrl,
  size = "md",
}: {
  id: string;
  name: string;
  photoUrl: string | null;
  size?: "md" | "lg";
}) {
  const box = size === "lg" ? "h-11 w-11 text-sm" : "h-9 w-9 text-xs";
  const [failed, setFailed] = useState<string | null>(null);
  if (photoUrl && failed !== photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- private, auth-checked file
      <img
        src={photoUrl}
        alt=""
        loading="lazy"
        onError={() => setFailed(photoUrl)}
        className={cn("shrink-0 rounded-full object-cover ring-1 ring-white/10", box)}
      />
    );
  }
  return (
    <span
      className={cn("flex shrink-0 items-center justify-center rounded-full font-bold", box, avatarClass(id))}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

function avatarClass(id: string): string {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR[h % AVATAR.length];
}
