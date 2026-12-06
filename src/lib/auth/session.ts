import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  createSessionToken,
  verifySessionToken,
} from "./session-token";

export type Admin = { username: string };

/**
 * Data Access Layer entry point. Every protected page, Server Action and
 * Route Handler must call this — proxy.ts is only an early, optimistic check.
 */
export const requireAdmin = cache(async (): Promise<Admin> => {
  const admin = await getAdmin();
  if (!admin) redirect("/login");
  return admin;
});

export async function getAdmin(): Promise<Admin | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const payload = await verifySessionToken(token);
  return payload ? { username: payload.sub } : null;
}

export async function startSession(username: string): Promise<void> {
  const token = await createSessionToken(username);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
