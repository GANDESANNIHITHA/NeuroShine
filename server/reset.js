// "Forgot your password?" (forgot.html). server.js adds these routes to its own.
// People get a 6-digit code, then choose a new password. Two ways to get a code:
//   1. By email, once email is set up (node server/email.js).
//   2. From someone at this computer, who runs:   node server/reset.js   or   node server/reset.js person@example.com
//      Make sure you really know who is asking: the code lets them into that account.
"use strict";
const crypto = require("node:crypto");

const LIFE = 15 * 60e3, OWNER_LIFE = 60 * 60e3, TRIES = 5;
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");

// Codes are kept in the database, as a hash, so the command and the website share them.
function store(db) {
  db.exec("CREATE TABLE IF NOT EXISTS resets (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, code_hash TEXT NOT NULL, until INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0)");
  const set = db.prepare("INSERT INTO resets (user_id, code_hash, until, tries) VALUES (?, ?, ?, 0) ON CONFLICT (user_id) DO UPDATE SET code_hash = excluded.code_hash, until = excluded.until, tries = 0");
  return {
    make(userId, life) {
      const code = String(crypto.randomInt(1e6)).padStart(6, "0");
      set.run(userId, sha(userId + "|" + code), Date.now() + life);
      return code;
    },
    get: db.prepare("SELECT * FROM resets WHERE user_id = ?"),
    tried: db.prepare("UPDATE resets SET tries = tries + 1 WHERE user_id = ?"),
    del: db.prepare("DELETE FROM resets WHERE user_id = ?")
  };
}

module.exports = function (db, { HttpError, readJson, send, limit, ip, str, cleanEmail, checkNew, byEmail, savePassword }) {
  const email = require("./email.js"), codes = store(db);
  const WRONG = "That code doesn't work. Check the newest code, or ask for another one.";
  return {
    routes: {
      // The answer is the same whether or not there's an account, so nobody can use this to find out who has one.
      "POST /api/reset/code": async (req, res) => {
        const address = cleanEmail((await readJson(req)).email);
        limit("resetcode|" + ip(req), 10, 3600e3, "Too many tries. Please wait an hour and try again.");
        if (!email.ready()) throw new HttpError(409, "This site can't send emails yet. Ask the person who runs it for a reset code, then enter it here.");
        limit("resetcode|" + address, 3, 3600e3, "We've sent three codes already. Check your spam folder, or try again in an hour.");
        const user = byEmail(address);
        if (user && email.can(address)) {
          const code = codes.make(user.id, LIFE);
          // Not waited for: waiting would show who has an account.
          email.send(address, "Your NeuroShine reset code: " + code, `Your code is ${code}. It works for 15 minutes.\n\nEnter it on NeuroShine to choose a new password.\n\nDidn't ask for this? You can ignore this email. Your password hasn't changed. Never give this code to anyone.\n`)
            .catch((e) => console.error("A reset code wasn't sent: " + e.message));
        }
        send(res, 200, { ok: true });
      },

      "POST /api/reset": async (req, res) => {
        const b = await readJson(req), address = cleanEmail(b.email), code = str(b.code).replace(/\D/g, "");
        limit("reset|" + ip(req), 20, 15 * 60e3);
        if (code.length !== 6) throw new HttpError(400, "Enter the 6 numbers in your code.", "code");
        const password = checkNew(b.password, address, "password");
        const user = byEmail(address), row = user && codes.get.get(user.id);
        if (!row || row.until <= Date.now() || row.tries >= TRIES) throw new HttpError(400, WRONG, "code");
        codes.tried.run(user.id);
        if (sha(user.id + "|" + code) !== row.code_hash) throw new HttpError(400, WRONG, "code");
        codes.del.run(user.id); // each code works once
        await savePassword(req, res, user, password);
      }
    }
  };
};

// ---------- At this computer ----------
async function main() {
  const path = require("node:path"), os = require("node:os"), fs = require("node:fs"), { DatabaseSync } = require("node:sqlite");
  const file = path.join(process.env.DATA_DIR || path.join(os.homedir(), ".spectrumspark"), "accounts.db");
  if (!fs.existsSync(file)) return console.log("There are no accounts yet.");
  let address = process.argv[2];
  if (!address) {
    const ask = require("node:readline/promises").createInterface({ input: process.stdin, output: process.stdout });
    address = await ask.question("Which account needs a new password? Email: ");
    ask.close();
  }
  const db = new DatabaseSync(file);
  db.exec("PRAGMA busy_timeout = 3000; PRAGMA foreign_keys = ON;");
  const codes = store(db), user = db.prepare("SELECT id FROM users WHERE email = ?").get(address.trim().toLowerCase());
  if (!user) console.log("There's no account with that email. Check the spelling, or create an account on the site.");
  else console.log(`The code is ${codes.make(user.id, OWNER_LIFE)}. It works once, for 1 hour.\nOn the site, choose Sign in, then "Forgot your password?", then "I have a code".`);
  db.close();
}
if (require.main === module) main();
