// Hospital pages, booking requests and saved chats. server.js adds these routes to its own.
//
// How a booking moves:  requested -> confirmed -> visited   (the hospital)
//                       requested -> declined               (the hospital)
//                       requested or confirmed -> cancelled (the patient)
// A checkup at one of the hospital's open times starts as confirmed. One open time holds one patient.
// The hospital can send the patient messages until the booking is declined or cancelled.
// A prescription can be sent only after "visited". The hospital attaches it in WhatsApp itself: it never passes through this site.
"use strict";
const crypto = require("node:crypto"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");

const SERVICES = ["checkup", "room", "urgent"], PARTS = ["any", "morning", "afternoon", "evening"], AGES = ["child", "teen", "adult"];
const MAX_CHATS = 50, MAX_MESSAGES = 40, MAX_OPEN = 10, DAY = 864e5;
const MAX_UPDATES = 30; // messages about one booking
const MAX_SLOTS = 500, MAX_ADD = 200, MAX_HELD = 3, NOTICE = 3600e3; // open times per hospital, added at once, held by one person at one hospital, and how late one can be booked

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS hospitals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL, city TEXT NOT NULL, region TEXT NOT NULL, country TEXT NOT NULL,
    phone TEXT NOT NULL, website TEXT NOT NULL, about TEXT NOT NULL, services TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', -- pending, approved or hidden. Only the site's owner approves, on owner.html or with server/hospitals.js.
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS owners ( -- who may check hospitals. Only server/owner.js adds people, never the website.
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, since INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    hospital_id INTEGER REFERENCES hospitals(id) ON DELETE SET NULL,
    hospital_name TEXT NOT NULL, hospital_phone TEXT NOT NULL,
    kind TEXT NOT NULL, patient TEXT NOT NULL, age TEXT NOT NULL, phone TEXT NOT NULL, whatsapp INTEGER NOT NULL,
    day TEXT NOT NULL, part TEXT NOT NULL, nights INTEGER NOT NULL, note TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'requested',
    time TEXT NOT NULL DEFAULT '', reply TEXT NOT NULL DEFAULT '', sent_at INTEGER,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS bookings_user ON bookings(user_id);
  CREATE INDEX IF NOT EXISTS bookings_hospital ON bookings(hospital_id);
  CREATE TABLE IF NOT EXISTS updates ( -- messages from the hospital about a booking
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    text TEXT NOT NULL, created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS updates_booking ON updates(booking_id);
  CREATE TABLE IF NOT EXISTS slots ( -- open times for checkups. day and time are the hospital's own clock, at is the real moment.
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hospital_id INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
    day TEXT NOT NULL, time TEXT NOT NULL, at INTEGER NOT NULL,
    booking_id INTEGER REFERENCES bookings(id) ON DELETE SET NULL,
    UNIQUE (hospital_id, day, time)
  );
  CREATE INDEX IF NOT EXISTS slots_booking ON slots(booking_id);
  CREATE TABLE IF NOT EXISTS chats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL, messages TEXT NOT NULL, updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS chats_user ON chats(user_id);
`;

// Columns added after the first version. Databases made before then get them here.
// note: what the owner told the hospital. checked: the details as they were when last approved.
const ADDED = { hospitals: ["address", "hours", "arrive", "note", "checked"], bookings: ["hospital_address", "doctor"] };
function setUp(db) {
  db.exec(SCHEMA);
  for (const [table, columns] of Object.entries(ADDED)) {
    const have = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
    for (const c of columns) if (!have.has(c)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${c} TEXT NOT NULL DEFAULT ''`);
  }
}

// The details the owner checks. A change to any of them hides the hospital until it's checked again.
const CHECKED = ["name", "address", "city", "region", "country", "phone", "website", "about"];
const checkedOf = (h) => Object.fromEntries(CHECKED.map((k) => [k, h[k]]));
function decide(db, id, approve, note = "") {
  const h = db.prepare("SELECT * FROM hospitals WHERE id = ?").get(id);
  if (!h) return false;
  db.prepare("UPDATE hospitals SET status = ?, note = ?, checked = ? WHERE id = ?").run(approve ? "approved" : "hidden", approve ? "" : note, approve ? JSON.stringify(checkedOf(h)) : h.checked, id);
  return true;
}

function countries() {
  const box = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "js", "data-world.js"), "utf8"), box);
  return new Set([...box.window.WORLD].map((c) => c[0]));
}

// The real moment of a wall-clock time in a time zone. Works through clock changes.
function moment(day, time, zone) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" });
  const ahead = (t) => { const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t; };
  const wall = Date.parse(`${day}T${time}:00Z`), t = wall - ahead(wall);
  return wall - ahead(t);
}

module.exports = function (db, { HttpError, readJson, need, send, limit, str, danger, tell }) {
  setUp(db);
  const COUNTRIES = countries(), NATION = new Intl.DisplayNames(["en"], { type: "region" });
  const q = {
    pages: db.prepare("SELECT * FROM hospitals WHERE status = 'approved' ORDER BY name, id"),
    page: db.prepare("SELECT * FROM hospitals WHERE id = ? AND status = 'approved'"),
    mine: db.prepare("SELECT * FROM hospitals WHERE owner_id = ?"),
    addPage: db.prepare("INSERT INTO hospitals (name, address, city, region, country, phone, website, about, services, hours, arrive, status, owner_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"),
    setPage: db.prepare("UPDATE hospitals SET name = ?, address = ?, city = ?, region = ?, country = ?, phone = ?, website = ?, about = ?, services = ?, hours = ?, arrive = ?, status = ? WHERE owner_id = ?"),
    delPage: db.prepare("DELETE FROM hospitals WHERE owner_id = ?"),
    owners: db.prepare("SELECT user_id FROM owners"),
    isOwner: db.prepare("SELECT 1 FROM owners WHERE user_id = ?"),
    all: db.prepare("SELECT h.*, u.email, (SELECT count(*) FROM bookings b WHERE b.hospital_id = h.id AND b.status IN ('requested', 'confirmed')) bookings FROM hospitals h JOIN users u ON u.id = h.owner_id ORDER BY h.id DESC"),
    one: db.prepare("SELECT * FROM hospitals WHERE id = ?"),
    openFor: db.prepare("SELECT DISTINCT user_id FROM bookings WHERE hospital_id = ? AND status IN ('requested', 'confirmed')"),
    owner: db.prepare("SELECT h.owner_id FROM bookings b JOIN hospitals h ON h.id = b.hospital_id WHERE b.id = ?"),
    closeOpen: db.prepare("UPDATE bookings SET status = 'declined', reply = 'This hospital closed its page here. Please call them to check your booking.' WHERE hospital_id = ? AND status IN ('requested', 'confirmed')"),
    requests: db.prepare("SELECT * FROM bookings WHERE hospital_id = ? ORDER BY id DESC LIMIT 500"),
    request: db.prepare("SELECT * FROM bookings WHERE id = ? AND hospital_id = ?"),
    confirm: db.prepare("UPDATE bookings SET status = 'confirmed', day = ?, time = ?, reply = ?, doctor = ? WHERE id = ? AND status IN ('requested', 'confirmed')"),
    decline: db.prepare("UPDATE bookings SET status = 'declined', reply = ? WHERE id = ? AND status IN ('requested', 'confirmed')"),
    visited: db.prepare("UPDATE bookings SET status = 'visited' WHERE id = ? AND status = 'confirmed'"),
    sent: db.prepare("UPDATE bookings SET sent_at = ? WHERE id = ? AND status = 'visited' AND whatsapp = 1"),
    bookings: db.prepare("SELECT b.*, h.status page, h.address page_address, h.city, h.region, h.country, h.hours, h.arrive FROM bookings b LEFT JOIN hospitals h ON h.id = b.hospital_id WHERE b.user_id = ? ORDER BY b.id DESC"),
    updates: db.prepare("SELECT text, created_at at FROM updates WHERE booking_id = ? ORDER BY id DESC"),
    addUpdate: db.prepare("INSERT INTO updates (booking_id, text, created_at) SELECT id, ?, ? FROM bookings WHERE id = ? AND status IN ('requested', 'confirmed', 'visited')"),
    open: db.prepare("SELECT count(*) n FROM bookings WHERE user_id = ? AND status IN ('requested', 'confirmed')"),
    addBooking: db.prepare("INSERT INTO bookings (user_id, hospital_id, hospital_name, hospital_phone, hospital_address, kind, patient, age, phone, whatsapp, day, part, nights, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"),
    cancel: db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ? AND user_id = ? AND status IN ('requested', 'confirmed')"),
    remove: db.prepare("DELETE FROM bookings WHERE id = ? AND user_id = ? AND status IN ('declined', 'cancelled', 'visited')"),
    slots: db.prepare("SELECT id, day, time FROM slots WHERE hospital_id = ? AND booking_id IS NULL AND at > ? ORDER BY at LIMIT " + MAX_SLOTS),
    slot: db.prepare("SELECT * FROM slots WHERE id = ? AND hospital_id = ? AND booking_id IS NULL AND at > ?"),
    addSlot: db.prepare("INSERT OR IGNORE INTO slots (hospital_id, day, time, at) VALUES (?, ?, ?, ?)"),
    takeSlot: db.prepare("UPDATE slots SET booking_id = ? WHERE id = ? AND booking_id IS NULL"),
    takeTime: db.prepare("UPDATE slots SET booking_id = ? WHERE hospital_id = ? AND day = ? AND time = ? AND booking_id IS NULL"),
    freeSlot: db.prepare("UPDATE slots SET booking_id = NULL WHERE booking_id = ?"),
    endSlot: db.prepare("DELETE FROM slots WHERE booking_id = ?"),
    moveSlot: db.prepare("DELETE FROM slots WHERE booking_id = ? AND NOT (day = ? AND time = ?)"),
    delSlot: db.prepare("DELETE FROM slots WHERE id = ? AND hospital_id = ? AND booking_id IS NULL"),
    delDay: db.prepare("DELETE FROM slots WHERE day = ? AND hospital_id = ? AND booking_id IS NULL"),
    oldSlots: db.prepare("DELETE FROM slots WHERE hospital_id = ? AND at < ?"),
    held: db.prepare("SELECT count(*) n FROM slots s JOIN bookings b ON b.id = s.booking_id WHERE b.user_id = ? AND s.hospital_id = ? AND s.at > ?"),
    chats: db.prepare("SELECT id, title, updated_at FROM chats WHERE user_id = ? ORDER BY updated_at DESC, id DESC"),
    chat: db.prepare("SELECT * FROM chats WHERE id = ? AND user_id = ?"),
    addChat: db.prepare("INSERT INTO chats (user_id, title, messages, updated_at) VALUES (?, ?, ?, ?)"),
    setChat: db.prepare("UPDATE chats SET messages = ?, updated_at = ? WHERE id = ? AND user_id = ?"),
    trim: db.prepare("DELETE FROM chats WHERE user_id = ? AND id NOT IN (SELECT id FROM chats WHERE user_id = ? ORDER BY updated_at DESC, id DESC LIMIT " + MAX_CHATS + ")"),
    delChat: db.prepare("DELETE FROM chats WHERE id = ? AND user_id = ?"),
    delChats: db.prepare("DELETE FROM chats WHERE user_id = ?")
  };

  // ---------- Checking what people typed ----------
  const bad = (message, field) => { throw new HttpError(400, message, field); };
  const line = (v, max) => str(v).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  const text = (v, max) => str(v).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, " ").trim().slice(0, max);
  const id = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0);
  function phone(v) {
    const p = line(v, 40).replace(/[\s().-]/g, "");
    if (!/^\+[1-9]\d{7,14}$/.test(p)) bad("Enter the phone number with its country code, like +1 555 010 0199 or +91 98765 43210.", "phone");
    return p;
  }
  // A real calendar day. Time zones differ by up to 14 hours, so a day either side of UTC's is allowed.
  function day(v, field, maxDays) {
    const d = str(v), t = /^\d{4}-\d{2}-\d{2}$/.test(d) ? Date.parse(d + "T00:00:00Z") : NaN;
    if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== d) bad("Choose a date.", field);
    if (t < Date.now() - 2 * DAY) bad("Choose a date that hasn't passed.", field);
    if (t > Date.now() + maxDays * DAY) bad("Choose a date within the next year.", field);
    return d;
  }
  const today = () => new Date(Date.now() + 14 * 3600e3).toISOString().slice(0, 10); // the latest date anywhere on Earth

  // ---------- What each side may see ----------
  const pageView = (h) => ({ id: h.id, name: h.name, address: h.address, city: h.city, region: h.region, country: h.country, phone: h.phone, website: h.website, about: h.about, services: h.services.split(",") });
  // Opening hours and arrival details can change at any time without a new check, so only the hospital's own patients see them.
  const ownView = (h) => ({ ...pageView(h), hours: h.hours, arrive: h.arrive, status: h.status, note: h.status === "hidden" ? h.note : "" });
  const base = (b) => ({ id: b.id, kind: b.kind, patient: b.patient, age: b.age, phone: b.phone, whatsapp: !!b.whatsapp, day: b.day, part: b.part, nights: b.nights, note: b.note, status: b.status, time: b.time, reply: b.reply, doctor: b.doctor, updates: q.updates.all(b.id), sentAt: b.sent_at, createdAt: b.created_at });
  // With the city and country, so the map link can't open a street of the same name somewhere else
  const fullAddress = (h, street) => [street, h.city, h.region, NATION.of(h.country)].filter((p, i, a) => p && a.indexOf(p) === i).join(", ");
  function patientView(b) {
    const live = b.page && b.page !== "hidden" && b.status === "confirmed";
    return { ...base(b), hospital: b.hospital_name, hospitalPhone: b.hospital_phone, address: b.page === "approved" ? fullAddress(b, b.page_address) : b.hospital_address, hours: live ? b.hours : "", arrive: live ? b.arrive : "" };
  }
  function hospitalView(b, h) {
    const v = base(b);
    // The WhatsApp link exists only once the visit is done and the patient asked for it.
    if (b.status === "visited" && b.whatsapp) {
      v.send = "https://wa.me/" + b.phone.slice(1) + "?text=" + encodeURIComponent(`Hello ${b.patient}. This is ${h.name}. Your prescription from your visit on ${b.day} is attached. Questions? Call us on ${h.phone}.`);
    }
    return v;
  }
  // Checks what staff typed about their hospital. old is the page they have now, if any.
  function details(b, old) {
    const name = line(b.name, 120), address = line(b.address, 200), city = line(b.city, 80), region = line(b.region, 80), country = str(b.country), about = text(b.about, 800);
    if (name.length < 3) bad("Enter the hospital's full name.", "name");
    if (!COUNTRIES.has(country)) bad("Choose a country.", "country");
    if (!city) bad("Enter the city.", "city");
    if (address.length < 5) bad("Enter the street address, so patients can find you.", "address");
    const tel = phone(b.phone);
    let website = line(b.website, 200);
    if (website && !/^https?:\/\//i.test(website)) website = "https://" + website;
    try { const w = new URL(website); if (w.protocol !== "https:" || w.username || !/\.[a-z0-9-]{2,}$/i.test(w.hostname)) throw 0; website = w.href; } catch { bad("Enter the hospital's own website, like https://hospital.example.", "website"); }
    const services = SERVICES.filter((s) => Array.isArray(b.services) && b.services.includes(s));
    if (!services.length) bad("Choose at least one service.");
    if (!old && b.allowed !== true) bad("Please confirm that you work for this hospital and may manage its page.", "allowed");
    // Anything people rely on to recognize or reach the hospital has to be checked again after a change.
    const now = { name, address, city, region, country, phone: tel, website, about }, same = old && CHECKED.every((k) => old[k] === now[k]);
    return [name, address, city, region, country, tel, website, about, services.join(","), line(b.hours, 160), text(b.arrive, 600), same ? old.status : "pending"];
  }
  function savePage(userId, row) {
    const old = q.mine.get(userId);
    if (old) q.setPage.run(...row, userId); else q.addPage.run(...row, userId, Date.now());
    if (row.at(-1) === "pending" && (!old || old.status !== "pending")) for (const o of q.owners.all()) tell(o.user_id, "waiting");
  }
  // ---------- The site's owner ----------
  function needOwner(req) {
    const u = need(req);
    if (!q.isOwner.get(u.id)) throw new HttpError(403, "Only the site's owner can do this.");
    return u;
  }
  // Changes when the hospital's details or status do, so the owner can't approve something they haven't seen.
  const version = (h) => crypto.createHash("sha256").update(JSON.stringify([checkedOf(h), h.services, h.status])).digest("hex").slice(0, 16);
  function ownerView(h) {
    const was = h.checked && h.status !== "approved" ? JSON.parse(h.checked) : {};
    return { ...pageView(h), status: h.status, note: h.note, email: h.email, createdAt: h.created_at, bookings: h.bookings, version: version(h), was: Object.fromEntries(CHECKED.filter((k) => k in was && was[k] !== h[k]).map((k) => [k, was[k]])) };
  }

  const takesCheckups = (h) => h.services.split(",").includes("checkup");
  const openSlots = (h) => (takesCheckups(h) ? q.slots.all(h.id, Date.now() + NOTICE) : []);
  // Either all of it is saved or none of it
  function together(work) {
    db.exec("BEGIN IMMEDIATE");
    try { const r = work(); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; }
  }
  function closePage(userId) {
    const h = q.mine.get(userId);
    if (!h) return;
    const patients = q.openFor.all(h.id);
    q.closeOpen.run(h.id);
    for (const p of patients) tell(p.user_id, "declined");
  }

  const routes = {
    "GET /api/hospitals": async (req, res) => send(res, 200, { hospitals: q.pages.all().map((h) => ({ ...pageView(h), open: openSlots(h).length })) }),

    // Open times at one hospital, for patients
    "GET /api/slots": async (req, res) => {
      const h = q.page.get(id(Number(new URL(req.url, "http://x").searchParams.get("hospital"))));
      send(res, 200, { slots: h ? openSlots(h) : [] });
    },

    // Adds open times: every so many minutes, between two times, on the chosen weekdays
    "POST /api/slots": async (req, res) => {
      const b = await readJson(req), u = need(req), h = q.mine.get(u.id);
      if (!h) throw new HttpError(404, "Create your hospital's page first.");
      if (!takesCheckups(h)) bad("Tick “Checkup appointments” on your page first.");
      limit("slots|" + u.id, 60, 3600e3);
      const from = day(b.from, "from", 366), to = day(b.to, "to", 366);
      if (to < from) bad("The last day can't be before the first day.", "to");
      const minute = (v, field) => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(str(v)); if (!m) bad("Choose a time.", field); return m[1] * 60 + +m[2]; };
      const start = minute(b.start, "start"), end = minute(b.end, "end"), step = Number(b.minutes);
      if (!Number.isInteger(step) || step < 10 || step > 240) bad("Choose how long each visit is.", "minutes");
      if (end - start < step) bad("The end time needs to be later, so at least one visit fits.", "end");
      const days = Array.isArray(b.days) ? b.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [];
      if (!days.length) bad("Choose at least one weekday.");
      let zone = str(b.zone).slice(0, 64);
      try { new Intl.DateTimeFormat("en-US", { timeZone: zone || "?" }); } catch { bad("We couldn't read your computer's time zone. Check its date and time settings."); }
      const rows = [], soonest = Date.now() + NOTICE;
      for (let t = Date.parse(from + "T00:00:00Z"); t <= Date.parse(to + "T00:00:00Z"); t += DAY) {
        if (!days.includes(new Date(t).getUTCDay())) continue;
        const d = new Date(t).toISOString().slice(0, 10);
        for (let m = start; m + step <= end; m += step) {
          const time = String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"), at = moment(d, time, zone);
          if (at > soonest) rows.push([h.id, d, time, at]);
        }
        if (rows.length > MAX_ADD) bad(`That's more than ${MAX_ADD} times. Add fewer days at once.`, "to");
      }
      if (!rows.length) bad("Those times have passed, or none of the weekdays are in those dates.", "from");
      q.oldSlots.run(h.id, Date.now() - 2 * DAY);
      if (q.slots.all(h.id, 0).length + rows.length > MAX_SLOTS) bad(`You can have up to ${MAX_SLOTS} open times. Remove some first.`);
      const added = together(() => rows.reduce((n, r) => n + Number(q.addSlot.run(...r).changes), 0));
      send(res, 200, { added, slots: openSlots(h) });
    },

    // Takes away open times nobody has booked: one, or a whole day
    "POST /api/slots/remove": async (req, res) => {
      const b = await readJson(req), u = need(req), h = q.mine.get(u.id);
      if (!h) throw new HttpError(404, "Create your hospital's page first.");
      if (b.day) q.delDay.run(str(b.day), h.id); else q.delSlot.run(id(b.id), h.id);
      send(res, 200, { slots: openSlots(h) });
    },

    "GET /api/hospital": async (req, res) => {
      const h = q.mine.get(need(req).id);
      send(res, 200, h ? { hospital: ownView(h), requests: q.requests.all(h.id).map((b) => hospitalView(b, h)), slots: openSlots(h) } : { hospital: null, requests: [], slots: [] });
    },

    "POST /api/hospital": async (req, res) => {
      const b = await readJson(req), u = need(req);
      limit("hospital|" + u.id, 20, 3600e3);
      savePage(u.id, details(b, q.mine.get(u.id)));
      send(res, 200, { hospital: ownView(q.mine.get(u.id)) });
    },

    "GET /api/owner": async (req, res) => {
      needOwner(req);
      send(res, 200, { hospitals: q.all.all().map(ownerView) });
    },

    "POST /api/owner": async (req, res) => {
      const b = await readJson(req);
      needOwner(req);
      const h = q.one.get(id(b.id)), approve = b.action === "approve";
      if (!h) throw new HttpError(404, "This hospital was removed. Reload the page.");
      if (!approve && b.action !== "hide") bad("Bad request.");
      if (b.version !== version(h)) throw new HttpError(409, "This hospital's details have changed since you opened this page. Reload it and check them again.");
      if (approve && b.called !== true) bad("First call the hospital on its official number, then tick the box.", "called");
      decide(db, h.id, approve, text(b.note, 400));
      tell(h.owner_id, approve ? "approved" : "hidden");
      send(res, 200, { hospitals: q.all.all().map(ownerView) });
    },

    "POST /api/hospital/remove": async (req, res) => {
      await readJson(req);
      const u = need(req);
      closePage(u.id);
      q.delPage.run(u.id);
      send(res, 200, { ok: true });
    },

    "POST /api/request": async (req, res) => {
      const b = await readJson(req), u = need(req), h = q.mine.get(u.id);
      const r = h && q.request.get(id(b.id), h.id);
      if (!r) throw new HttpError(404, "We couldn't find that request.");
      const reply = text(b.reply, 400);
      let done;
      if (b.action === "confirm") {
        const d = day(b.day, "day", 400);
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(str(b.time))) bad("Choose a time.", "time");
        done = together(() => {
          const x = q.confirm.run(d, b.time, reply, b.doctor === undefined ? r.doctor : line(b.doctor, 120), r.id);
          // A moved booking gives up its old time for good, and takes the new one off the list
          if (x.changes) { q.moveSlot.run(r.id, d, b.time); q.takeTime.run(r.id, h.id, d, b.time); }
          return x;
        });
      } else if (b.action === "decline") done = together(() => { const x = q.decline.run(reply, r.id); if (x.changes) q.endSlot.run(r.id); return x; });
      else if (b.action === "visited") {
        if (r.status === "confirmed" && r.day > today()) throw new HttpError(409, "This visit hasn't happened yet. You can mark it done on the day.");
        done = q.visited.run(r.id);
        if (done.changes) q.endSlot.run(r.id);
      } else if (b.action === "sent") {
        if (r.status !== "visited") throw new HttpError(409, "A prescription can be sent only after the patient has seen the doctor.");
        if (!r.whatsapp) throw new HttpError(409, "This patient didn't ask for WhatsApp.");
        done = q.sent.run(Date.now(), r.id);
      } else if (b.action === "message") {
        const words = text(b.text, 600);
        if (!words) bad("Type a message first.", "text");
        if (q.updates.all(r.id).length >= MAX_UPDATES) throw new HttpError(409, `You've sent ${MAX_UPDATES} messages about this booking. Please call the patient instead.`);
        limit("message|" + u.id, 100, 3600e3, "That's a lot of messages in an hour. Please wait a while.");
        done = q.addUpdate.run(words, Date.now(), r.id);
      } else bad("Bad request.");
      if (!done.changes) throw new HttpError(409, "This request has changed. Reload the page to see it.");
      if (b.action === "confirm") tell(r.user_id, r.status === "confirmed" ? "changed" : "confirmed");
      if (b.action === "decline") tell(r.user_id, "declined");
      if (b.action === "message") tell(r.user_id, "message");
      send(res, 200, { request: hospitalView(q.request.get(r.id, h.id), h) });
    },

    "GET /api/bookings": async (req, res) => send(res, 200, { bookings: q.bookings.all(need(req).id).map(patientView) }),

    "POST /api/bookings": async (req, res) => {
      const b = await readJson(req), u = need(req);
      const h = q.page.get(id(b.hospital));
      if (!h) bad("Choose a hospital that takes requests here.", "hospital");
      if (!h.services.split(",").includes(b.kind)) bad("This hospital doesn't take that kind of request here. Please call them.", "kind");
      const patient = line(b.patient, 80), note = text(b.note, 500);
      if (patient.length < 2) bad("Enter the patient's name.", "patient");
      if (!AGES.includes(b.age)) bad("Choose the patient's age group.", "age");
      const tel = phone(b.phone);
      let slot = null;
      if (b.slot) {
        if (b.kind !== "checkup") bad("Open times are for checkups only.", "kind");
        slot = q.slot.get(id(b.slot), h.id, Date.now() + NOTICE);
        if (!slot) throw new HttpError(409, "That time has just been taken. Please choose another.", "slotDay");
        if (q.held.get(u.id, h.id, Date.now()).n >= MAX_HELD) throw new HttpError(409, `You can hold ${MAX_HELD} times at one hospital. Cancel one first, or call them.`);
      }
      const d = slot ? slot.day : day(b.day, "day", 366), part = PARTS.includes(b.part) && !slot ? b.part : "any";
      const nights = b.kind === "room" ? Number(b.nights) : 0;
      if (b.kind === "room" && !(Number.isInteger(nights) && nights >= 1 && nights <= 30)) bad("Enter 1 to 30 nights.", "nights");
      if (q.open.get(u.id).n >= MAX_OPEN) throw new HttpError(409, `You have ${MAX_OPEN} open bookings. Cancel one first, or call the hospital.`);
      limit("book|" + u.id, 15, DAY, "That's a lot of requests for one day. Please call the hospital instead.");
      const add = () => q.addBooking.run(u.id, h.id, h.name, h.phone, fullAddress(h, h.address), b.kind, patient, b.age, tel, b.whatsapp === true ? 1 : 0, d, part, nights, note, Date.now());
      if (slot) {
        together(() => {
          const booking = add().lastInsertRowid;
          if (!q.takeSlot.run(booking, slot.id).changes) throw new HttpError(409, "That time has just been taken. Please choose another.", "slotDay");
          q.confirm.run(slot.day, slot.time, "", "", booking);
        });
        tell(u.id, "confirmed");
      } else add();
      tell(h.owner_id, slot ? "booked" : b.kind === "urgent" ? "urgent" : "request");
      send(res, 201, { ok: true, urgent: danger(note), booked: slot ? { day: slot.day, time: slot.time } : null });
    },

    "POST /api/bookings/cancel": async (req, res) => {
      const b = await readJson(req), u = need(req);
      if (!q.cancel.run(id(b.id), u.id).changes) throw new HttpError(409, "This booking can't be cancelled any more. Please call the hospital.");
      q.freeSlot.run(b.id); // someone else can have the time
      const h = q.owner.get(b.id);
      if (h) tell(h.owner_id, "cancelled");
      send(res, 200, { ok: true });
    },

    "POST /api/bookings/remove": async (req, res) => {
      const b = await readJson(req), u = need(req);
      if (!q.remove.run(id(b.id), u.id).changes) throw new HttpError(409, "Cancel this booking first.");
      send(res, 200, { ok: true });
    },

    "GET /api/chats": async (req, res) => send(res, 200, { chats: q.chats.all(need(req).id).map((c) => ({ id: c.id, title: c.title, updatedAt: c.updated_at })) }),

    "GET /api/chat": async (req, res) => {
      const u = need(req), c = q.chat.get(id(Number(new URL(req.url, "http://x").searchParams.get("id"))), u.id);
      if (!c) throw new HttpError(404, "We couldn't find that chat.");
      send(res, 200, { id: c.id, messages: JSON.parse(c.messages) });
    },

    "POST /api/chats": async (req, res) => {
      const b = await readJson(req, 1024 * 1024), u = need(req);
      limit("chats|" + u.id, 120, 15 * 60e3);
      const messages = (Array.isArray(b.messages) ? b.messages : []).slice(-MAX_MESSAGES).filter((m) => m && (m.role === "user" || m.role === "assistant")).map((m) => {
        const o = { role: m.role, content: text(m.content, 20000) };
        if (["ai", "site", "limit"].includes(m.source)) o.source = m.source;
        if (m.urgent) o.urgent = line(m.urgent, 600);
        return o;
      }).filter((m) => m.content || m.urgent);
      const first = messages.find((m) => m.role === "user");
      if (!first) bad("There's nothing to save yet.");
      const now = Date.now(), json = JSON.stringify(messages);
      let chat = id(b.id);
      if (!chat || !q.setChat.run(json, now, chat, u.id).changes) {
        chat = Number(q.addChat.run(u.id, line(first.content, 90), json, now).lastInsertRowid);
        q.trim.run(u.id, u.id);
      }
      send(res, 200, { id: chat });
    },

    "POST /api/chats/delete": async (req, res) => {
      const b = await readJson(req), u = need(req);
      if (b.all === true) q.delChats.run(u.id); else q.delChat.run(id(b.id), u.id);
      send(res, 200, { ok: true });
    }
  };
  return { routes, closePage, openSlots, details, savePage, together, hasPage: (userId) => !!q.mine.get(userId), isOwner: (userId) => !!q.isOwner.get(userId) };
};
module.exports.setUp = setUp;
module.exports.decide = decide;
module.exports.moment = moment;
