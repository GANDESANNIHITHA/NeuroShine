// Doctors, therapists and hospitals near a US city or ZIP code, from two free government lists that need no key:
// - doctors and therapists: the national directory of health care providers (NPPES NPI Registry)
// - hospitals: Medicare's list, kept in hospitals-us.json. The directory above still names closed hospitals.
// Only the place and the kind of care are sent there. Nothing about the person asking is.
"use strict";

const SOURCE = "https://npiregistry.cms.hhs.gov/api/?version=2.1&";
const DAY = 24 * 3600e3;

// need: [what to search for, which of the directory's kinds count, label]. "adult" is used when the person needing care is an adult.
const CHILD_NEURO = "Neurology with Special Qualifications in Child Neurology";
const KINDS = {
  "": "hospital",
  hospital: "hospital",
  neuro: { child: [CHILD_NEURO, /Child Neurology/, "Pediatric neurologist"], adult: ["Neurology", /^Psychiatry & Neurology, Neurology$/, "Neurologist"] },
  epilepsy: { child: ["Epilepsy", /Epilepsy/, "Epilepsy specialist"] },
  dev: { child: ["Developmental - Behavioral Pediatrics", /Developmental.*Pediatrics|Neurodevelopmental Disabilities/, "Developmental pediatrician"], adult: ["Clinical Neuropsychologist", /Neuropsychologist/, "Neuropsychologist"] },
  meds: { child: ["Child & Adolescent Psychiatry", /Child & Adolescent Psychiatry/, "Child psychiatrist"], adult: ["Psychiatry", /^Psychiatry & Neurology, Psychiatry$/, "Psychiatrist"] },
  speech: { child: ["Speech-Language Pathologist", /^Speech-Language Pathologist/, "Speech therapist"] },
  ot: { child: ["Occupational Therapist", /^Occupational Therapist(,|$)/, "Occupational therapist"] },
  behavior: { child: ["Behavior Analyst", /^Behavior Analyst/, "Behavior analyst (ABA)"] },
  genetics: { child: ["Clinical Genetics", /^Medical Genetics, Clinical Genetics/, "Genetics doctor"] }
};
KINDS.eval = KINDS.dev;

// The directory writes names in capitals.
const title = (t) => String(t || "").trim().toLowerCase().replace(/(^|[\s\-'./(&])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/'S\b/g, "'s")
  .replace(/\b(Of|And|At|The|For|In)\b(?!$)/g, (w, x, i) => (i ? w.toLowerCase() : w)).replace(/\b(Ii|Iii|Iv|Llc|Pllc|Usa|Ut|Hca|Uc|Us|Ne|Nw|Se|Sw|Md|Pc|Fm|Va|Nyu|Ucsf|Ucla)\b/g, (w) => w.toUpperCase()).replace(/\b\d+[a-z]\b/g, (w) => w.toUpperCase());

// One directory record as the page needs it, or null when it doesn't belong in the list.
function tidy(r, kind) {
  const at = (r.addresses || []).find((a) => a.address_purpose === "LOCATION" && a.country_code === "US");
  const what = (r.taxonomies || []).filter((t) => kind[1].test(t.desc || ""));
  const b = r.basic || {};
  if (!at || !what.length || (b.status && b.status !== "A") || !/^\d{10}$/.test(String(r.number))) return null;
  const org = r.enumeration_type === "NPI-2";
  const degree = String(b.credential || "").replace(/\./g, "").trim().replace(/^[a-z]+$/, (w) => w.toUpperCase());
  const name = org ? title(b.organization_name) : title([b.first_name, b.last_name].filter(Boolean).join(" ")) + (degree ? ", " + degree : "");
  if (!name) return null;
  const digits = String(at.telephone_number || "").replace(/\D/g, "").slice(0, 10);
  return {
    npi: String(r.number), name, org, kind: kind[2],
    address: title([at.address_1, at.address_2].filter(Boolean).join(", ")), city: title(at.city), state: at.state, zip: String(at.postal_code || "").slice(0, 5),
    phone: digits.length === 10 ? digits.replace(/(...)(...)(....)/, "$1-$2-$3") : ""
  };
}

// Medicare's hospitals, one row each: name, address, city, state, ZIP code, phone, type (see update-hospitals.js).
const TYPES = { child: "Children's hospital", "": "Hospital", small: "Small local hospital" };
const HOSPITALS = require("./hospitals-us.json");
const beds = (start) => HOSPITALS.filter((h) => h[4].startsWith(start)).map(([name, address, city, state, zip, phone, type]) =>
  ({ npi: "", name: title(name), org: true, kind: TYPES[type], address: title(address), city: title(city), state, zip, phone: phone.replace(/^(...)(...)(....)$/, "$1-$2-$3") }));

// ZIP codes that share more of their first digits are closer together. It's a rough guide, not a distance.
function near(zip) {
  return (p) => { let same = 0; while (same < 5 && p.zip[same] === zip[same]) same++; return (5 - same) * 1e5 + Math.abs(Number(p.zip) - Number(zip)); };
}

// ask(query) returns the directory's answer. Tests pass a pretend one.
async function find({ place, state, need, adult }, ask) {
  const hospitals = KINDS[need] === "hospital", kind = !hospitals && KINDS[need][adult && KINDS[need].adult ? "adult" : "child"];
  const search = (o) => ask(new URLSearchParams({ limit: "200", ...o }).toString()).then((d) => (Array.isArray(d.results) ? d.results : []));
  let zip = place;
  if (!/^\d{5}$/.test(place)) {
    // Find the city's most common ZIP code first, so the suburbs around it count too.
    const count = {};
    for (const r of await search({ city: place, state, limit: "100" })) {
      const a = (r.addresses || []).find((x) => x.address_purpose === "LOCATION" && x.state === state && x.city.toLowerCase() === place.toLowerCase());
      if (a) { const z = a.postal_code.slice(0, 5); count[z] = (count[z] || 0) + 1; }
    }
    zip = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    if (!zip) return { found: [], unknown: true };
  }
  const by = async (start) => hospitals ? beds(start) : (await search({ taxonomy_description: kind[0], postal_code: start + "*" })).map((r) => tidy(r, kind));
  const seen = new Set(), list = [];
  const add = (rows, start) => {
    for (const p of rows) {
      if (!p || !p.zip.startsWith(start)) continue; // the directory also matches mailing addresses
      if (seen.has(p.name + p.zip)) continue; // some have more than one record
      seen.add(p.name + p.zip);
      list.push(p);
    }
  };
  if (Number(zip) < 500) return { found: [], unknown: true }; // the lowest real ZIP code is 00501
  const three = zip.slice(0, 3), [close, area] = await Promise.all([hospitals ? [] : by(zip), by(three)]);
  add(close, zip); add(area, three);
  let wide = false;
  if (list.length < (hospitals ? 3 : 5)) {
    // Few in this area, so look further out. First make sure the ZIP code is real.
    const [rows, real] = await Promise.all([by(zip.slice(0, 2)), list.length || zip !== place || search({ postal_code: three + "*", limit: "50" }).then((all) =>
      all.some((r) => (r.addresses || []).some((a) => a.address_purpose === "LOCATION" && String(a.postal_code).startsWith(three))))]);
    if (!real) return { found: [], unknown: true };
    wide = true; add(rows, zip.slice(0, 2));
  }
  const far = near(zip);
  const kids = (p) => (hospitals && !adult && p.kind === TYPES.child ? 0 : 1); // children's hospitals first
  list.sort((a, b) => kids(a) - kids(b) || far(a) - far(b) || a.name.localeCompare(b.name));
  return { found: list.slice(0, 30), zip, wide };
}

module.exports = function ({ HttpError, readJson, send, limit, ip, str }) {
  const kept = new Map(); // answers for a day, so the same search doesn't go out twice
  const ask = async (query) => {
    const r = await fetch(SOURCE + query, { signal: AbortSignal.timeout(12e3) });
    if (!r.ok) throw new Error("directory answered " + r.status);
    return r.json();
  };
  return { routes: {
    // POST, so where someone is looking never lands in a web address or a log.
    "POST /api/nearby": async (req, res) => {
      const b = await readJson(req);
      const place = str(b.place).trim().replace(/\s+/g, " ").replace(/^(\d{5})-\d{4}$/, "$1"), state = str(b.state), need = str(b.need);
      const zip = /^\d{5}$/.test(place);
      if (!Object.hasOwn(KINDS, need)) throw new HttpError(400, "We can't search for that kind of care.");
      if (!zip && !/^\p{L}[\p{L} .'-]{1,59}$/u.test(place)) throw new HttpError(400, "Type a city, or a ZIP code with 5 digits.");
      if (!zip && !/^[A-Z]{2}$/.test(state)) throw new HttpError(400, "Choose your state too, or type a ZIP code.");
      const what = { place, state: zip ? "" : state, need, adult: b.adult === true }, key = JSON.stringify(what).toLowerCase();
      let hit = kept.get(key);
      if (!hit || hit.until < Date.now()) {
        limit("nearby|" + ip(req), 40, 15 * 60e3, "That's a lot of searches at once. Please wait 15 minutes and try again.");
        let answer;
        try { answer = await find(what, ask); } catch (e) {
          console.error("Nearby search:", e.message);
          throw new HttpError(502, "The national directory isn't answering right now. Try again in a few minutes, or use the map buttons.");
        }
        if (kept.size >= 500) kept.delete(kept.keys().next().value);
        kept.set(key, (hit = { answer, until: Date.now() + DAY }));
      }
      send(res, 200, hit.answer);
    }
  } };
};
Object.assign(module.exports, { find, title });
