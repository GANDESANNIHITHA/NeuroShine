// Refreshes the list of US hospitals that Find care shows near a town. Do this about once a year:
// 1. Open https://data.cms.gov/provider-data/dataset/xubh-q36u and download the CSV file.
// 2. Run: node server/update-hospitals.js path\to\Hospital_General_Information.csv
// 3. Restart the site.
"use strict";
const fs = require("node:fs"), path = require("node:path");

// Leaves out hospitals only for veterans, for long mental health stays or for one illness.
const KEEP = { Childrens: "child", "Acute Care Hospitals": "", "Critical Access Hospitals": "small" };

function parse(text) {
  const rows = []; let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows;
}

function build(text) {
  const [head, ...rows] = parse(text.replace(/^\uFEFF/, ""));
  const at = (name) => { const i = head.findIndex((h) => h.toLowerCase().replace(/[^a-z]/g, "") === name); if (i < 0) throw new Error(`The file has no "${name}" column. Is it the right file?`); return i; };
  const [name, address, city, state, zip, phone, type] = ["facilityname", "address", "citytown", "state", "zipcode", "telephonenumber", "hospitaltype"].map(at);
  return rows.filter((r) => Object.hasOwn(KEEP, r[type]) && /^\d{3,5}$/.test(r[zip]))
    .map((r) => [r[name], r[address], r[city], r[state], r[zip].padStart(5, "0"), r[phone].replace(/\D/g, ""), KEEP[r[type]]]);
}

if (require.main === module) {
  if (!process.argv[2]) { console.log("Add the path of the downloaded file. See the top of server/update-hospitals.js."); process.exit(1); }
  const list = build(fs.readFileSync(process.argv[2], "utf8"));
  if (list.length < 3000) { console.log(`Only ${list.length} hospitals found, so nothing was changed. Is it the right file?`); process.exit(1); }
  fs.writeFileSync(path.join(__dirname, "hospitals-us.json"), "[\n" + list.map((h) => JSON.stringify(h)).join(",\n") + "\n]\n");
  console.log(`Saved ${list.length} hospitals. Restart the site to use them.`);
}
module.exports = { build };
