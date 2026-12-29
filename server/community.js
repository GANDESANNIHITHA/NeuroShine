// Find a buddy, mentors and family get-togethers (achievements.html). server.js adds these routes to its own.
//   - Only signed-in people can see the buddy list, and only a nickname and a few lines about each person.
//   - Email addresses are shared only after both people say yes.
//   - A get-together shows only after the site's owner approves it on owner.html.
//   - Anything that's reported is hidden straight away, until the owner has looked at it.
"use strict";

const ROLES = ["buddy", "mentor", "offer"], AGES = ["0-5", "6-12", "13-17", "18+"];
const DAY = 24 * 3600e3;

module.exports = function (db, { HttpError, readJson, need, send, limit, str, isOwner, tell }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS buddies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      nick TEXT NOT NULL, role TEXT NOT NULL, state TEXT NOT NULL, city TEXT NOT NULL, child TEXT NOT NULL, about TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'shown', -- shown, hidden (reported) or removed (by the owner, so they can't list themselves again)
      since INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS hellos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      to_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      note TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'asked', -- asked, yes or no
      at INTEGER NOT NULL,
      UNIQUE (from_id, to_id)
    );
    CREATE TABLE IF NOT EXISTS meets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL, place TEXT NOT NULL, city TEXT NOT NULL, state TEXT NOT NULL, day TEXT NOT NULL, time TEXT NOT NULL, about TEXT NOT NULL, link TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending', -- pending, approved or hidden
      at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reports (
      by_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL, target INTEGER NOT NULL, reason TEXT NOT NULL, at INTEGER NOT NULL,
      PRIMARY KEY (by_id, kind, target)
    );
  `);
  const q = {
    mine: db.prepare("SELECT * FROM buddies WHERE user_id = ?"),
    byId: db.prepare("SELECT * FROM buddies WHERE id = ?"),
    people: db.prepare("SELECT * FROM buddies WHERE status = 'shown' AND user_id <> ? ORDER BY since DESC LIMIT 300"),
    put: db.prepare("INSERT INTO buddies (user_id, nick, role, state, city, child, about, since) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET nick = excluded.nick, role = excluded.role, state = excluded.state, city = excluded.city, child = excluded.child, about = excluded.about"),
    drop: db.prepare("DELETE FROM buddies WHERE user_id = ?"),
    setBuddy: db.prepare("UPDATE buddies SET status = ? WHERE id = ?"),
    between: db.prepare("SELECT * FROM hellos WHERE (from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1)"),
    hello: db.prepare("INSERT INTO hellos (from_id, to_id, note, at) VALUES (?, ?, ?, ?)"),
    hellos: db.prepare("SELECT h.*, f.email from_email, t.email to_email, fb.nick from_nick, tb.nick to_nick, fb.status from_status FROM hellos h JOIN users f ON f.id = h.from_id JOIN users t ON t.id = h.to_id LEFT JOIN buddies fb ON fb.user_id = h.from_id LEFT JOIN buddies tb ON tb.user_id = h.to_id WHERE ? IN (h.from_id, h.to_id) ORDER BY h.at DESC"),
    helloById: db.prepare("SELECT * FROM hellos WHERE id = ?"),
    answer: db.prepare("UPDATE hellos SET status = ? WHERE id = ? AND to_id = ? AND status = 'asked'"),
    delHello: db.prepare("DELETE FROM hellos WHERE id = ? AND ? IN (from_id, to_id) AND status = 'yes'"),
    delMine: db.prepare("DELETE FROM hellos WHERE id = ? AND from_id = ? AND status = 'asked'"),
    meets: db.prepare("SELECT * FROM meets WHERE status = 'approved' AND day >= ? ORDER BY day, time LIMIT 200"),
    myMeets: db.prepare("SELECT * FROM meets WHERE user_id = ? ORDER BY day DESC LIMIT 20"),
    meet: db.prepare("SELECT * FROM meets WHERE id = ?"),
    addMeet: db.prepare("INSERT INTO meets (user_id, title, place, city, state, day, time, about, link, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"),
    waiting: db.prepare("SELECT count(*) n FROM meets WHERE user_id = ? AND status = 'pending' AND day >= ?"),
    delMeet: db.prepare("DELETE FROM meets WHERE id = ? AND user_id = ?"),
    setMeet: db.prepare("UPDATE meets SET status = ? WHERE id = ?"),
    report: db.prepare("INSERT OR IGNORE INTO reports (by_id, kind, target, reason, at) VALUES (?, ?, ?, ?, ?)"),
    reasons: db.prepare("SELECT reason FROM reports WHERE kind = ? AND target = ? AND reason <> '' ORDER BY at"),
    clear: db.prepare("DELETE FROM reports WHERE kind = ? AND target = ?"),
    checkMeets: db.prepare("SELECT m.*, u.email FROM meets m JOIN users u ON u.id = m.user_id WHERE m.status = 'pending' OR (m.status = 'hidden' AND EXISTS (SELECT 1 FROM reports r WHERE r.kind = 'meet' AND r.target = m.id)) ORDER BY m.at"),
    checkBuddies: db.prepare("SELECT b.*, u.email FROM buddies b JOIN users u ON u.id = b.user_id WHERE b.status = 'hidden' ORDER BY b.since"),
    owners: db.prepare("SELECT user_id FROM owners")
  };

  // Plain text only. Contact details are refused, so nobody shares them before both people agree.
  function text(value, field, max, name, needed) {
    const t = str(value).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/ +/g, " ").trim();
    if (needed && !t) throw new HttpError(400, `Please fill in ${name}.`, field);
    if (t.length > max) throw new HttpError(400, `Keep ${name} under ${max} characters.`, field);
    if (/@|https?:|www\.|\b[a-z0-9-]+\.(com|org|net|in|us|io|co|me)\b/i.test(t) || /(\d[\s().+-]*){7,}/.test(t)) throw new HttpError(400, "Please leave out phone numbers, email addresses and links here.", field);
    return t;
  }
  function pick(value, list, field, message) { if (!list.includes(value)) throw new HttpError(400, message, field); return value; }
  const state = (v) => { const s = str(v); if (!/^[A-Z]{2}$/.test(s)) throw new HttpError(400, "Choose where you live.", "state"); return s; }; // XX means outside the US
  const today = () => new Date(Date.now() - 12 * 3600e3).toISOString().slice(0, 10); // still today in every US time zone
  const person = (b) => ({ id: b.id, nick: b.nick, role: b.role, state: b.state, city: b.city, child: b.child, about: b.about });
  const meetView = (m) => ({ id: m.id, title: m.title, place: m.place, city: m.city, state: m.state, day: m.day, time: m.time, about: m.about, link: m.link });
  function tellOwners() { for (const o of q.owners.all()) tell(o.user_id, "community"); }
  function needOwner(req) { const u = need(req); if (!isOwner(u.id)) throw new HttpError(403, "Only the site's owner can do this."); return u; }
  function visible(u) { const me = q.mine.get(u.id); if (!me) throw new HttpError(409, "Add yourself to the list first, so the other person knows who's asking."); if (me.status !== "shown") throw new HttpError(403, "Your listing is hidden while we look at it."); return me; }

  function all(u) {
    const me = q.mine.get(u.id), said = q.hellos.all(u.id);
    return {
      me: me ? { ...person(me), hidden: me.status !== "shown" } : null,
      // People you've already said hello to are in "hellos" instead.
      people: me && me.status === "shown" ? q.people.all(u.id).filter((b) => !said.some((h) => h.from_id === b.user_id || h.to_id === b.user_id)).map(person) : [],
      hellos: said.filter((h) => h.from_id === u.id || (h.status !== "no" && (!h.from_status || h.from_status === "shown"))).map((h) => {
        const mine = h.from_id === u.id;
        return { id: h.id, mine, nick: (mine ? h.to_nick : h.from_nick) || "Someone who left the list", note: h.note, status: mine && h.status === "no" ? "asked" : h.status, email: h.status === "yes" ? (mine ? h.to_email : h.from_email) : "" };
      })
    };
  }
  function check() {
    return {
      meets: q.checkMeets.all().map((m) => ({ ...meetView(m), email: m.email, reported: m.status === "hidden", reasons: q.reasons.all("meet", m.id).map((r) => r.reason) })),
      buddies: q.checkBuddies.all().map((b) => ({ ...person(b), email: b.email, reasons: q.reasons.all("buddy", b.id).map((r) => r.reason) }))
    };
  }

  const routes = {
    "GET /api/buddies": async (req, res) => send(res, 200, all(need(req))),

    "POST /api/buddies": async (req, res) => {
      const b = await readJson(req), u = need(req);
      const old = q.mine.get(u.id);
      // A reported listing stays put, so nobody can clear a report by leaving and joining again.
      if (old && old.status !== "shown") throw new HttpError(403, "Your listing is hidden because someone reported it. The site's owner will look at it.");
      if (b.remove === true) { q.drop.run(u.id); return send(res, 200, all(u)); }
      const row = [
        text(b.nick, "nick", 30, "a nickname", true), pick(b.role, ROLES, "role", "Choose what you're looking for."), state(b.state), text(b.city, "city", 60, "the city"),
        pick(b.child, AGES, "child", "Choose an age group."), text(b.about, "about", 300, "the part about you")
      ];
      if (b.adult !== true) throw new HttpError(400, "This list is for adults. Please confirm that you're 18 or older.", "adult");
      limit("buddy|" + u.id, 20, 3600e3);
      q.put.run(u.id, ...row, Date.now());
      send(res, 200, all(u));
    },

    "POST /api/hello": async (req, res) => {
      const b = await readJson(req), u = need(req);
      visible(u);
      const to = q.byId.get(Number(b.id) || 0);
      if (!to || to.status !== "shown" || to.user_id === u.id) throw new HttpError(404, "That person isn't on the list anymore.");
      const note = text(b.note, "note", 300, "your message");
      if (q.between.get(u.id, to.user_id)) throw new HttpError(409, "You two have already been in touch here.");
      limit("hello|" + u.id, 10, DAY, "That's 10 hellos today. Please wait until tomorrow to send more.");
      q.hello.run(u.id, to.user_id, note, Date.now());
      tell(to.user_id, "hello");
      send(res, 200, all(u));
    },

    // yes: share both email addresses. no: the other person isn't told. end: take back a hello, or stop sharing.
    "POST /api/hello/answer": async (req, res) => {
      const b = await readJson(req), u = need(req), id = Number(b.id) || 0, h = q.helloById.get(id);
      let done;
      if (b.answer === "yes") { done = q.answer.run("yes", id, u.id); if (done.changes) tell(h.from_id, "helloyes"); }
      else if (b.answer === "no") done = q.answer.run("no", id, u.id);
      else if (b.answer === "end") { done = q.delHello.run(id, u.id); if (!done.changes) done = q.delMine.run(id, u.id); }
      else throw new HttpError(400, "Bad request.");
      if (!done.changes) throw new HttpError(409, "That has already changed. Reload the page to see it.");
      send(res, 200, all(u));
    },

    "GET /api/meets": async (req, res) => send(res, 200, { meets: q.meets.all(today()).map(meetView) }),
    "GET /api/meets/mine": async (req, res) => send(res, 200, { meets: q.myMeets.all(need(req).id).map((m) => ({ ...meetView(m), status: m.status })) }),

    "POST /api/meets": async (req, res) => {
      const b = await readJson(req), u = need(req);
      if (b.remove) { q.delMeet.run(Number(b.remove) || 0, u.id); return send(res, 200, { ok: true }); }
      const day = str(b.day), time = str(b.time), link = str(b.link).trim();
      const row = [text(b.title, "title", 80, "a name for it", true), text(b.place, "place", 120, "the place", true), text(b.city, "city", 60, "the city", true), state(b.state)];
      const real = /^\d{4}-\d\d-\d\d$/.test(day) && new Date(day + "T12:00:00Z");
      if (!real || isNaN(real) || real.toISOString().slice(0, 10) !== day || day < today() || real > Date.now() + 366 * DAY) throw new HttpError(400, "Choose a date in the next year.", "day");
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new HttpError(400, "Choose a time.", "time");
      const about = text(b.about, "about", 500, "the details");
      if (link && (link.length > 200 || !/^https:\/\/[^\s"<>]+$/.test(link))) throw new HttpError(400, "The link needs to start with https://", "link");
      if (b.adult !== true) throw new HttpError(400, "Please confirm that you're 18 or older and that it's in a public place.", "adult");
      if (q.waiting.get(u.id, today()).n >= 3) throw new HttpError(409, "You have 3 get-togethers waiting to be checked. Please wait for those first.");
      limit("meet|" + u.id, 10, DAY);
      q.addMeet.run(u.id, ...row, day, time, about, link, Date.now());
      tellOwners();
      send(res, 201, { ok: true });
    },

    "POST /api/report": async (req, res) => {
      const b = await readJson(req), u = need(req), id = Number(b.id) || 0;
      const row = b.kind === "buddy" ? q.byId.get(id) : b.kind === "meet" ? q.meet.get(id) : null;
      if (!row) throw new HttpError(404, "That isn't on the site anymore.");
      if (row.user_id === u.id) throw new HttpError(400, "That one is yours. You can remove it instead.");
      limit("report|" + u.id, 5, DAY, "You've sent 5 reports today. In danger? Call 911.");
      q.report.run(u.id, b.kind, id, str(b.reason).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 300), Date.now());
      (b.kind === "buddy" ? q.setBuddy : q.setMeet).run("hidden", id);
      tellOwners();
      send(res, 200, { ok: true });
    },

    "GET /api/community": async (req, res) => { needOwner(req); send(res, 200, check()); },

    "POST /api/community": async (req, res) => {
      const b = await readJson(req);
      needOwner(req);
      const id = Number(b.id) || 0, row = b.kind === "buddy" ? q.byId.get(id) : b.kind === "meet" ? q.meet.get(id) : null;
      if (!row) throw new HttpError(404, "That isn't on the site anymore.");
      if (b.action === "approve") (b.kind === "buddy" ? q.setBuddy : q.setMeet).run(b.kind === "buddy" ? "shown" : "approved", id);
      else if (b.action === "remove") { (b.kind === "buddy" ? q.setBuddy : q.setMeet).run(b.kind === "buddy" ? "removed" : "hidden", id); }
      else throw new HttpError(400, "Bad request.");
      q.clear.run(b.kind, id);
      send(res, 200, check());
    }
  };
  return { routes };
};
