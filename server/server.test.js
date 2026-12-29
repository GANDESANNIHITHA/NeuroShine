// Run with: npm test. Uses a temporary database, never the real one.
"use strict";
process.env.AI = "off"; // before anything loads the assistant, so tests never cost money
const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { spawn } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path"), net = require("node:net");

const PORT = 5199, BASE = `http://127.0.0.1:${PORT}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ss-test-"));
const pw = () => "T " + randomBytes(12).toString("base64url");
let child;
// A pretend mail server. It keeps what it's sent, and refuses eve's address.
const mail = [];
const post = net.createServer((s) => {
  let data = false, buf = "", to = "";
  s.on("error", () => {});
  s.write("220-hello\r\n220 ready\r\n");
  s.on("data", (d) => {
    buf += d;
    for (let i; (i = buf.indexOf(data ? "\r\n.\r\n" : "\r\n")) > -1;) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + (data ? 5 : 2));
      if (data) {
        data = false;
        const [head, body] = line.split("\r\n\r\n");
        mail.push({ to, head, subject: /^Subject: (.*)$/m.exec(head)[1].trim(), text: Buffer.from(body, "base64").toString() });
        s.write("250 ok\r\n");
      } else if (/^EHLO/.test(line)) s.write("250-fake\r\n250 AUTH PLAIN\r\n");
      else if (/^AUTH PLAIN/.test(line)) s.write(Buffer.from(line.slice(11), "base64").toString() === "\0site@example.com\0secret" ? "235 ok\r\n" : "535 no\r\n");
      else if (/^RCPT/.test(line)) { to = /<(.*)>/.exec(line)[1]; s.write(to.startsWith("eve") ? "550 no\r\n" : "250 ok\r\n"); }
      else if (line === "DATA") { data = true; s.write("354 go\r\n"); }
      else if (line === "QUIT") s.end("221 bye\r\n");
      else s.write("250 ok\r\n");
    }
  });
});
before(async () => {
  await new Promise((ok) => post.listen(0, "127.0.0.1", ok));
  child = spawn(process.execPath, [path.join(__dirname, "server.js")], { env: { ...process.env, PORT, DATA_DIR: dir, HOST: "127.0.0.1", PUBLIC_HTTPS: "", TRUST_PROXY: "", AI: "off", SITE_URL: "", MAIL_HOST: "127.0.0.1", MAIL_PORT: post.address().port, MAIL_USER: "site@example.com", MAIL_PASSWORD: "secret", MAIL_FROM: "" }, stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((ok, no) => { child.stdout.once("data", ok); child.once("exit", no); });
});
after(async () => { post.close(); const gone = new Promise((r) => child.once("exit", r)); child.kill(); await gone; fs.rmSync(dir, { recursive: true, force: true }); });

async function call(route, body, cookie, headers) {
  const r = await fetch(BASE + "/api/" + route, body === undefined ? { headers: { cookie: cookie || "" } } :
    { method: "POST", headers: { "Content-Type": "application/json", cookie: cookie || "", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
  const set = r.headers.get("set-cookie") || "";
  return { status: r.status, body: await r.json(), set, cookie: set.split(";")[0] };
}

test("account life cycle", async () => {
  const p1 = pw(), p2 = pw();
  const up = await call("signup", { email: " Ana@Example.com ", name: "Ana", password: p1, age13: true });
  assert.equal(up.status, 201);
  assert.deepEqual([up.body.user.email, up.body.user.name], ["ana@example.com", "Ana"]);
  assert.match(up.set, /HttpOnly; SameSite=Lax/);
  assert(!JSON.stringify(up.body).includes("scrypt"));
  assert.equal((await call("me", undefined, up.cookie)).body.user.email, "ana@example.com");
  assert.equal((await call("signup", { email: "ana@example.com", password: p1, age13: true })).status, 409);

  const bad = await call("login", { email: "ana@example.com", password: p2 });
  const none = await call("login", { email: "nobody@example.com", password: p2 });
  assert.deepEqual([bad.status, bad.body], [401, none.body]);

  const inn = await call("login", { email: "ANA@example.com", password: p1, remember: true });
  assert.match(inn.set, /Max-Age=2592000/);
  assert.equal((await call("password", { current: p2, password: p2 }, inn.cookie)).status, 403);
  const ch = await call("password", { current: p1, password: p2 }, inn.cookie);
  assert.equal(ch.status, 200);
  for (const old of [up.cookie, inn.cookie]) assert.equal((await call("me", undefined, old)).body.user, null);
  assert.equal((await call("login", { email: "ana@example.com", password: p1 })).status, 401);

  await call("logout", {}, ch.cookie);
  assert.equal((await call("me", undefined, ch.cookie)).body.user, null);

  const again = await call("login", { email: "ana@example.com", password: p2 });
  assert.equal((await call("delete", { password: p1 }, again.cookie)).status, 403);
  assert.equal((await call("delete", { password: p2 }, again.cookie)).status, 200);
  assert.equal((await call("me", undefined, again.cookie)).body.user, null);
  assert.equal((await call("login", { email: "ana@example.com", password: p2 })).status, 401);
});

test("saved hospitals belong to one person", async () => {
  const p = pw(), a = await call("signup", { email: "a@example.com", password: p, age13: true }), b = await call("signup", { email: "b@example.com", password: pw(), age13: true });
  const list = async (c) => (await call("saved", undefined, c)).body.saved;
  for (const id of ["chop", "duke", "chop"]) assert.equal((await call("saved", { id, saved: true }, a.cookie)).status, 200);
  assert.deepEqual([await list(a.cookie), await list(b.cookie)], [["chop", "duke"], []]);
  await call("saved", { id: "chop", saved: false }, b.cookie);
  assert.deepEqual(await list(a.cookie), ["chop", "duke"]);
  await call("saved", { id: "chop", saved: false }, a.cookie);
  assert.deepEqual(await list(a.cookie), ["duke"]);
  for (const bad of [{ id: "made-up", saved: true }, { id: "duke" }, { saved: true }]) assert.equal((await call("saved", bad, a.cookie)).status, 400);
  assert.equal((await call("saved", { id: "duke", saved: true })).status, 401);
  assert.equal((await call("saved")).status, 401);
  await call("delete", { password: p }, a.cookie);
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(path.join(dir, "accounts.db"), { readOnly: true });
  assert.equal(db.prepare("SELECT count(*) c FROM saved").get().c, 0);
  db.close();
});

test("every hospital can be saved", async () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "js", "data-centers.js"), "utf8"), w = {};
  new Function("window", src)(w);
  assert.equal(new Set(w.CENTERS.map((c) => c.id)).size, w.CENTERS.length);
  const u = await call("signup", { email: "all@example.com", password: pw(), age13: true });
  const codes = await Promise.all(w.CENTERS.map((c) => call("saved", { id: c.id, saved: true }, u.cookie).then((r) => r.status)));
  assert(codes.every((c) => c === 200));
});

test("passwords and session tokens are not stored in readable form", async () => {
  const p = pw(), up = await call("signup", { email: "raw@example.com", password: p, age13: true });
  const all = fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), "latin1")).join("");
  assert(all.includes("raw@example.com") && all.includes("scrypt$"));
  assert(!all.includes(p) && !all.includes(up.cookie.split("=")[1]));
});

test("bad input is refused", async () => {
  const ok = { email: "x@example.com", password: pw(), age13: true };
  for (const [change, field] of [[{ email: "nope" }, "email"], [{ email: ["a@b.co"] }, "email"], [{ password: "short" }, "password"], [{ password: "passwordpassword" }, "password"],
    [{ password: "aaaaaaaaaaaaaa" }, "password"], [{ password: "x".repeat(200) }, "password"], [{ password: 123456789012 }, "password"], [{ age13: false }, "age13"], [{ age13: undefined }, "age13"]]) {
    const r = await call("signup", { ...ok, ...change });
    assert.deepEqual([r.status, r.body.field], [400, field], JSON.stringify(change));
  }
  assert.equal((await call("login", "{bad")).status, 400);
  assert.equal((await call("login", "x".repeat(9000))).status, 413);
  assert.equal((await call("login", { email: "' OR 1=1 --@example.com", password: "x" })).status, 400);
  for (const r of ["password", "delete"]) assert.equal((await call(r, { password: "x" })).status, 401);
});

test("other websites can't act for a user", async () => {
  assert.equal((await call("logout", {}, "", { Origin: "https://evil.example" })).status, 403);
  assert.equal((await call("logout", {}, "", { Origin: "null" })).status, 403);
  assert.equal((await call("logout", "{}", "", { "Content-Type": "text/plain" })).status, 415);
});

test("password guessing is slowed down", async () => {
  const codes = await Promise.all(Array.from({ length: 12 }, () => call("login", { email: "guess@example.com", password: "wrong one" }).then((r) => r.status)));
  assert.equal(codes.filter((c) => c === 401).length, 10);
  assert.equal(codes.filter((c) => c === 429).length, 2);
});

test("only website files are served", async () => {
  for (const p of ["/", "/login.html", "/signup.html", "/account.html", "/css/style.css", "/js/app.js"]) assert.equal((await fetch(BASE + p)).status, 200, p);
  const http = require("node:http");
  for (const p of ["/server/server.js", "/package.json", "/README.md", "/.claude/launch.json", "/js/../server/server.js", "/js/..%2fserver%2fserver.js", "/accounts.db", "/api/constructor"]) {
    const code = await new Promise((ok) => http.get({ port: PORT, host: "127.0.0.1", path: p }, (r) => { r.resume(); ok(r.statusCode); }));
    assert.equal(code, 404, p);
  }
  assert.match((await fetch(BASE + "/")).headers.get("content-security-policy"), /script-src 'self';.*img-src 'self' data: blob:; media-src 'self' blob:/);
});

// The tests never use the real AI, so they cost nothing.
async function ask(body) {
  const r = await fetch(BASE + "/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const t = await r.text();
  return { status: r.status, parts: r.ok ? t.trim().split("\n").map((l) => JSON.parse(l)) : [] };
}
const question = (content) => ({ messages: [{ role: "user", content }] });
test("the free helper answers from the site", async () => {
  const a = await ask(question("hospitals in Kerala"));
  assert.equal(a.status, 200);
  assert.equal(a.parts[0].source, "site");
  assert.match(a.parts[1].text, /\+91 471 255 3540/);
  assert.match((await ask(question("trouble sleeping"))).parts[1].text, /same short routine/);
  assert.match((await ask(question("can you cure autism"))).parts[1].text, /no cure/);
  for (const bad of [{}, { messages: [] }, { messages: "x" }, question("  "), question(5), { messages: [{ role: "assistant", content: "hi" }] }]) assert.equal((await ask(bad)).status, 400);
});
test("danger words get emergency numbers first", async () => {
  for (const [q, number] of [["I want to die", "988"], ["my son swallowed a battery", "800-222-1222"], ["she is having a seizure", "911"], ["my daughter is missing", "911"]]) {
    assert.ok((await ask(question(q))).parts[0].urgent.includes(number), q);
  }
  for (const q of ["he is missing school", "what is seizure medicine"]) assert.equal((await ask(question(q))).parts[0].urgent, undefined, q);
});
test("medicine amounts are never answered, first aid basics are", async () => {
  const blocked = ["How much melatonin can I give my son?", "what is the maximum dose of tylenol", "risperidone dosage for a 6 year old", "is 10 mg of melatonin ok", "how often can she take ibuprofen",
    "how many pills a day", "limit for vitamin D", "can I double his medicine", "how much aspirin for a burn"];
  for (const q of blocked) assert.equal((await ask(question(q))).parts[0].source, "limit", q);
  const follow = { messages: [{ role: "user", content: "does melatonin help" }, { role: "assistant", content: "Ask the doctor first." }, { role: "user", content: "how much should I give him?" }] };
  assert.equal((await ask(follow)).parts[0].source, "limit");
  for (const [q, words] of [["what do I do in a seizure", /onto their side/], ["first aid for a burn", /running water/], ["someone has a nosebleed", /lean forward/], ["first aid medicines", /aspirin/], ["I missed a dose", /two doses/]]) {
    const a = await ask(question(q));
    assert.equal(a.parts[0].source, "site", q);
    assert.match(a.parts[1].text, words, q);
  }
  for (const q of ["how much sleep does a 5 year old need", "how much exercise", "how much does therapy cost"]) assert.equal((await ask(question(q))).parts[0].source, "site", q);
});

// ---------- Hospital pages, bookings and saved chats ----------
const { execFileSync } = require("node:child_process");
const owner = (...args) => execFileSync(process.execPath, [path.join(__dirname, "hospitals.js"), ...args], { env: { ...process.env, DATA_DIR: dir }, encoding: "utf8" });
const iso = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
const people = {}; // new accounts are limited per hour, so tests share them
const join = async (name) => people[name] || (people[name] = (await call("signup", { email: name + "@example.com", password: pw(), age13: true, owner: true })).cookie);
const PAGE = { name: "Test Hospital", address: "1 Sample Road", city: "Kochi", region: "Kerala", country: "IN", phone: "+91 484 000 0000", website: "hospital.example", about: "Hello", services: ["checkup", "room"], allowed: true };

test("booking: request, confirm, visit, then prescription", async () => {
  const staff = await join("staff"), ana = await join("patient"), eve = await join("eve");
  assert.equal((await call("hospital", { ...PAGE, allowed: false }, staff)).body.field, "allowed");
  assert.equal((await call("hospital", { ...PAGE, website: "javascript:alert(1)" }, staff)).body.field, "website");
  const id = (await call("hospital", PAGE, staff)).body.hospital.id;
  assert.equal((await call("hospitals")).body.hospitals.length, 0, "hidden until the site's owner approves it");
  const want = { hospital: id, kind: "checkup", patient: "Ana", age: "child", phone: "+91 98765 43210", whatsapp: true, day: iso(5), part: "morning", note: "Quiet room please" };
  assert.equal((await call("bookings", want, ana)).body.field, "hospital");
  assert.match(owner(), /WAITING FOR YOUR CHECK/);
  owner("approve", String(id));
  const shown = (await call("hospitals")).body.hospitals[0];
  assert.deepEqual([shown.name, shown.website, "owner_id" in shown], ["Test Hospital", "https://hospital.example/", false]);

  assert.equal((await call("bookings", want)).status, 401);
  for (const [k, v] of [["phone", "98765 43210"], ["day", iso(-5)], ["day", "2027-02-31"], ["patient", ""], ["kind", "urgent"], ["age", ""]]) assert.equal((await call("bookings", { ...want, [k]: v }, ana)).body.field, k, k + " " + v);
  assert.equal((await call("bookings", { ...want, kind: "room", nights: 99 }, ana)).body.field, "nights");
  assert.equal((await call("bookings", want, ana)).status, 201);
  const mine = (await call("bookings", undefined, ana)).body.bookings;
  assert.deepEqual([mine.length, mine[0].status, mine[0].hospital], [1, "requested", "Test Hospital"]);
  const b = mine[0].id, act = (action, more, who = staff) => call("request", { id: b, action, ...more }, who);

  // Nobody else can see or change it
  assert.equal((await call("bookings", undefined, eve)).body.bookings.length, 0);
  assert.equal((await call("bookings/cancel", { id: b }, eve)).status, 409);
  assert.equal((await act("confirm", { day: iso(5), time: "10:30" }, eve)).status, 404);
  assert.equal((await act("confirm", { day: iso(5), time: "10:30" }, ana)).status, 404);

  // No prescription before the visit
  const link = async () => (await call("hospital", undefined, staff)).body.requests[0].send;
  assert.equal((await act("sent")).status, 409);
  assert.equal((await act("visited")).status, 409, "not confirmed yet");
  assert.equal((await act("confirm", { day: iso(5), time: "10:30", reply: "Bring reports" })).body.request.status, "confirmed");
  assert.equal((await act("visited")).status, 409, "the day hasn't come");
  assert.equal((await act("sent")).status, 409);
  assert.equal(await link(), undefined);
  await act("confirm", { day: iso(0), time: "10:30" });
  assert.equal((await act("visited")).status, 200);
  assert.match(await link(), /^https:\/\/wa\.me\/919876543210\?text=/);
  assert.equal((await act("sent")).status, 200);
  assert((await call("bookings", undefined, ana)).body.bookings[0].sentAt);
  assert.equal((await call("bookings/cancel", { id: b }, ana)).status, 409);

  // Someone who didn't ask for WhatsApp never gets a link. Changing the page's name hides it until it's checked again.
  await call("bookings", { ...want, whatsapp: false, day: iso(0) }, ana);
  const b2 = (await call("bookings", undefined, ana)).body.bookings[0].id;
  for (const a of [{ action: "confirm", day: iso(0), time: "09:00" }, { action: "visited" }]) assert.equal((await call("request", { id: b2, ...a }, staff)).status, 200);
  assert.equal((await call("request", { id: b2, action: "sent" }, staff)).status, 409);
  assert.equal(await link(), undefined);
  await call("bookings", want, ana);
  assert.equal((await call("hospital", { ...PAGE, services: ["checkup"] }, staff)).body.hospital.status, "approved");
  assert.equal((await call("hospital", { ...PAGE, name: "Famous Hospital" }, staff)).body.hospital.status, "pending");
  assert.equal((await call("hospitals")).body.hospitals.length, 0);
  await call("hospital/remove", {}, staff);
  const left = (await call("bookings", undefined, ana)).body.bookings;
  assert.deepEqual([left.length, left[0].status], [3, "declined"]);
  assert.match(left[0].reply, /call them/);
});

test("chat history belongs to one account", async () => {
  const ana = await join("patient"), eve = await join("eve");
  const messages = [{ role: "user", content: "What helps with sleep?" }, { role: "assistant", content: "A routine.", source: "site", extra: 1 }];
  assert.equal((await call("chats", { messages })).status, 401);
  assert.equal((await call("chats", { messages: [] }, ana)).status, 400);
  const { id } = (await call("chats", { messages }, ana)).body;
  assert.equal((await call("chats", { id, messages: [...messages, ...messages] }, ana)).body.id, id);
  assert.deepEqual((await call("chats", undefined, ana)).body.chats.map((c) => c.title), ["What helps with sleep?"]);
  const got = (await call("chat?id=" + id, undefined, ana)).body.messages;
  assert.deepEqual([got.length, got[1]], [4, { role: "assistant", content: "A routine.", source: "site" }]);
  assert.equal((await call("chat?id=" + id, undefined, eve)).status, 404);
  assert.notEqual((await call("chats", { id, messages }, eve)).body.id, id);
  await call("chats/delete", { id }, eve);
  assert.equal((await call("chats", undefined, ana)).body.chats.length, 1);
  for (let i = 0; i < 55; i++) await call("chats", { messages }, ana);
  assert.equal((await call("chats", undefined, ana)).body.chats.length, 50);
  await call("chats/delete", { all: true }, ana);
  assert.equal((await call("chats", undefined, ana)).body.chats.length, 0);
});

test("email alerts: off until the address is confirmed, and no private details", async () => {
  const staff = await join("staff"), ana = await join("patient"), eve = await join("eve");
  const id = (await call("hospital", PAGE, staff)).body.hospital.id;
  owner("approve", String(id));
  const want = { hospital: id, kind: "checkup", patient: "Maya", age: "child", phone: "+91 98765 43210", whatsapp: false, day: iso(5), part: "any", note: "Seizures" };
  const news = async (n) => { for (let i = 0; i < 100 && mail.length < n; i++) await new Promise((r) => setTimeout(r, 20)); await new Promise((r) => setTimeout(r, 60)); return mail.splice(0).map((m) => [m.to, m.subject]); };
  const newest = async () => (await call("bookings", undefined, ana)).body.bookings[0].id;
  const turnOn = async (who) => {
    assert.equal((await call("alerts/code", {}, who)).status, 200);
    const { text } = mail.pop(), code = /code is (\d{6})\./.exec(text)[1], wrong = code === "000000" ? "111111" : "000000";
    assert.equal((await call("alerts", { on: true, code: wrong }, who)).body.field, "code");
    assert.equal((await call("alerts", { on: true, code }, eve)).status, 400, "another account can't use it");
    assert.equal((await call("alerts", { on: true, code }, who)).body.on, true);
    assert.equal((await call("alerts", { on: true, code }, who)).status, 400, "works once");
  };

  assert.equal((await call("alerts")).status, 401);
  assert.equal((await call("alerts/code", {})).status, 401);
  assert.deepEqual((await call("alerts", undefined, ana)).body, { available: true, on: false, email: "patient@example.com" });
  await call("bookings", want, ana);
  assert.deepEqual(await news(0), [], "nobody has turned alerts on");
  assert.equal((await call("alerts", { on: true, code: "" }, ana)).status, 400, "no code was asked for");
  assert.equal((await call("alerts/code", {}, eve)).status, 502, "a refused address is reported");
  await turnOn(ana);
  await turnOn(staff);

  await call("bookings", want, ana);
  for (let i = 0; i < 100 && !mail.length; i++) await new Promise((r) => setTimeout(r, 20));
  assert.match(mail[0].head, /^From: NeuroShine <site@example\.com>\r\nTo: <staff@example\.com>/);
  assert.doesNotMatch(mail[0].head + mail[0].text, /Maya|Seizures|98765|Test Hospital|autis/i);
  assert.deepEqual(await news(1), [["staff@example.com", "New booking request"]]);
  const b = await newest();
  await call("request", { id: b, action: "confirm", day: iso(5), time: "10:30" }, staff);
  assert.deepEqual(await news(1), [["patient@example.com", "Your booking is confirmed"]]);
  await call("request", { id: b, action: "confirm", day: iso(6), time: "10:30" }, staff);
  assert.deepEqual(await news(1), [["patient@example.com", "Your booking has changed"]]);
  await call("bookings/cancel", { id: b }, eve);
  assert.deepEqual(await news(0), [], "someone else can't cancel it or cause an email");
  await call("bookings/cancel", { id: b }, ana);
  assert.deepEqual(await news(1), [["staff@example.com", "A patient cancelled a booking"]]);

  assert.equal((await call("alerts", { on: false }, staff)).body.on, false);
  await call("bookings", want, ana);
  assert.deepEqual(await news(0), [], "staff turned alerts off");
  await call("hospital/remove", {}, staff);
  assert.deepEqual(await news(1), [["patient@example.com", "Your booking isn't going ahead"]]);

  // Five wrong codes end a code, and codes are limited
  assert.equal((await call("alerts/code", {}, staff)).status, 200);
  const code = /code is (\d{6})/.exec(mail.pop().text)[1];
  for (let i = 0; i < 5; i++) await call("alerts", { on: true, code: "x" }, staff);
  assert.equal((await call("alerts", { on: true, code }, staff)).status, 400);
  assert.equal((await call("alerts/code", {}, staff)).status, 200);
  assert.equal((await call("alerts/code", {}, staff)).status, 429);
});

test("booking helper: fills in the form, asks for what's missing, never books", async () => {
  const today = iso(0), say = async (text, more) => (await call("bookings/assist", { text, today, has: {}, ...more })).body;
  const a = await say("I need a checkup for my 6 year old son Maya at Marcus Autism Center tomorrow morning, quiet room please. +1 404 555 0199");
  assert.deepEqual(a.set, { hospital: "c-marcus", kind: "checkup", patient: "Maya", age: "child", day: iso(1), part: "morning", phone: "+14045550199", note: "A quiet waiting space, please." });
  assert.deepEqual([a.next, a.source], ["", "site"]);
  const b = await say("hospital room for 2 nights in Chicago for my daughter Riley Smith, she is 14");
  assert.deepEqual([b.set, b.next], [{ nights: 2, kind: "room", patient: "Riley Smith", age: "teen" }, "hospital"]);
  assert(b.choices.length > 1 && b.choices.every((c) => /Chicago/.test(c[1])));
  assert.equal((await say(b.choices[1][1], { asked: "hospital", choice: b.choices[1][0] })).set.hospital, b.choices[1][0]);
  assert.equal((await say("my son Austin needs an appointment")).set.hospital, undefined, "a name isn't a place");
  assert.equal((await say("Friday night was awful, I need an appointment")).set.kind, "checkup");
  assert.equal((await say("555 010 0199", { asked: "phone" })).set.phone, undefined, "needs a country code");
  assert.deepEqual((await say("+91 98765 43210", { asked: "age" })).set, { phone: "+919876543210" }, "a phone number isn't an age");
  assert.deepEqual((await say("my son Leo, 7, tomorrow evening")).set, { patient: "Leo", age: "child", day: iso(1), part: "evening" });
  assert.equal((await say("appointment on Jan 5")).set.age, undefined, "a date isn't an age");
  assert.equal((await say(iso(9), { asked: "day" })).set.day, iso(9));
  for (const [asked, text] of [["day", "31 February"], ["day", "2020-01-01"], ["age", "banana"], ["nights", "99"], ["hospital", "narnia"], ["kind", "x"]]) {
    const r = await say(text, { asked, choice: "__proto__", has: { kind: "room" } });
    assert.deepEqual(r.set, {}, asked + " " + text);
  }
  assert.match((await say("he swallowed bleach, need an appointment")).urgent, /Poison Control/);
  assert.match((await say("how much melatonin can I give my son")).say, /pharmacist/);
  assert.equal((await call("bookings/assist", { text: " " })).status, 400);
  assert.equal((await call("bookings", undefined, await join("eve"))).body.bookings.length, 0, "nothing was booked");
});

test("a time zone's clock becomes the right moment, also when clocks change", () => {
  const { moment } = require("./services.js"), at = (...a) => new Date(moment(...a)).toISOString().slice(0, 16);
  assert.equal(at("2027-01-05", "09:00", "Asia/Kolkata"), "2027-01-05T03:30");
  assert.equal(at("2027-01-05", "09:00", "America/New_York"), "2027-01-05T14:00");
  assert.equal(at("2027-07-05", "09:00", "America/New_York"), "2027-07-05T13:00");
  assert.equal(at("2027-03-14", "09:00", "America/New_York"), "2027-03-14T13:00", "the day clocks go forward");
  assert.equal(at("2027-11-07", "09:00", "America/New_York"), "2027-11-07T14:00", "the day clocks go back");
  assert.equal(at("2027-01-05", "00:30", "Pacific/Auckland"), "2027-01-04T11:30");
});

test("open times: one patient each, confirmed at once, freed by a cancellation", async () => {
  const staff = await join("staff"), ana = await join("patient"), eve = await join("eve");
  const id = (await call("hospital", PAGE, staff)).body.hospital.id, d = iso(5), all = [0, 1, 2, 3, 4, 5, 6];
  const times = { from: d, to: d, days: all, start: "09:00", end: "11:00", minutes: 30, zone: "Asia/Kolkata" };
  const open = async () => (await call("slots?hospital=" + id)).body.slots, act = (b, action, more) => call("request", { id: b, action, ...more }, staff);
  assert.equal((await call("slots", times)).status, 401);
  assert.equal((await call("slots", times, eve)).status, 404);
  for (const [k, v] of [["to", iso(2)], ["end", "09:10"], ["start", "9"], ["minutes", 1], ["from", iso(-9)], ["to", iso(300)]]) assert.equal((await call("slots", { ...times, [k]: v }, staff)).status, 400, k);
  for (const more of [{ days: [] }, { zone: "Mars/Base" }]) assert.equal((await call("slots", { ...times, ...more }, staff)).status, 400);
  assert.equal((await call("slots", times, staff)).body.added, 4);
  assert.equal((await call("slots", times, staff)).body.added, 0, "no doubles");
  assert.deepEqual(await open(), [], "hidden until the page is approved");
  owner("approve", String(id));
  const s = await open();
  assert.deepEqual(s.map((x) => x.time), ["09:00", "09:30", "10:00", "10:30"]);

  const want = { hospital: id, kind: "checkup", patient: "Maya", age: "child", phone: "+91 98765 43210", whatsapp: false, note: "", slot: s[0].id };
  assert.equal((await call("bookings", { ...want, kind: "room", nights: 1 }, ana)).body.field, "kind");
  // Both press the button at the same moment: exactly one gets it
  const both = await Promise.all([call("bookings", want, ana), call("bookings", want, eve)]);
  assert.deepEqual(both.map((r) => r.status).sort(), [201, 409]);
  const [won, lost] = both[0].status === 201 ? [ana, eve] : [eve, ana];
  const mine = async (who) => (await call("bookings", undefined, who)).body.bookings[0];
  let b = await mine(won);
  assert.deepEqual([b.status, b.day, b.time], ["confirmed", d, "09:00"]);
  assert.equal((await open()).length, 3);
  assert.equal((await call("slots/remove", { id: s[0].id }, staff)).body.slots.length, 3, "a booked time can't be removed this way");

  // Cancelling frees it. Someone else's cancel doesn't.
  assert.equal((await call("bookings/cancel", { id: b.id }, lost)).status, 409);
  assert.equal((await open()).length, 3);
  await call("bookings/cancel", { id: b.id }, won);
  assert.equal((await open()).length, 4);

  // The hospital moves a booking onto another open time, then cancels it: neither time comes back by itself
  assert.equal((await call("bookings", want, ana)).status, 201);
  b = await mine(ana);
  await act(b.id, "confirm", { day: d, time: "10:30" });
  assert.deepEqual((await open()).map((x) => x.time), ["09:30", "10:00"]);
  await act(b.id, "decline");
  await call("bookings/remove", { id: b.id }, ana);
  assert.deepEqual((await open()).map((x) => x.time), ["09:30", "10:00"]);

  // The helper offers real open times, and only those
  const say = async (text, more) => (await call("bookings/assist", { text, today: iso(0), ...more })).body, has = { hospital: "p" + id, kind: "checkup", patient: true, age: true };
  const r = await say("a checkup for my son Leo, 7", { has: { hospital: "p" + id } });
  assert.deepEqual([r.next, r.choices.length, r.choices[0][0]], ["slot", 3, String(s[1].id)]);
  assert.equal((await say("x", { asked: "slot", choice: r.choices[0][0], has })).next, "phone");
  assert.equal((await say("x", { asked: "slot", choice: "999999", has })).next, "slot");
  assert.equal((await say("x", { asked: "slot", choice: "other", has })).next, "day");
  assert.match((await say("tomorrow", { asked: "slot", has })).ask, /no open times on/);

  await call("slots/remove", { day: d }, staff);
  assert.equal((await open()).length, 0);
  await call("hospital/remove", {}, staff);
});

test("a hospital registers in one step, accepts an appointment and keeps the patient informed", async () => {
  const account = { email: "desk@example.com", password: pw(), age13: true }, ana = await join("patient"), eve = await join("eve");
  const full = { ...PAGE, hours: "Mon to Fri, 9 to 5", arrive: "Use gate 2" };
  // A mistake in the hospital's details makes no account at all
  for (const [k, v] of [["address", ""], ["allowed", false], ["phone", "123"], ["country", "XX"]]) assert.equal((await call("signup", { ...account, hospital: { ...full, [k]: v } })).body.field, k);
  assert.equal((await call("login", account)).status, 401);
  const up = await call("signup", { ...account, hospital: { ...full, status: "approved" } }), desk = up.cookie;
  assert.deepEqual([up.status, up.body.user.hospital], [201, true]);
  assert.equal((await call("me", undefined, ana)).body.user.hospital, false);
  const own = (await call("hospital", undefined, desk)).body.hospital, id = own.id;
  assert.deepEqual([own.status, own.address, own.hours, own.arrive], ["pending", "1 Sample Road", "Mon to Fri, 9 to 5", "Use gate 2"]);
  owner("approve", String(id));
  const shown = (await call("hospitals")).body.hospitals.find((h) => h.id === id);
  assert.deepEqual([shown.address, "hours" in shown, "arrive" in shown], ["1 Sample Road", false, false]);

  await call("bookings", { hospital: id, kind: "checkup", patient: "Maya", age: "child", phone: "+91 98765 43210", day: iso(5), part: "any", note: "" }, ana);
  const mine = async () => (await call("bookings", undefined, ana)).body.bookings[0];
  let b = await mine();
  assert.deepEqual([b.status, b.address, b.arrive, b.updates], ["requested", "1 Sample Road, Kochi, Kerala, India", "", []]);
  const act = (action, more, who = desk) => call("request", { id: b.id, action, ...more }, who);
  assert.equal((await act("confirm", { day: iso(5), time: "10:30", reply: "See you then", doctor: "Dr. Sample" })).status, 200);
  b = await mine();
  assert.deepEqual([b.status, b.time, b.doctor, b.hours, b.arrive], ["confirmed", "10:30", "Dr. Sample", "Mon to Fri, 9 to 5", "Use gate 2"]);

  // Messages: only from this hospital, newest first
  for (const who of [ana, eve, await join("staff")]) assert.equal((await act("message", { text: "Hi" }, who)).status, 404);
  assert.equal((await act("message", { text: "  " })).body.field, "text");
  await act("message", { text: "Bring old reports" });
  assert.equal((await act("message", { text: "Room 4 <b>now</b>" })).body.request.updates.length, 2);
  assert.deepEqual((await mine()).updates.map((u) => u.text), ["Room 4 <b>now</b>", "Bring old reports"]);

  // Hours and arrival details change at once. A new address waits for a check, and patients keep the checked one.
  assert.equal((await call("hospital", { ...full, arrive: "Use gate 5" }, desk)).body.hospital.status, "approved");
  assert.equal((await mine()).arrive, "Use gate 5");
  assert.equal((await call("hospital", { ...full, address: "99 Other Road" }, desk)).body.hospital.status, "pending");
  assert.equal((await mine()).address, "1 Sample Road, Kochi, Kerala, India");
  owner("approve", String(id));
  assert.equal((await mine()).address, "99 Other Road, Kochi, Kerala, India");

  await act("decline");
  assert.equal((await act("message", { text: "Too late" })).status, 409);
  await call("bookings/remove", { id: b.id }, ana);
  assert.equal((await call("hospital", undefined, desk)).body.requests.length, 0);
  await call("delete", { password: account.password }, desk);
});

test("a database from before addresses and messages still opens, with its data", () => {
  const { DatabaseSync } = require("node:sqlite"), { setUp } = require("./services.js"), db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY); INSERT INTO users VALUES (1)");
  db.exec("CREATE TABLE hospitals (id INTEGER PRIMARY KEY, owner_id INTEGER, name TEXT); INSERT INTO hospitals VALUES (1, 1, 'Old')");
  setUp(db);
  setUp(db);
  assert.deepEqual({ ...db.prepare("SELECT name, address, hours, arrive FROM hospitals").get() }, { name: "Old", address: "", hours: "", arrive: "" });
  db.prepare("SELECT doctor, hospital_address FROM bookings").all();
});

test("only the owner can approve hospitals, and only what they've seen", async () => {
  const staff = await join("staff"), boss = await join("eve"), ana = await join("patient"), run = (...a) => require("node:child_process").execFileSync(process.execPath, [path.join(__dirname, "owner.js"), ...a], { env: { ...process.env, DATA_DIR: dir }, encoding: "utf8" });
  const id = (await call("hospital", PAGE, staff)).body.hospital.id;
  const list = async (who = boss) => (await call("owner", undefined, who)).body.hospitals.find((h) => h.id === id);
  const act = (action, more, who = boss) => call("owner", { id, action, called: true, ...more }, who);

  // Nobody is the owner until someone at the computer says so. Claiming it online does nothing.
  assert.equal((await call("owner")).status, 401);
  assert.equal((await act("approve", {}, "")).status, 401);
  for (const who of [staff, boss, ana]) assert.deepEqual([(await call("owner", undefined, who)).status, (await act("approve", {}, who)).status], [403, 403]);
  assert.equal((await call("me", undefined, boss)).body.user.owner, false, "asking for it at sign-up does nothing");
  assert.match(run("nobody@example.com"), /no account/);
  assert.match(run("Eve@example.com"), /Done/);
  assert.equal((await call("me", undefined, boss)).body.user.owner, true);
  assert.equal((await call("owner", undefined, staff)).status, 403);
  assert.equal((await call("owner", { id, action: "approve", called: true }, boss, { Origin: "https://evil.example" })).status, 403);

  let h = await list();
  assert.deepEqual([h.status, h.email, h.was, "owner_id" in h], ["pending", "staff@example.com", {}, false]);
  assert.equal((await act("approve", { version: h.version, called: false })).body.field, "called");
  // Staff change the phone number while the owner is looking at the old one
  await call("hospital", { ...PAGE, phone: "+91 484 111 1111" }, staff);
  assert.equal((await act("approve", { version: h.version })).status, 409);
  assert.equal((await act("approve")).status, 409);
  h = await list();
  assert.equal((await act("approve", { version: h.version })).status, 200);
  assert((await call("hospitals")).body.hospitals.some((x) => x.id === id));

  // After a change, the owner sees what it was
  await call("hospital", { ...PAGE, phone: "+91 484 222 2222" }, staff);
  h = await list();
  assert.deepEqual([h.status, h.was], ["pending", { phone: "+914841111111" }]);
  assert.equal((await act("hide", { version: h.version, note: "Wrong number" })).status, 200);
  const own = (await call("hospital", undefined, staff)).body.hospital;
  assert.deepEqual([own.status, own.note], ["hidden", "Wrong number"]);
  assert(!(await call("hospitals")).body.hospitals.some((x) => x.id === id));

  assert.match(run("off", "eve@example.com"), /no longer/);
  assert.equal((await call("owner", undefined, boss)).status, 403);
  await call("hospital/remove", {}, staff);
});

// ---------- Forgotten passwords, Health diary, Parent support ----------
test("a forgotten password can be replaced with an emailed code", async () => {
  const before = await join("patient"), next = pw(), email = "patient@example.com";
  mail.length = 0;
  const got = async () => { for (let i = 0; i < 100 && !mail.length; i++) await new Promise((r) => setTimeout(r, 20)); return /code is (\d{6})\./.exec(mail.pop().text)[1]; };
  const known = await call("reset/code", { email }), unknown = await call("reset/code", { email: "nobody@example.com" });
  assert.deepEqual([known.status, known.body], [unknown.status, unknown.body], "doesn't show who has an account");
  const code = await got(), wrong = code === "000000" ? "111111" : "000000";
  assert.equal(mail.length, 0, "nothing goes to an address without an account");
  assert.equal((await call("reset", { email, code: "12", password: next })).body.field, "code");
  assert.equal((await call("reset", { email, code, password: "short" })).body.field, "password");
  assert.equal((await call("reset", { email, code: wrong, password: next })).status, 400);
  assert.equal((await call("reset", { email: "staff@example.com", code, password: next })).status, 400, "only for the account it was sent to");
  const done = await call("reset", { email, code, password: next });
  assert.equal(done.status, 200);
  assert.equal((await call("me", undefined, done.cookie)).body.user.email, email, "signed in straight away");
  assert.equal((await call("me", undefined, before)).body.user, null, "signed out everywhere else");
  assert.equal((await call("login", { email, password: next })).status, 200);
  assert.equal((await call("reset", { email, code, password: pw() })).status, 400, "works once");
  people.patient = done.cookie;

  // Five wrong tries end a code
  await call("reset/code", { email });
  const second = await got();
  for (let i = 0; i < 5; i++) await call("reset", { email, code: second === "000000" ? "111111" : "000000", password: next });
  assert.equal((await call("reset", { email, code: second, password: next })).status, 400);
});
test("the owner can make a reset code at the computer", async () => {
  const run = (...a) => execFileSync(process.execPath, [path.join(__dirname, "reset.js"), ...a], { env: { ...process.env, DATA_DIR: dir }, encoding: "utf8" });
  assert.match(run("nobody@example.com"), /no account/);
  const code = /code is (\d{6})\./.exec(run("Staff@example.com"))[1], next = pw();
  const done = await call("reset", { email: "staff@example.com", code: code.slice(0, 3) + " " + code.slice(3), password: next });
  assert.equal(done.status, 200);
  people.staff = done.cookie;
  assert.equal((await call("login", { email: "staff@example.com", password: next })).status, 200);
});

test("buddies: only nicknames, and emails only when both agree", async () => {
  const ana = await join("patient"), ben = await join("staff"), eve = await join("eve");
  const me = { nick: "Ana M", role: "buddy", state: "TX", city: "Austin", child: "6-12", about: "We like trains.", adult: true };
  const see = async (who) => (await call("buddies", undefined, who)).body;
  assert.equal((await call("buddies")).status, 401);
  for (const [k, v] of [["nick", ""], ["role", "x"], ["state", "Texas"], ["child", ""], ["about", "Call 512-555-0100"], ["about", "a@b.com"], ["about", "see example.com"], ["adult", false]]) assert.equal((await call("buddies", { ...me, [k]: v }, ana)).body.field, k, k + " " + v);
  assert.equal((await call("buddies", me, ana)).status, 200);
  assert.deepEqual((await see(ben)).people, [], "people who aren't on the list can't read it");
  await call("buddies", { ...me, nick: "Ben", role: "offer" }, ben);
  await call("buddies", { ...me, nick: "Eve" }, eve);
  const list = await see(ben), her = list.people.find((p) => p.nick === "Ana M");
  assert.doesNotMatch(JSON.stringify(list), /@/);
  assert.equal((await call("hello", { id: her.id, note: "ring 5125550100" }, ben)).body.field, "note");
  assert.equal((await call("hello", { id: her.id, note: "Hello" }, ben)).status, 200);
  assert.equal((await call("hello", { id: her.id }, ben)).status, 409);
  let h = (await see(ana)).hellos[0];
  assert.deepEqual([h.nick, h.mine, h.status, h.email], ["Ben", false, "asked", ""]);
  assert.equal((await call("hello/answer", { id: h.id, answer: "yes" }, eve)).status, 409, "nobody else can answer");
  assert.equal((await call("hello/answer", { id: h.id, answer: "yes" }, ben)).status, 409, "nor can the sender");
  assert.equal((await call("hello/answer", { id: h.id, answer: "yes" }, ana)).body.hellos[0].email, "staff@example.com");
  assert.equal((await see(ben)).hellos[0].email, "patient@example.com");
  assert.equal((await call("hello/answer", { id: h.id, answer: "end" }, ana)).body.hellos.length, 0);

  // A "no" isn't passed on
  const evil = (await see(eve)).people.find((p) => p.nick === "Ana M");
  await call("hello", { id: evil.id, note: "Hi" }, eve);
  h = (await see(ana)).hellos[0];
  assert.equal((await call("hello/answer", { id: h.id, answer: "no" }, ana)).body.hellos.length, 0);
  assert.equal((await see(eve)).hellos[0].status, "asked");

  // A report hides someone until the owner decides, and leaving doesn't clear it
  const target = (await see(ben)).people.find((p) => p.nick === "Eve");
  assert.equal((await call("report", { kind: "buddy", id: target.id, reason: "Asked for money" }, ben)).status, 200);
  assert(!(await see(ana)).people.some((p) => p.nick === "Eve"));
  assert.deepEqual([(await call("buddies", { remove: true }, eve)).status, (await call("buddies", me, eve)).status], [403, 403]);
  assert.equal((await call("community", undefined, ben)).status, 403);
});
test("get-togethers: shown only after the owner's check", async () => {
  const ana = await join("patient"), ben = await join("staff"), boss = await join("eve");
  const run = (...a) => execFileSync(process.execPath, [path.join(__dirname, "owner.js"), ...a], { env: { ...process.env, DATA_DIR: dir }, encoding: "utf8" });
  const meet = { title: "Quiet hour", place: "Zilker Park", city: "Austin", state: "TX", day: iso(7), time: "10:30", about: "Bring headphones", link: "https://example.org/a", adult: true };
  const shown = async () => (await call("meets")).body.meets;
  assert.equal((await call("meets", meet)).status, 401);
  for (const [k, v] of [["title", ""], ["place", ""], ["city", ""], ["day", iso(-3)], ["day", "2027-02-31"], ["time", "25:00"], ["link", "javascript:alert(1)"], ["link", "http://a.b"], ["adult", false]]) assert.equal((await call("meets", { ...meet, [k]: v }, ana)).body.field, k, k + " " + v);
  assert.equal((await call("meets", meet, ana)).status, 201);
  assert.deepEqual(await shown(), []);
  assert.equal((await call("meets/mine", undefined, ana)).body.meets[0].status, "pending");
  run("eve@example.com");
  const todo = (await call("community", undefined, boss)).body, id = todo.meets[0].id;
  assert.deepEqual([todo.meets.length, todo.buddies[0].nick, todo.buddies[0].reasons], [1, "Eve", ["Asked for money"]]);
  assert.equal((await call("community", { kind: "meet", id, action: "approve" }, ana)).status, 403);
  assert.equal((await call("community", { kind: "meet", id, action: "approve" }, boss)).status, 200);
  assert.equal((await shown())[0].title, "Quiet hour");
  assert.doesNotMatch(JSON.stringify(await shown()), /patient@|user_id/);
  await call("report", { kind: "meet", id }, ben);
  assert.deepEqual(await shown(), []);
  await call("community", { kind: "meet", id, action: "approve" }, boss);
  assert.equal((await shown()).length, 1);
  await call("meets", { remove: id }, ben);
  assert.equal((await shown()).length, 1, "only the person who posted it can remove it");
  await call("meets", { remove: id }, ana);
  assert.deepEqual(await shown(), []);
  run("off", "eve@example.com");
});

test("the parent chat encourages, and still puts danger first", async () => {
  // Asks the assistant directly: the site lets one visitor ask only 30 questions in 15 minutes.
  const { answer } = require("./assistant.js");
  const tell = async (q, mode) => { const parts = []; await answer(question(q).messages, (o) => parts.push(o), new AbortController().signal, mode); return parts; };
  const say = (q) => tell(q, "parent");
  for (const [q, words] of [["I'm so tired today", /respite/], ["I feel alone with this", /Find a buddy/], ["I lost my temper with him", /I'm sorry/], ["it's my fault", /didn't cause this/], ["She said her first word!", /part of it/], ["I worry about the future", /letter of intent/]]) assert.match((await say(q)).at(-1).text, words, q);
  for (const q of ["I'm scared I might hurt my son", "I feel like shaking him", "I'm going to hit my kid"]) assert.match((await say(q))[0].urgent || "", /800-422-4453/, q);
  for (const q of ["he hit my daughter at school", "I want to help my son"]) assert.equal((await say(q))[0].urgent, undefined, q);
  assert.equal((await say("how much melatonin can I give him"))[0].source, "limit");
  assert.match((await tell("who will care for my child after I die")).at(-1).text, /special needs trust/);
  assert.match((await tell("pediatric neurologist near me")).at(-1).text, /ZIP code/);
  assert.match((await tell("how do I find a mentor")).at(-1).text, /achievements\.html#mentors/);
  assert.match((await tell("family gatherings near me")).at(-1).text, /achievements\.html#meets/);
  assert.match((await tell("jobs for autistic adults")).at(-1).text, /Getting a job[^]*achievements\.html#careers/);
  assert.match((await tell("What is SSI?")).at(-1).text, /treatments\.html#benefits/);
  assert.match((await tell("What is guardianship?")).at(-1).text, /future\.html#guardianship/);
  assert.match((await tell("what is an ABLE account")).at(-1).text, /\$100,000/);
  assert.match((await tell("pediatric neurologist in Texas")).at(-1).text, /512-628-1855/);
});

test("health diary: reads what was said", () => {
  const { read } = require("../js/health.js"), now = new Date(2026, 11, 27, 15, 0); // a Sunday, 3 PM
  const meds = [{ name: "Keppra" }], get = (t, ...k) => { const o = read(t, now, meds); return k.map((x) => o[x]); };
  assert.deepEqual(get("He had a seizure at 8:30 this morning for two minutes", "kind", "day", "time", "secs"), ["seizure", "2026-12-27", "08:30", 120]);
  assert.deepEqual(get("Seizure yesterday at 9 pm, lasted 1 minute 30 seconds, he was shaking and fell", "day", "time", "secs", "looks"), ["2026-12-26", "21:00", 90, ["jerk", "fall"]]);
  assert.deepEqual(get("episode 20 minutes ago, about 45 seconds, we called 911", "time", "secs", "urgent"), ["14:40", 45, true]);
  assert.deepEqual(get("a seizure at 8, two and a half minutes, did not call 911", "time", "secs", "urgent"), ["", 150, false]);
  assert.deepEqual(get("a seizure 16 hours ago", "day", "time", "secs"), ["2026-12-26", "23:00", 0]);
  assert.deepEqual(get("Gave Keppra at 7 in the evening", "kind", "med", "time", "missed"), ["med", "Keppra", "19:00", false]);
  assert.deepEqual(get("she missed her medicine on Friday", "kind", "day", "missed"), ["med", "2026-12-25", true]);
  assert.deepEqual(get("big meltdown after school", "kind", "mood"), ["mood", "hard"]);
  assert.deepEqual(get("Slept 6 hours, ate well", "kind", "secs"), ["note", 0]);
});
test("health diary: the report adds up, and damaged data can't break it", () => {
  const { clean, report, plain, shift } = require("../js/health.js");
  assert.equal(shift("2028-02-28", 2), "2028-03-01");
  for (const bad of [null, 5, "x", [], { entries: 5, meds: {} }, { entries: [null, { kind: "constructor", day: "2026-01-01", id: "a" }, { kind: "note", day: "2026-02-31", id: "b" }] }]) assert.deepEqual(clean(bad).entries, []);
  const e = (id, kind, day, more) => ({ id, kind, day, time: "", ...more });
  const s = clean({ child: { name: "Sam" }, questions: "Is this normal?", entries: [
    e("0", "note", "2026-11-01", { note: "start" }), e("1", "seizure", "2026-12-10", { secs: 60 }),
    e("2", "seizure", "2026-12-20", { time: "08:00", secs: 120 }), e("3", "seizure", "2026-12-25", { time: "23:30", secs: 360, urgent: true, looks: ["jerk", "nope"] }), e("4", "seizure", "2026-12-26"),
    e("5", "med", "2026-12-26", { med: "Keppra" }), e("6", "med", "2026-12-27", { med: "Keppra", missed: true }), e("7", "mood", "2026-12-27", { mood: "hard" })
  ], meds: [{ id: "m", name: "Keppra", dose: "as on label", start: "2026-12-24", effect: "better" }, { id: "n", name: "Old", start: "2026-12-01", stop: "2026-12-15", effect: "worse" }] });
  const r = report(s, "2026-12-18", "2026-12-27"), z = r.seizures;
  assert.deepEqual([r.days, z.count, z.before, z.longest, z.average, z.long, z.urgent], [10, 3, 1, 360, 240, 1, 1]);
  assert.deepEqual(z.parts.map((p) => p[1]), [1, 1]);
  assert.deepEqual(r.doses, [["Keppra", 1, 1]]);
  assert.deepEqual(r.meds.map((x) => [x.med.name, x.seizures, x.hard, x.now]), [["Keppra", 2, 1, true], ["Old", 1, 0, false]]);
  assert.equal(report(s, "2026-10-01", "2026-12-27").seizures.before, null, "no comparison when the diary didn't cover it");
  const t = plain(s, r);
  for (const w of [/For: Sam/, /SEIZURES: 3 \(1 in the 10 days before\)/, /Longest: 6 minutes/, /Is this normal\?/, /isn't a medical record/]) assert.match(t, w);
});
test("health diary: recordings stay small in the diary, and a copy brings them back", async () => {
  const { clean, report, plain } = require("../js/health.js"), { pack, unpack } = require("../js/clips.js");
  const files = [{ id: "voice12345", kind: "voice", secs: 12.4, blob: "x" }, { id: "photo12345", kind: "photo" }, { id: '"><img src=x>', kind: "photo" }, { id: "nope123456", kind: "constructor" }, null];
  const s = clean({ entries: [{ id: "a", kind: "note", day: "2026-12-27", files }, { id: "b", kind: "note", day: "2026-12-27", files: "bad" }] });
  assert.deepEqual(s.entries.map((e) => e.files), [[{ id: "voice12345", kind: "voice", secs: 12 }, { id: "photo12345", kind: "photo", secs: 0 }], []]);
  assert.match(plain(s, report(s, "2026-12-27", "2026-12-27")), /In the diary: 1 voice note, 1 picture/);
  const copy = pack({ ...s, questions: "¿é✓?" }, [{ id: "voice12345", blob: new Blob([new Uint8Array([1, 10, 255])], { type: "audio/webm" }) }, { id: "page123456", blob: new Blob(["<b>"], { type: "text/html" }) }, { id: "photo12345", blob: new Blob(["pic"], { type: "image/jpeg" }) }]);
  const back = await unpack(copy);
  assert.equal(back.diary.questions, "¿é✓?");
  assert.deepEqual(back.files.map((f) => [f.id, f.blob.type]), [["voice12345", "audio/webm"], ["photo12345", "image/jpeg"]]);
  assert.deepEqual([...new Uint8Array(await back.files[0].blob.arrayBuffer())], [1, 10, 255]);
  assert.equal(await back.files[1].blob.text(), "pic");
  await assert.rejects(unpack(copy.slice(0, copy.size - 1)));
  assert.deepEqual((await unpack(new Blob(['{"entries":[]}']))).diary, { entries: [] }, "older copies still open");
});
test("milestones: newest first, and damaged data can't break them", () => {
  const { clean, plain } = require("../js/achievements.js");
  for (const bad of [null, 5, "x", {}, { items: 5 }, { items: [null, { id: "a", what: " ", day: "2026-01-01" }, { id: "b", what: "x", day: "2026-02-31" }, { id: "<b>", what: "x", day: "2026-02-01" }] }]) assert.deepEqual(clean(bad), []);
  const all = clean({ items: [{ id: "a1", what: "Said mama", day: "2025-05-01", kind: "talk", child: "Sam" }, { id: "b2", what: "Rode a bike", day: "2026-06-01", kind: "constructor", note: "With dad\nin the park" }] });
  assert.deepEqual(all.map((m) => [m.what, m.kind, m.child]), [["Rode a bike", "joy", ""], ["Said mama", "talk", "Sam"]]);
  assert.match(plain(all), /May 1, 2025: Said mama \(Sam\)/);
});
test("daily steps only ever add up", () => {
  const { clean, progress, book, STICKERS, FUN } = require("../js/rewards.js");
  assert.deepEqual(progress(clean(null)), { days: 0, sparks: 0, next: [1, "First day"], last: null });
  const p = progress(clean({ days: { "2026-01-01": ["rest", "rest", "x"], "2026-06-01": ["play", "good"], junk: ["rest"], "2026-06-02": [] } }));
  assert.deepEqual([p.days, p.sparks, p.next[0]], [2, 3, 7]);
  assert.deepEqual(clean({ charts: [{ id: "a", goal: "g", prize: "p", stars: 99 }, {}] }).charts, [{ id: "a", goal: "g", prize: "p", stars: 5, won: 0 }]);
});
test("nearby: closest ZIP codes first, only the right kind of doctor, and nothing when the place isn't real", async () => {
  const { find } = require("./nearby.js");
  const doc = (number, first, zip, desc, extra) => ({ number, enumeration_type: "NPI-1", basic: { first_name: first, last_name: "LEE", credential: "M.D.", status: "A" }, taxonomies: [{ desc }],
    addresses: [{ address_purpose: "MAILING", country_code: "US", postal_code: "787010000" }, { address_purpose: "LOCATION", country_code: "US", address_1: "1 MAIN ST", city: "AUSTIN", state: "TX", postal_code: zip, telephone_number: "512-555-0100" }], ...extra });
  const kid = "Psychiatry & Neurology, Neurology with Special Qualifications in Child Neurology", sent = [];
  const ask = async (query) => {
    const q = new URLSearchParams(query); sent.push(query);
    if (q.get("city")) return { results: q.get("city") === "Austin" ? [doc("1000000009", "ANY", "787010000", "Dentist")] : [] };
    return { results: [doc("1000000001", "FAR", "787990000", kid), doc("1000000002", "NEAR", "787010000", kid), doc("1000000002", "NEAR", "787010000", kid), doc("1000000003", "ADULT", "787010000", "Psychiatry & Neurology, Neurology"),
      doc("1000000004", "MOVED", "100010000", kid), doc("1000000005", "GONE", "787010000", kid, { basic: { first_name: "GONE", status: "D" } }), { number: "1" }, ...["A", "B", "C"].map((n, i) => doc("100000001" + i, n, "78750", kid))] };
  };
  const r = await find({ place: "Austin", state: "TX", need: "neuro" }, ask);
  assert.deepEqual(r.found.map((p) => p.name), ["Near Lee, MD", "A Lee, MD", "B Lee, MD", "C Lee, MD", "Far Lee, MD"]);
  assert.deepEqual([r.found[0].phone, r.found[0].kind, r.wide], ["512-555-0100", "Pediatric neurologist", false]);
  assert.equal((await find({ place: "Nowhere", state: "TX", need: "neuro" }, ask)).unknown, true);
  assert.equal((await find({ place: "00000", need: "neuro" }, ask)).unknown, true);
  const calls = sent.length, beds = await find({ place: "78701", need: "" }, ask);
  assert.equal(beds.found[0].kind, "Children's hospital");
  assert(beds.found.length > 5 && sent.length === calls, "hospitals come from our own list");
  assert.equal((await find({ place: "78701", need: "hospital", adult: true }, ask)).found[0].zip.slice(0, 4), "7870");
  const near = (b) => fetch(BASE + "/api/nearby", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
  assert.equal((await near({ place: "78701", need: "hospital" })).status, 200);
  for (const b of [{}, { place: "<b>", state: "TX" }, { place: "Austin" }, { place: "123", state: "TX" }, { place: "78701", need: "constructor" }]) assert.equal((await near(b)).status, 400, JSON.stringify(b));
});
test("sticker book: sparks add up, stickers are chosen and never taken back", () => {
  const { clean, book, STICKERS } = require("../js/rewards.js"), at = (s, m) => book(clean(s), m || 0);
  assert.deepEqual(at(null), { sparks: 0, ready: 0, more: 5, full: false });
  assert.deepEqual(at({ days: { "2026-01-01": ["fun", "play", "junk"] } }, 1), { sparks: 5, ready: 1, more: 5, full: false });
  assert.equal(at({ prizes: 1, charts: [{ id: "a", goal: "g", prize: "p", stars: 5, won: 1 }] }).sparks, 15);
  assert.equal(at({ picked: ["kitty", "kitty"] }).more, 15);
  assert.equal(at({ picked: ["kitty", "kitty"] }).ready, 0, "deleting a milestone later never takes a sticker back");
  assert.deepEqual(clean({ picked: ["kitty", "kitty", "kitty", "constructor", 5], prizes: "x" }).picked, ["kitty", "kitty"]);
  const all = STICKERS.flatMap((x) => [x[0], x[0]]);
  assert.deepEqual(at({ picked: all }, 1000), { sparks: 3000, ready: 0, more: 5, full: true });
});
test("the motivation chat gives words for a child, and never cheers at danger", async () => {
  const { answer } = require("./assistant.js");
  const tell = async (q) => { const parts = []; await answer(question(q).messages, (o) => parts.push(o), new AbortController().signal, "child"); return parts; };
  for (const [q, words] of [["Something new is scary", /be with you/], ["They finished something hard", /You did it/], ["Kind words before school", /right today/], ["They lost a game", /Losing feels bad/], ["They don't want to start", /first bit together/], ["kids at school bully him", /wasn't your fault/], ["zzz", /on your side/]]) assert.match((await tell(q)).at(-1).text, words, q);
  for (const q of ["he says he wants to die", "she wants to hurt herself"]) assert.match((await tell(q)).at(-1).text, /988/, q);
  assert.equal((await tell("how much melatonin can I give him"))[0].source, "limit");
});
test("every page the site links to exists", async () => {
  const root = path.join(__dirname, "..");
  for (const f of fs.readdirSync(root).filter((x) => x.endsWith(".html"))) {
    const page = fs.readFileSync(path.join(root, f), "utf8");
    assert.doesNotMatch(page, /<script>|<style|\son[a-z]+="/, f);
    for (const [, to, part] of page.matchAll(/href="([a-z-]+\.html)?(?:#([a-zA-Z-]+))?"/g)) {
      const file = path.join(root, to || f);
      assert(fs.existsSync(file), `${f} links to ${to}`);
      if (part && !["ages.html"].includes(to) && !/=/.test(part)) assert(fs.readFileSync(file, "utf8").includes(`id="${part}"`), `${f} links to ${to || ""}#${part}`);
    }
  }
});
