#!/usr/bin/env node
/**
 * Generates ADMIN_PASSWORD_HASH for .env.local / Vercel.
 *
 *   npm run hash-password            create a new hash (asks twice to avoid typos)
 *   npm run check-password           test a password against the hash in .env.local
 *
 * Typed characters are hidden. The password is never written anywhere.
 */
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";

const checkMode = process.argv.includes("--check");

function hash(password) {
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, 64);
  return `scrypt:${salt.toString("hex")}:${key.toString("hex")}`;
}

function verify(password, stored) {
  const [scheme, saltHex, hashHex] = stored.split(":");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}

let pipedLines = null;
async function ask(prompt) {
  if (!process.stdin.isTTY) {
    if (!pipedLines) {
      let data = "";
      for await (const chunk of process.stdin) data += chunk;
      pipedLines = data.split(/\r?\n/);
    }
    return pipedLines.shift() ?? "";
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  process.stdout.write(prompt);
  rl._writeToOutput = () => {}; // hide typed characters
  const answer = await new Promise((resolve) => rl.question("", resolve));
  rl.close();
  process.stdout.write("\n");
  return answer;
}

function readEnvLocal() {
  try {
    const text = readFileSync(".env.local", "utf8");
    const get = (name) => text.match(new RegExp(`^${name}=(.*)$`, "m"))?.[1]?.trim().replace(/^["']|["']$/g, "");
    return { user: get("ADMIN_USERNAME"), hash: get("ADMIN_PASSWORD_HASH") };
  } catch {
    return {};
  }
}

if (checkMode) {
  const env = readEnvLocal();
  if (!env.hash) {
    console.error("No ADMIN_PASSWORD_HASH found in .env.local (run this from the project folder).");
    process.exit(1);
  }
  console.log(`Username in .env.local: "${env.user ?? "(missing)"}"`);
  const pw = await ask("Password to test (hidden): ");
  if (verify(pw, env.hash)) {
    console.log("✅ Password matches. Sign in with the username above and this password.");
  } else {
    console.log("❌ Password does NOT match the hash in .env.local. Run `npm run hash-password` to set a new one.");
    process.exitCode = 1;
  }
} else {
  const first = await ask("New admin password, min 10 characters (hidden): ");
  if (first.length < 10) {
    console.error("Password must be at least 10 characters.");
    process.exit(1);
  }
  const second = await ask("Type it again to confirm (hidden): ");
  if (first !== second) {
    console.error("The two passwords didn't match. Nothing was generated — please try again.");
    process.exit(1);
  }
  console.log(`\nCopy this line into .env.local (replace the existing one), then restart \`npm run dev\`:\n\nADMIN_PASSWORD_HASH=${hash(first)}\n`);
}
