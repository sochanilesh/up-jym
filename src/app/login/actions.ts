"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeEqual, verifyPassword } from "@/lib/auth/password";
import { clearFailures, isLocked, recordFailure } from "@/lib/auth/rate-limit";
import { endSession, startSession } from "@/lib/auth/session";

export type LoginState = { error?: string; username?: string };

function safeNextPath(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  // Only allow same-site relative paths, never "//evil.com" or absolute URLs.
  // Browsers treat "/\\evil.com" like "//evil.com", so reject backslashes too.
  if (next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") && !next.startsWith("/login")) return next;
  return "/dashboard";
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    return { error: "Enter your username and password.", username };
  }

  const adminUser = process.env.ADMIN_USERNAME;
  const adminHash = process.env.ADMIN_PASSWORD_HASH;
  if (!adminUser || !adminHash || !process.env.SESSION_SECRET) {
    console.error("[auth] ADMIN_USERNAME, ADMIN_PASSWORD_HASH or SESSION_SECRET is not set.");
    return { error: "Login isn't configured yet. Check the server environment variables.", username };
  }

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  const lock = isLocked(ip);
  if (lock.locked) {
    return {
      error: `Too many failed attempts. Try again in ${lock.retryInMinutes} minute${lock.retryInMinutes === 1 ? "" : "s"}.`,
      username,
    };
  }

  const userOk = safeEqual(username, adminUser);
  const passOk = await verifyPassword(password, adminHash);

  if (!userOk || !passOk) {
    recordFailure(ip);
    return { error: "Incorrect username or password.", username };
  }

  clearFailures(ip);
  await startSession(adminUser);
  redirect(safeNextPath(formData.get("next")));
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/login");
}
