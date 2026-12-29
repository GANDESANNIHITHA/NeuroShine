// Email alerts about bookings. server.js adds these routes to its own.
// People turn them on themselves and prove the address is theirs with a code, so a mistyped address never gets someone else's news.
// Emails never say who the patient is, which hospital it is, or why. People sign in to see that.
"use strict";
const crypto = require("node:crypto");
const email = require("./email.js");

const CODE_LIFE = 15 * 60e3, CODE_TRIES = 5, TRIES = 3, WAIT = 5 * 60e3;
// SITE_URL, like https://example.org, adds a link to the emails. Without it they only name the page.
// Render gives its own address in RENDER_EXTERNAL_URL.
const ADDRESS = process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || "", SITE = /^https?:\/\/[^\s/]+\/?$/.test(ADDRESS) ? ADDRESS.replace(/\/$/, "") : "";

const PATIENT = ["My bookings", "bookings.html"], STAFF = ["For hospitals", "myhospital.html"], OWNER = ["Check hospitals", "owner.html"], PARENT = ["Achievements", "achievements.html"];
const ALERTS = {
  request: [STAFF, "New booking request", "A patient has sent you a booking request."],
  urgent: [STAFF, "New urgent booking request", "A patient has asked for an urgent visit. Please read it as soon as you can."],
  booked: [STAFF, "New booking", "A patient has booked one of your open times. It's already confirmed."],
  cancelled: [STAFF, "A patient cancelled a booking", "A patient has cancelled a booking."],
  approved: [STAFF, "Your hospital is on the site", "Your hospital has been approved. Patients can now book it."],
  hidden: [STAFF, "Your hospital isn't on the site", "Your hospital isn't shown on the site. Sign in to see why."],
  waiting: [OWNER, "A hospital is waiting for your check", "A hospital has registered, or changed its details. Patients can't see it until you approve it."],
  community: [OWNER, "Something from parents needs your check", "A family get-together is waiting for you, or someone sent a report."],
  hello: [PARENT, "Another parent said hello", "Another parent would like to be in touch. They can't see your email address unless you say yes."],
  helloyes: [PARENT, "Your hello was answered", "Another parent said yes. Sign in to see how to reach them."],
  confirmed: [PATIENT, "Your booking is confirmed", "Your booking is confirmed. Sign in to see the date and time."],
  changed: [PATIENT, "Your booking has changed", "A hospital has updated your booking. Sign in to see what changed."],
  message: [PATIENT, "A hospital has sent you a message", "A hospital has sent you a message about your booking. Sign in to read it."],
  declined: [PATIENT, "Your booking isn't going ahead", "A hospital can't take your booking. Sign in to see its message, or call the hospital."]
};
function message(type) {
  const [[page, file], subject, text] = ALERTS[type];
  return [subject, `${text}\n\nSign in to NeuroShine, then open "${page}" from the menu.${SITE ? `\n${SITE}/${file}` : ""}\n\nWe keep details out of emails to protect people's privacy. Please don't reply: nobody reads this inbox for emergencies.\nTo stop these emails, choose "Turn off" on that page.\n`];
}

module.exports = function (db, { HttpError, readJson, need, send, limit, str }) {
  db.exec("CREATE TABLE IF NOT EXISTS alerts (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, since INTEGER NOT NULL)");
  const q = {
    address: db.prepare("SELECT u.email FROM alerts a JOIN users u ON u.id = a.user_id WHERE a.user_id = ?"),
    on: db.prepare("INSERT OR IGNORE INTO alerts (user_id, since) VALUES (?, ?)"),
    off: db.prepare("DELETE FROM alerts WHERE user_id = ?")
  };
  const codes = new Map(); // user id -> { code, until, tries }, in memory only

  // Alerts wait in line and go one at a time, so nobody's page waits for the mail server. The line is lost if the server stops.
  const queue = [];
  let busy = false;
  function tell(userId, type) {
    if (!email.ready() || !q.address.get(userId)) return;
    if (!queue.some((j) => j.userId === userId && j.type === type)) queue.push({ userId, type, tries: 0 });
    run();
  }
  async function run() {
    if (busy) return;
    busy = true;
    while (queue.length) {
      const job = queue.shift(), to = q.address.get(job.userId); // looked up now, in case they've just turned alerts off
      if (!to) continue;
      try { await email.send(to.email, ...message(job.type)); } catch (e) {
        console.error("An email alert wasn't sent: " + e.message);
        if (!e.final && ++job.tries < TRIES) setTimeout(() => { queue.push(job); run(); }, job.tries * WAIT).unref();
      }
    }
    busy = false;
  }

  const view = (u) => ({ available: email.ready() && email.can(u.email), on: !!q.address.get(u.id), email: u.email });
  const routes = {
    "GET /api/alerts": async (req, res) => send(res, 200, view(need(req))),

    "POST /api/alerts/code": async (req, res) => {
      await readJson(req);
      const u = need(req);
      if (!view(u).available) throw new HttpError(409, "Email alerts aren't available right now.");
      // By address, so deleting an account and making it again doesn't send more.
      limit("code|" + u.email, 3, 3600e3, "We've sent three codes already. Check your spam folder, or try again in an hour.");
      const code = String(crypto.randomInt(1e6)).padStart(6, "0");
      try {
        await email.send(u.email, "Your NeuroShine code: " + code, `Your code is ${code}. It works for 15 minutes.\n\nEnter it on NeuroShine to turn on email alerts.\n\nDidn't ask for this? You can ignore this email. Someone may have typed your address by mistake.\n`);
      } catch (e) {
        console.error("A code wasn't sent: " + e.message);
        throw new HttpError(502, "We couldn't send the email. Please try again later.");
      }
      codes.set(u.id, { code, until: Date.now() + CODE_LIFE, tries: 0 });
      setTimeout(() => { const c = codes.get(u.id); if (c && c.until <= Date.now()) codes.delete(u.id); }, CODE_LIFE + 1000).unref();
      send(res, 200, { ok: true });
    },

    "POST /api/alerts": async (req, res) => {
      const b = await readJson(req), u = need(req);
      if (b.on === true) {
        const c = codes.get(u.id);
        if (!c || c.until <= Date.now() || ++c.tries > CODE_TRIES) { codes.delete(u.id); throw new HttpError(400, "That code has expired. Ask for a new one.", "code"); }
        if (str(b.code).replace(/\s/g, "") !== c.code) throw new HttpError(400, "That isn't the code we sent. Check the newest email.", "code");
        codes.delete(u.id);
        q.on.run(u.id, Date.now());
      } else if (b.on === false) q.off.run(u.id);
      else throw new HttpError(400, "Bad request.");
      send(res, 200, view(u));
    }
  };
  return { routes, tell };
};
