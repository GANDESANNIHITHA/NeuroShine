// Sends email through your own mail account (SMTP over TLS). No extra packages.
//
// Set it up, in a terminal in this folder:
//   node server/email.js        asks for the address and password, sends a test email, then saves them
//   node server/email.js off    forgets them and stops all emails
//
// They're saved in email.json in the data folder (%USERPROFILE%\.spectrumspark), never in the website folder.
// On a web host, set these environment variables instead:
//   MAIL_USER, MAIL_PASSWORD, MAIL_HOST (default smtp.gmail.com), MAIL_PORT (default 465), MAIL_FROM (default MAIL_USER)
"use strict";
const fs = require("node:fs"), path = require("node:path"), os = require("node:os"), net = require("node:net"), tls = require("node:tls"), crypto = require("node:crypto");

const DIR = process.env.DATA_DIR || path.join(os.homedir(), ".spectrumspark"), FILE = path.join(DIR, "email.json");
// Plain addresses only, so nothing in one can be read as a mail command or a second address.
const ADDRESS = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
const TIMEOUT = 20e3;

// Read every time, so setting it up doesn't need a restart.
function settings() {
  const e = process.env;
  let s = { user: e.MAIL_USER, password: e.MAIL_PASSWORD, host: e.MAIL_HOST, port: e.MAIL_PORT, from: e.MAIL_FROM };
  if (!s.user) { try { s = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return null; } }
  if (!s || !s.user || !s.password) return null;
  s = { user: s.user, password: s.password, host: s.host || "smtp.gmail.com", port: Number(s.port) || 465, from: s.from || s.user };
  return ADDRESS.test(s.from) ? s : null;
}

// final: trying again won't help
function fail(message, final) { const e = new Error(message); e.final = !!final; return e; }

async function deliver(s, to, subject, text) {
  if (!ADDRESS.test(to)) throw fail("that address can't receive our emails", true);
  // Always encrypted, except to a mail program on this same computer.
  const sock = s.host === "127.0.0.1" ? net.connect(s.port, s.host) : tls.connect({ host: s.host, port: s.port, servername: s.host });
  let buf = "", broken = null, wake = null;
  const stop = (e) => { broken = broken || e; if (wake) wake(); };
  const timer = setTimeout(() => { stop(fail("the mail server took too long")); sock.destroy(); }, TIMEOUT);
  sock.setEncoding("utf8");
  sock.on("data", (d) => { buf += d; if (wake) wake(); });
  sock.on("error", (e) => stop(fail("couldn't connect to the mail server (" + (e.code || "error") + ")")));
  sock.on("close", () => stop(fail("the mail server closed the connection")));
  // Sends one command and checks the reply. Errors name the step and the reply's number only: the rest may hold an address.
  async function step(name, command, want) {
    if (command !== null) sock.write(command + "\r\n");
    for (;;) {
      const m = /^(?:\d{3}-[^\n]*\n)*(\d{3})(?: [^\n]*)?\r?\n/.exec(buf);
      if (m) {
        buf = buf.slice(m[0].length);
        if (m[1][0] === want) return;
        if (name === "sign-in") throw fail("the mail server refused the address or password. Gmail needs an app password, not your normal one. To try again, run: node server/email.js", m[1][0] === "5");
        throw fail(`the mail server said no at "${name}" (${m[1]})`, m[1][0] === "5");
      }
      if (broken) throw broken;
      await new Promise((go) => { wake = go; });
      wake = null;
    }
  }
  try {
    await step("hello", null, "2");
    await step("hello", "EHLO localhost", "2");
    await step("sign-in", "AUTH PLAIN " + Buffer.from(`\0${s.user}\0${s.password}`).toString("base64"), "2");
    await step("sender", `MAIL FROM:<${s.from}>`, "2");
    await step("recipient", `RCPT TO:<${to}>`, "2");
    await step("message", "DATA", "3");
    const body = Buffer.from(text.replace(/\r?\n/g, "\r\n")).toString("base64").replace(/.{76}/g, "$&\r\n");
    await step("message", [
      `From: NeuroShine <${s.from}>`, `To: <${to}>`, "Subject: " + subject, "Date: " + new Date().toUTCString().replace("GMT", "+0000"),
      `Message-ID: <${crypto.randomUUID()}@${s.from.split("@")[1]}>`, "Auto-Submitted: auto-generated", "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "", body, "."
    ].join("\r\n"), "2");
    sock.write("QUIT\r\n");
  } finally {
    clearTimeout(timer);
    sock.end();
    setTimeout(() => sock.destroy(), 2000).unref();
  }
}

module.exports = {
  ready: () => !!settings(),
  can: (to) => ADDRESS.test(to),
  send: async (to, subject, text) => { const s = settings(); if (!s) throw fail("email isn't set up", true); return deliver(s, to, subject, text); }
};

// ---------- Setup in the terminal ----------
function ask(question, hidden) {
  return new Promise((ok) => {
    const input = process.stdin;
    let typed = "";
    process.stdout.write(question);
    input.setRawMode(true);
    input.setEncoding("utf8");
    input.resume();
    input.on("data", function read(chunk) {
      for (const c of chunk) {
        if (c === "\u0003") { process.stdout.write("\nStopped. Nothing was saved.\n"); process.exit(1); }
        if (c === "\r" || c === "\n") {
          input.off("data", read);
          input.setRawMode(false);
          input.pause();
          process.stdout.write("\n");
          return ok(typed.trim());
        }
        if (c === "\u007f" || c === "\b") { if (typed) { typed = typed.slice(0, -1); process.stdout.write("\b \b"); } }
        else if (c >= " ") { typed += c; process.stdout.write(hidden ? "*" : c); }
      }
    });
  });
}
async function setup() {
  if (process.argv[2] === "off") {
    fs.rmSync(FILE, { force: true });
    return console.log("Email is off. The saved address and password were deleted from this computer.");
  }
  if (!process.stdin.isTTY) return console.log("Run this in a terminal window: node server/email.js");
  console.log("Email alerts for NeuroShine\n\nWith Gmail, use an app password, not your normal password. Turn on 2-Step Verification, then make one at\nhttps://myaccount.google.com/apppasswords\n");
  const user = await ask("Email address to send from: ");
  if (!ADDRESS.test(user)) return console.log("That doesn't look like an email address. Nothing was saved.");
  const host = (await ask("Mail server (press Enter for Gmail): ")) || "smtp.gmail.com";
  let password = await ask("App password (hidden): ", true);
  if (host === "smtp.gmail.com") password = password.replace(/\s/g, ""); // Google shows it in groups of four
  if (!password) return console.log("No password was entered. Nothing was saved.");
  console.log("Sending a test email to " + user + "...");
  try {
    await deliver({ user, password, host, port: 465, from: user }, user, "NeuroShine email alerts work", "This is a test from your NeuroShine site.\n\nPeople can now turn on email alerts in My bookings and For hospitals.\n");
  } catch (e) { return console.log("It didn't work: " + e.message + "\nNothing was saved."); }
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(FILE, JSON.stringify({ user, password, host, port: 465 }), { mode: 0o600 });
  console.log("It worked. Check that inbox, and its spam folder.\nSaved in " + FILE + ". Anyone who can open that file can send email as you, so don't share it.");
}
if (require.main === module) setup();
