import "server-only";
import { createSign } from "node:crypto";

/**
 * Google service-account auth without the `googleapis` package: we sign a
 * short-lived JWT with the service account's private key and swap it for an
 * OAuth access token. Tokens are cached in memory until shortly before expiry.
 *
 * Credentials come only from server environment variables and never reach
 * the browser.
 */

const TOKEN_URL = "https://oauth2.googleapis.com/token";

export const SCOPES = {
  sheets: "https://www.googleapis.com/auth/spreadsheets",
  drive: "https://www.googleapis.com/auth/drive",
} as const;

type CachedToken = { token: string; expiresAt: number };
const tokenCache = new Map<string, CachedToken>();

export class GoogleConfigError extends Error {}

function credentials() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  // .env files store the key on one line with literal "\n" sequences.
  const key = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
  if (!email || !key) {
    throw new GoogleConfigError(
      "GOOGLE_SERVICE_ACCOUNT_EMAIL or GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY is not set.",
    );
  }
  if (!key.includes("BEGIN PRIVATE KEY")) {
    throw new GoogleConfigError("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY doesn't look like a private key.");
  }
  return { email, key };
}

const b64url = (input: string | Buffer) => Buffer.from(input).toString("base64url");

export async function getAccessToken(scopes: string[]): Promise<string> {
  const scope = scopes.join(" ");
  const cached = tokenCache.get(scope);
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;

  const { email, key } = credentials();
  const now = Math.floor(Date.now() / 1000);
  const unsigned =
    b64url(JSON.stringify({ alg: "RS256", typ: "JWT" })) +
    "." +
    b64url(JSON.stringify({ iss: email, scope, aud: TOKEN_URL, iat: now, exp: now + 3600 }));

  let signature: string;
  try {
    signature = createSign("RSA-SHA256").update(unsigned).sign(key, "base64url");
  } catch {
    throw new GoogleConfigError("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY could not be read. Re-run `npm run set-google-key`.");
  }

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
  };
  if (!res.ok || !body.access_token) {
    throw new GoogleConfigError(
      `Google rejected the service-account credentials (${body.error_description ?? res.status}).`,
    );
  }

  tokenCache.set(scope, {
    token: body.access_token,
    expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000,
  });
  return body.access_token;
}
