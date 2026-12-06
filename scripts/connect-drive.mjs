#!/usr/bin/env node
/**
 * Connects Google Drive for photo / ID uploads, as the gym's own Google account.
 *
 *   npm run connect-drive -- ~/Downloads/client_secret_xxx.json
 *
 * 1. Opens a Google sign-in page in your browser. Sign in as the gym account
 *    and allow access. The app only gets the "drive.file" permission: it can
 *    see files it created itself, nothing else in your Drive.
 * 2. Creates a private folder "BodyFitness Gym – Member Files" (or reuses the
 *    one already in .env.local).
 * 3. Saves GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET,
 *    GOOGLE_OAUTH_REFRESH_TOKEN and GOOGLE_DRIVE_FOLDER_ID to .env.local.
 *    Nothing secret is printed.
 */
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { execFile } from "node:child_process";

const SCOPE = "https://www.googleapis.com/auth/drive.file";
const FOLDER_NAME = "BodyFitness Gym – Member Files";
const envPath = resolve(".env.local");

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

const arg = process.argv[2];
if (!arg) fail("Usage: npm run connect-drive -- <path-to-client_secret.json>");
let client;
try {
  const json = JSON.parse(readFileSync(resolve(arg.replace(/^~(?=$|\/)/, homedir())), "utf8"));
  client = json.installed ?? json.web;
} catch (err) {
  fail(`Could not read the OAuth client file: ${err.message}`);
}
if (!client?.client_id || !client?.client_secret) fail("That file is not a Google OAuth client (missing client_id / client_secret).");
if (!JSON.parse(readFileSync(resolve(arg.replace(/^~(?=$|\/)/, homedir())), "utf8")).installed) {
  fail('Create the OAuth client with Application type "Desktop app", then download its JSON again.');
}

const readEnv = () => (existsSync(envPath) ? readFileSync(envPath, "utf8") : "");
function envValue(name) {
  const m = readEnv().match(new RegExp(`^${name}=(.*)$`, "m"));
  return m ? m[1].trim().replace(/^"|"$/g, "") : "";
}
function writeEnv(values) {
  let env = readEnv();
  for (const [name, value] of Object.entries(values)) {
    const line = `${name}=${value}`;
    const re = new RegExp(`^${name}=.*$`, "m");
    env = re.test(env) ? env.replace(re, () => line) : `${env.replace(/\n?$/, "\n")}${line}\n`;
  }
  writeFileSync(envPath, env, { mode: 0o600 });
}

async function google(url, init) {
  let res;
  try {
    res = await fetch(url, init);
  } catch (err) {
    fail(
      `Couldn't reach Google (${err.cause?.code ?? err.message}). If this says ENOTFOUND, fix your Mac's DNS first ` +
        "(System Settings → Network → Wi-Fi → Details → DNS: 8.8.8.8 and 1.1.1.1).",
    );
  }
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, body };
}

// --- 1. Sign in (loopback redirect + PKCE) -----------------------------------
const verifier = randomBytes(48).toString("base64url");
const challenge = createHash("sha256").update(verifier).digest("base64url");
const state = randomBytes(16).toString("hex");

const code = await new Promise((done) => {
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    if (url.pathname !== "/") return res.writeHead(404).end();
    const ok = url.searchParams.get("state") === state && url.searchParams.get("code");
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(
      `<body style="font-family:system-ui;background:#0b0f0e;color:#f5f7f2;display:grid;place-items:center;height:100vh;margin:0">
       <div style="text-align:center"><h2 style="color:${ok ? "#b7f34a" : "#ef4444"}">${
         ok ? "Google Drive connected" : "Sign-in was cancelled or failed"
       }</h2><p>You can close this tab and go back to the Terminal.</p></div></body>`,
    );
    server.close();
    if (!ok) fail(`Sign-in didn't complete (${url.searchParams.get("error") ?? "state mismatch"}).`);
    done(url.searchParams.get("code"));
  });
  server.listen(0, "127.0.0.1", () => {
    const { port } = server.address();
    globalThis.redirectUri = `http://127.0.0.1:${port}`;
    const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    auth.search = new URLSearchParams({
      client_id: client.client_id,
      redirect_uri: globalThis.redirectUri,
      response_type: "code",
      scope: SCOPE,
      access_type: "offline",
      prompt: "consent",
      code_challenge: challenge,
      code_challenge_method: "S256",
      state,
    }).toString();
    console.log("\nOpening Google sign-in in your browser…");
    console.log("Sign in as the GYM account (the one that owns the spreadsheet).");
    console.log(`If nothing opens, paste this link into your browser:\n\n${auth}\n`);
    execFile(process.platform === "darwin" ? "open" : process.platform === "win32" ? "explorer" : "xdg-open", [auth.toString()], () => {});
  });
});

// --- 2. Exchange the code for a refresh token --------------------------------
const tok = await google("https://oauth2.googleapis.com/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({
    code,
    client_id: client.client_id,
    client_secret: client.client_secret,
    redirect_uri: globalThis.redirectUri,
    grant_type: "authorization_code",
    code_verifier: verifier,
  }),
});
if (!tok.ok || !tok.body.refresh_token) fail(`Google didn't return a refresh token (${tok.body.error_description ?? tok.status}).`);
if (!String(tok.body.scope ?? "").includes("drive.file")) fail("Drive access wasn't granted. Run the command again and tick the Drive permission.");
const H = { authorization: `Bearer ${tok.body.access_token}`, "content-type": "application/json" };

// --- 3. Private folder --------------------------------------------------------
let folderId = envValue("GOOGLE_DRIVE_FOLDER_ID");
if (folderId) {
  const check = await google(`https://www.googleapis.com/drive/v3/files/${folderId}?fields=id,trashed,capabilities(canAddChildren)`, { headers: H });
  if (!check.ok || check.body.trashed || !check.body.capabilities?.canAddChildren) folderId = "";
}
if (!folderId) {
  const made = await google("https://www.googleapis.com/drive/v3/files?fields=id", {
    method: "POST",
    headers: H,
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: "application/vnd.google-apps.folder" }),
  });
  if (!made.ok) fail(`Couldn't create the Drive folder (${made.body.error?.message ?? made.status}).`);
  folderId = made.body.id;
  console.log(`Created private folder "${FOLDER_NAME}" in your Google Drive.`);
} else {
  console.log("Reusing the Drive folder already set in .env.local.");
}

writeEnv({
  GOOGLE_OAUTH_CLIENT_ID: client.client_id,
  GOOGLE_OAUTH_CLIENT_SECRET: client.client_secret,
  GOOGLE_OAUTH_REFRESH_TOKEN: tok.body.refresh_token,
  GOOGLE_DRIVE_FOLDER_ID: folderId,
});

console.log("\n✔ Google Drive connected. Saved the Drive settings to .env.local.");
console.log("  Restart `npm run dev` to load them.\n");
