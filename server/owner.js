// Chooses who may check hospitals on the website. Only someone at this computer can run it, so nobody can claim the role online.
//   node server/owner.js                     asks for your email, then lets that account check hospitals
//   node server/owner.js you@example.com     the same, without asking
//   node server/owner.js off you@example.com takes it away again
"use strict";
const path = require("node:path"), os = require("node:os"), fs = require("node:fs");
const { DatabaseSync } = require("node:sqlite");

async function main() {
  const file = path.join(process.env.DATA_DIR || path.join(os.homedir(), ".spectrumspark"), "accounts.db");
  if (!fs.existsSync(file)) return console.log("There are no accounts yet. Start the site and create your account first.");
  const db = new DatabaseSync(file);
  db.exec("PRAGMA busy_timeout = 3000; PRAGMA foreign_keys = ON;");
  require("./services.js").setUp(db);

  const args = process.argv.slice(2), off = args[0] === "off";
  let email = args[off ? 1 : 0];
  if (!email) {
    const now = db.prepare("SELECT u.email FROM owners o JOIN users u ON u.id = o.user_id ORDER BY o.since").all();
    console.log(now.length ? "Can check hospitals now: " + now.map((u) => u.email).join(", ") : "Nobody can check hospitals on the website yet.");
    const ask = require("node:readline/promises").createInterface({ input: process.stdin, output: process.stdout });
    email = await ask.question(off ? "Whose access should end? Email: " : "Which email do you sign in to NeuroShine with? ");
    ask.close();
  }
  email = email.trim().toLowerCase();
  const user = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (!user) console.log("There's no account with that email. Create it on the site first, then run this again.");
  else if (off) {
    const done = db.prepare("DELETE FROM owners WHERE user_id = ?").run(user.id);
    console.log(done.changes ? `${email} can no longer check hospitals.` : `${email} couldn't check hospitals anyway.`);
  } else {
    db.prepare("INSERT OR IGNORE INTO owners (user_id, since) VALUES (?, ?)").run(user.id, Date.now());
    console.log(`Done. Sign in as ${email}, then choose "Check hospitals" in the three-dot menu. Already signed in? Reload the page.`);
  }
  db.close();
}
main();
