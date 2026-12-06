#!/usr/bin/env node
/**
 * Copies the Google service-account email and private key from the JSON key
 * file into .env.local, so you never have to paste the key by hand.
 *
 *   npm run set-google-key -- ~/Downloads/bodyfitness-gym-xxxx.json
 *
 * Only GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY are
 * changed; every other line in .env.local is left as it is. The key is never
 * printed.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { homedir } from "node:os";

const arg = process.argv[2];
if (!arg) {
  console.error("Usage: npm run set-google-key -- <path-to-service-account.json>");
  process.exit(1);
}
const jsonPath = resolve(arg.replace(/^~(?=$|\/)/, homedir()));
const envPath = resolve(".env.local");

let key;
try {
  key = JSON.parse(readFileSync(jsonPath, "utf8"));
} catch (err) {
  console.error(`Could not read ${jsonPath}: ${err.message}`);
  process.exit(1);
}
if (key.type !== "service_account" || !key.client_email || !key.private_key) {
  console.error("That file is not a Google service-account key (missing client_email / private_key).");
  process.exit(1);
}

const values = {
  GOOGLE_SERVICE_ACCOUNT_EMAIL: key.client_email,
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: `"${key.private_key.replace(/\n/g, "\\n")}"`,
};

let env = existsSync(envPath) ? readFileSync(envPath, "utf8") : "";
for (const [name, value] of Object.entries(values)) {
  const line = `${name}=${value}`;
  const re = new RegExp(`^${name}=.*$`, "m");
  env = re.test(env) ? env.replace(re, () => line) : `${env.replace(/\n?$/, "\n")}${line}\n`;
}
writeFileSync(envPath, env, { mode: 0o600 });

console.log(`Updated .env.local for ${key.client_email} (project ${key.project_id}).`);
console.log("Restart `npm run dev` to load the new values.");
