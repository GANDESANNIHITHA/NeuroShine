// For the site's owner: check new hospital pages before anyone can see or book them. The website has a page for this too: see owner.js.
//   node server/hospitals.js              lists every page
//   node server/hospitals.js approve 3    shows page 3 to everyone
//   node server/hospitals.js hide 3       takes page 3 off the site
"use strict";
const path = require("node:path"), os = require("node:os"), fs = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const file = path.join(process.env.DATA_DIR || path.join(os.homedir(), ".spectrumspark"), "accounts.db");
if (!fs.existsSync(file)) { console.log("There are no accounts yet. Start the site first."); process.exit(1); }
const db = new DatabaseSync(file);
db.exec("PRAGMA busy_timeout = 3000; PRAGMA foreign_keys = ON;");
const { setUp, decide } = require("./services.js");
setUp(db);

const [action, id] = process.argv.slice(2);
if (action === "approve" || action === "hide") {
  const done = decide(db, Number(id) || 0, action === "approve");
  console.log(!done ? "There is no page with that number." : action === "approve" ? `Page ${id} is now on the site.` : `Page ${id} is now hidden.`);
} else if (action) console.log("Use: node server/hospitals.js approve 3   or   node server/hospitals.js hide 3");
else {
  const rows = db.prepare("SELECT h.*, u.email FROM hospitals h JOIN users u ON u.id = h.owner_id ORDER BY h.status = 'pending' DESC, h.id").all();
  if (!rows.length) console.log("No hospital pages yet.");
  for (const h of rows) console.log(`\n${h.id}. ${h.name}  [${h.status === "pending" ? "WAITING FOR YOUR CHECK" : h.status}]\n   ${[h.city, h.region, h.country].filter(Boolean).join(", ")}\n   Address: ${h.address || "-"}\n   Phone: ${h.phone}\n   Website: ${h.website}\n   Made by: ${h.email}\n   About: ${h.about.replace(/\n/g, " ") || "-"}`);
  if (rows.some((h) => h.status === "pending")) console.log("\nBefore you approve a page, call the hospital on the number from its official website, not the number above,\nand ask if this person may manage its page. Then run: node server/hospitals.js approve NUMBER");
}
db.close();
