// NeuroShine server: serves the site, handles accounts and answers questions (see assistant.js).
// Run "npm install" once for the AI assistant. Everything else works without it.
// Run with: node server/server.js   (Node 22.13 or newer)
//
// Add --open to open the site in Chrome, or the default browser, once it's ready. VS Code's Run does this (.vscode/launch.json).
//
// Settings (environment variables):
//   PORT         default 5178
//   HOST         default 127.0.0.1 (this computer only). Use 0.0.0.0 on a web host.
//   DATA_DIR     where accounts are stored. Keep it out of the website folder and out of synced folders.
//   PUBLIC_HTTPS set to 1 when the site is served over HTTPS. Required before going public.
//   TRUST_PROXY  set to 1 only behind a proxy that sets X-Forwarded-For.
//   IP_HEADER    with TRUST_PROXY: the header that holds the visitor's address, if not X-Forwarded-For. On Render: cf-connecting-ip.
//   SITE_URL     the site's public address, like https://example.org. Adds links to email alerts.
//   MAIL_...     email alerts. See email.js: "node server/email.js" sets them up on your own computer.
"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { DatabaseSync } = require("node:sqlite");
const assistant = require("./assistant.js");

const ROOT = path.join(__dirname, "..");
const PORT = Number(process.env.PORT) || 5178;
const HOST = process.env.HOST || "127.0.0.1";
const HTTPS = process.env.PUBLIC_HTTPS === "1";
const PROXY = process.env.TRUST_PROXY === "1", IP_HEADER = (process.env.IP_HEADER || "x-forwarded-for").toLowerCase();
// In the user's own folder, not AppData: apps installed from the Microsoft Store get a private copy of AppData, so accounts would differ between them.
const DATA_DIR = process.env.DATA_DIR || path.join(os.homedir(), ".spectrumspark");

const HOUR = 3600e3;
const COOKIE = HTTPS ? "__Host-ss" : "ss";
const MIN_PASSWORD = 12, MAX_PASSWORD = 128;

// ---------- Database ----------
fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(path.join(DATA_DIR, "accounts.db"));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA secure_delete = ON;
  PRAGMA busy_timeout = 3000;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL DEFAULT '',
    password TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS saved (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    center_id TEXT NOT NULL,
    saved_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, center_id)
  );
`);
const q = {
  addUser: db.prepare("INSERT INTO users (email, name, password, created_at) VALUES (?, ?, ?, ?)"),
  byEmail: db.prepare("SELECT * FROM users WHERE email = ?"),
  setPassword: db.prepare("UPDATE users SET password = ? WHERE id = ?"),
  delUser: db.prepare("DELETE FROM users WHERE id = ?"),
  addSession: db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)"),
  session: db.prepare("SELECT u.*, s.token_hash FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?"),
  delSession: db.prepare("DELETE FROM sessions WHERE token_hash = ?"),
  delSessions: db.prepare("DELETE FROM sessions WHERE user_id = ?"),
  saved: db.prepare("SELECT center_id FROM saved WHERE user_id = ? ORDER BY saved_at, rowid"),
  save: db.prepare("INSERT OR IGNORE INTO saved (user_id, center_id, saved_at) VALUES (?, ?, ?)"),
  unsave: db.prepare("DELETE FROM saved WHERE user_id = ? AND center_id = ?"),
  expire: db.prepare("DELETE FROM sessions WHERE expires_at <= ?")
};

// Hospital IDs that can be saved, read from the same file the website uses.
const CENTER_IDS = new Set([...fs.readFileSync(path.join(ROOT, "js", "data-centers.js"), "utf8").matchAll(/^\s*\{ id: "([a-z0-9-]+)"/gm)].map((m) => m[1]));

// ---------- Passwords: salted scrypt. The password itself is never stored or logged. ----------
const COST = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
let running = 0;
const waiting = [];
async function scrypt(password, salt) {
  if (running >= 2) {
    if (waiting.length >= 50) throw new HttpError(503, "The site is busy. Please try again in a minute.");
    await new Promise((go) => waiting.push(go));
  } else running++;
  try {
    return await new Promise((ok, no) => crypto.scrypt(password.normalize("NFC"), salt, 32, COST, (e, k) => (e ? no(e) : ok(k))));
  } finally {
    const next = waiting.shift();
    if (next) next(); else running--;
  }
}
async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  return `scrypt$${COST.N}$${COST.r}$${COST.p}$${salt.toString("base64")}$${(await scrypt(password, salt)).toString("base64")}`;
}
async function checkPassword(password, stored) {
  const [, , , , salt, key] = stored.split("$");
  return crypto.timingSafeEqual(await scrypt(password, Buffer.from(salt, "base64")), Buffer.from(key, "base64"));
}
// Checked when an email isn't registered, so both cases take the same time.
const DUMMY = `scrypt$0$0$0$${crypto.randomBytes(16).toString("base64")}$${crypto.randomBytes(32).toString("base64")}`;

// ---------- Limits on repeated attempts (kept in memory) ----------
const hits = new Map();
function limit(key, max, windowMs, message) {
  const now = Date.now();
  let h = hits.get(key);
  if (!h || h.until <= now) hits.set(key, (h = { n: 0, until: now + windowMs }));
  if (++h.n > max) throw new HttpError(429, message || "Too many attempts. Please wait 15 minutes and try again.");
}
setInterval(() => {
  const now = Date.now();
  for (const [k, h] of hits) if (h.until <= now) hits.delete(k);
  q.expire.run(now);
}, 10 * 60e3).unref();

// ---------- Helpers ----------
class HttpError extends Error { constructor(status, message, field) { super(message); this.status = status; this.field = field; } }
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const HEADERS = {
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'self'; frame-src 'self'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  ...(HTTPS && { "Strict-Transport-Security": "max-age=31536000" })
};
function send(res, status, body, extra) {
  res.writeHead(status, { ...HEADERS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra });
  res.end(JSON.stringify(body));
}
function ip(req) {
  const f = PROXY && String(req.headers[IP_HEADER] || req.headers["x-forwarded-for"] || "").split(",").pop().trim();
  return f || req.socket.remoteAddress;
}
function token(req) {
  const m = (req.headers.cookie || "").split(/;\s*/).find((c) => c.startsWith(COOKIE + "="));
  return m ? m.slice(COOKIE.length + 1) : "";
}
function currentUser(req) { const t = token(req); return t ? q.session.get(sha(t), Date.now()) : undefined; }
function cookie(value, maxAge) {
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax${HTTPS ? "; Secure" : ""}${maxAge === undefined ? "" : `; Max-Age=${maxAge}`}`;
}
// A new random token on every sign-in. Only its hash is stored.
function startSession(req, userId, remember) {
  const old = token(req);
  if (old) q.delSession.run(sha(old));
  const t = crypto.randomBytes(32).toString("base64url");
  const life = remember ? 30 * 24 * HOUR : 12 * HOUR;
  q.addSession.run(sha(t), userId, Date.now() + life);
  return { "Set-Cookie": cookie(t, remember ? life / 1000 : undefined) };
}
async function readJson(req, max = 8192) {
  if (!/^application\/json\b/i.test(req.headers["content-type"] || "")) throw new HttpError(415, "Unsupported request.");
  // Only our own pages may change anything.
  const origin = req.headers.origin;
  let same = !origin;
  try { same = same || new URL(origin).host === req.headers.host; } catch { /* stays false */ }
  if (!same) throw new HttpError(403, "Request blocked.");
  const parts = []; let size = 0;
  for await (const c of req) { if ((size += c.length) > max) throw new HttpError(413, "Request too large."); parts.push(c); }
  let body;
  try { body = JSON.parse(Buffer.concat(parts).toString("utf8")); } catch { throw new HttpError(400, "Bad request."); }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Bad request.");
  return body;
}
const str = (v) => (typeof v === "string" ? v : "");
function cleanEmail(v) {
  const e = str(v).trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>".]{2,}$/.test(e)) throw new HttpError(400, "Enter a full email address, like name@example.com.", "email");
  return e;
}
function checkNew(password, email, field) {
  const p = str(password), low = p.toLowerCase();
  if (p.length < MIN_PASSWORD) throw new HttpError(400, `Use at least ${MIN_PASSWORD} characters. Three or four random words work well.`, field);
  if (p.length > MAX_PASSWORD) throw new HttpError(400, `Use ${MAX_PASSWORD} characters or fewer.`, field);
  const base = low.replace(/[^a-z]/g, "");
  if (new Set(low).size < 5 || low.includes(email.split("@")[0]) && email.split("@")[0].length > 3 ||
      /^(password|passwordpassword|qwertyuiop|qwertyuiopasdf|letmein|iloveyou|welcome|admin|administrator|neuroshine|spectrumspark)*$/.test(base) ||
      "01234567890123456789".includes(low)) {
    throw new HttpError(400, "That password is easy to guess. Try three or four random words.", field);
  }
  return p;
}
const view = (u) => ({ email: u.email, name: u.name, createdAt: u.created_at, hospital: services.hasPage(u.id), owner: services.isOwner(u.id) });
function need(req) { const u = currentUser(req); if (!u) throw new HttpError(401, "Please sign in again."); return u; }

// ---------- Account routes ----------
const API = {
  "GET /api/me": async (req, res) => { const u = currentUser(req); send(res, 200, { user: u ? view(u) : null }); },

  "POST /api/signup": async (req, res) => {
    const b = await readJson(req);
    const email = cleanEmail(b.email);
    const name = str(b.name).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 60);
    const password = checkNew(b.password, email, "password");
    const page = b.hospital && typeof b.hospital === "object" ? services.details(b.hospital) : null; // hospital staff register both at once
    if (b.age13 !== true) throw new HttpError(400, "You need to be 13 or older to make an account.", "age13");
    limit("signup|" + ip(req), 10, HOUR);
    const hash = await hashPassword(password);
    let id;
    try {
      id = services.together(() => {
        const user = q.addUser.run(email, name, hash, Date.now()).lastInsertRowid;
        if (page) services.savePage(user, page);
        return user;
      });
    } catch (e) {
      if (/UNIQUE/.test(e.message)) throw new HttpError(409, "There's already an account with this email. Sign in, or choose a new password if you've forgotten it.", "email");
      throw e;
    }
    send(res, 201, { user: view(q.byEmail.get(email)) }, startSession(req, id, false));
  },

  "POST /api/login": async (req, res) => {
    const b = await readJson(req);
    const email = cleanEmail(b.email), password = str(b.password).slice(0, MAX_PASSWORD + 1);
    if (!password) throw new HttpError(400, "Enter your password.", "password");
    const key = `login|${ip(req)}|${email}`;
    limit("login|" + ip(req), 60, 15 * 60e3);
    limit(key, 10, 15 * 60e3);
    const user = q.byEmail.get(email);
    const ok = await checkPassword(password, user ? user.password : DUMMY);
    if (!user || !ok) throw new HttpError(401, "That email and password don't match. Check both and try again.");
    hits.delete(key);
    send(res, 200, { user: view(user) }, startSession(req, user.id, b.remember === true));
  },

  "POST /api/logout": async (req, res) => {
    await readJson(req);
    const t = token(req);
    if (t) q.delSession.run(sha(t));
    send(res, 200, { ok: true }, { "Set-Cookie": cookie("", 0) });
  },

  "GET /api/saved": async (req, res) => send(res, 200, { saved: q.saved.all(need(req).id).map((r) => r.center_id) }),

  "POST /api/saved": async (req, res) => {
    const b = await readJson(req), u = need(req), id = str(b.id);
    if (b.saved === false) q.unsave.run(u.id, id);
    else if (b.saved === true && CENTER_IDS.has(id)) q.save.run(u.id, id, Date.now());
    else throw new HttpError(400, "We couldn't find that hospital.");
    send(res, 200, { ok: true });
  },

  "POST /api/password": async (req, res) => {
    const b = await readJson(req), u = need(req);
    limit("confirm|" + u.id, 10, 15 * 60e3);
    if (!(await checkPassword(str(b.current).slice(0, MAX_PASSWORD + 1), u.password))) throw new HttpError(403, "That isn't your current password.", "current");
    const hash = await hashPassword(checkNew(b.password, u.email, "password"));
    q.setPassword.run(hash, u.id);
    q.delSessions.run(u.id); // signs out every other device
    hits.delete("confirm|" + u.id);
    send(res, 200, { ok: true }, startSession(req, u.id, false));
  },

  "POST /api/delete": async (req, res) => {
    const b = await readJson(req), u = need(req);
    limit("confirm|" + u.id, 10, 15 * 60e3);
    if (!(await checkPassword(str(b.password).slice(0, MAX_PASSWORD + 1), u.password))) throw new HttpError(403, "That isn't your password.", "password");
    services.closePage(u.id); // tells patients with open bookings
    q.delUser.run(u.id);
    send(res, 200, { ok: true }, { "Set-Cookie": cookie("", 0) });
  },

  // The answer is sent in pieces, one JSON object per line. Questions are never logged. Only /api/chats stores them, for signed-in people.
  "POST /api/ask": async (req, res) => {
    const b = await readJson(req, 64 * 1024), messages = assistant.clean(b.messages);
    if (!messages) throw new HttpError(400, "Type a question first.");
    limit("ask|" + ip(req), 30, 15 * 60e3, "That's a lot of questions at once. Please wait 15 minutes and try again. In danger? Call 911, or call or text 988.");
    const stop = new AbortController();
    res.on("close", () => stop.abort());
    res.writeHead(200, { ...HEADERS, "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" });
    await assistant.answer(messages, (o) => { if (!res.destroyed) res.write(JSON.stringify(o) + "\n"); }, stop.signal, str(b.mode));
    res.end();
  }
};

// Email alerts, hospital pages, bookings, saved chats and the booking helper
const alerts = require("./alerts.js")(db, { HttpError, readJson, need, send, limit, str });
const services = require("./services.js")(db, { HttpError, readJson, need, send, limit, str, danger: assistant.danger, tell: alerts.tell });
const helper = require("./booking-helper.js")(db, { HttpError, readJson, send, limit, ip, str, assistant, openSlots: services.openSlots });
// Parents finding each other, and choosing a new password after forgetting the old one
const community = require("./community.js")(db, { HttpError, readJson, need, send, limit, str, isOwner: services.isOwner, tell: alerts.tell });
const reset = require("./reset.js")(db, {
  HttpError, readJson, send, limit, ip, str, cleanEmail, checkNew, byEmail: (e) => q.byEmail.get(e),
  savePassword: async (req, res, user, password) => {
    q.setPassword.run(await hashPassword(password), user.id);
    q.delSessions.run(user.id); // signs out every other device
    for (const k of hits.keys()) if (k.startsWith("login|") && k.endsWith("|" + user.email)) hits.delete(k); // earlier wrong guesses no longer count
    send(res, 200, { user: view(user) }, startSession(req, user.id, false));
  }
});
const nearby = require("./nearby.js")({ HttpError, readJson, send, limit, ip, str });
Object.assign(API, nearby.routes, alerts.routes, services.routes, helper.routes, community.routes, reset.routes);

// ---------- Website files: only these shapes of path are ever served ----------
const TYPES = { html: "text/html", css: "text/css", js: "text/javascript" };
function serve(req, res, url) {
  const p = url === "/" ? "/index.html" : url;
  const m = /^\/(?:[a-z0-9-]+\.(html)|css\/[a-z0-9-]+\.(css)|js\/[a-z0-9-]+\.(js))$/.exec(p);
  if (!m) return notFound(res);
  fs.readFile(path.join(ROOT, p), (err, data) => {
    if (err) return notFound(res);
    res.writeHead(200, { ...HEADERS, "Content-Type": TYPES[m[1] || m[2] || m[3]] + "; charset=utf-8", "Cache-Control": "no-cache" });
    res.end(req.method === "HEAD" ? undefined : data);
  });
}
function notFound(res) {
  res.writeHead(404, { ...HEADERS, "Content-Type": "text/html; charset=utf-8" });
  res.end('<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Page not found</title><h1>Page not found</h1><p><a href="/">Go to NeuroShine</a></p></html>');
}

const server = http.createServer(async (req, res) => {
  const url = req.url.split("?")[0];
  try {
    if (url.startsWith("/api/")) {
      const route = Object.hasOwn(API, `${req.method} ${url}`) && API[`${req.method} ${url}`];
      if (!route) throw new HttpError(404, "Not found.");
      return await route(req, res);
    }
    if (req.method !== "GET" && req.method !== "HEAD") return notFound(res);
    serve(req, res, url);
  } catch (e) {
    if (!(e instanceof HttpError)) console.error(e.message);
    if (!res.headersSent) send(res, e.status || 500, { error: e.status ? e.message : "Something went wrong on our side. Please try again.", field: e.field });
  }
});
server.requestTimeout = 30e3;

function openSite(url) {
  if (!process.argv.includes("--open")) return;
  const chrome = [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA].some((d) => d && fs.existsSync(path.join(d, "Google/Chrome/Application/chrome.exe")));
  const [cmd, args] = process.platform === "win32" ? ["cmd.exe", ["/d", "/c", "start", "", ...(chrome ? ["chrome"] : []), url]] : [process.platform === "darwin" ? "open" : "xdg-open", [url]];
  spawn(cmd, args, { stdio: "ignore", windowsHide: true }).on("error", () => console.log("Open this address in your browser: " + url));
}
// The address is taken. If that's this site, already started somewhere else, use it.
server.on("error", async (e) => {
  if (e.code !== "EADDRINUSE") throw e;
  const url = `http://localhost:${PORT}`;
  const ours = await fetch(`http://127.0.0.1:${PORT}/api/me`, { signal: AbortSignal.timeout(3000) }).then((r) => r.json()).then((d) => "user" in d).catch(() => false);
  console.log(ours ? `NeuroShine is already running. Open ${url}` : `Another program is using port ${PORT}. Close it, or set PORT to another number.`);
  if (ours) openSite(url);
  process.exitCode = ours ? 0 : 1;
});
server.listen(PORT, HOST, () => {
  const url = `http://localhost:${server.address().port}`;
  console.log(`NeuroShine is running at ${url}`);
  openSite(url);
});
