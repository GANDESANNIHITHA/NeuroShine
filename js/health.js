// Health diary: seizures, medicines, behavior and daily notes, with a report for the doctor.
// Everything stays in this browser (localStorage, and js/clips.js for recordings) and is never sent to the site. Keep it that way: see README.md.
(function () {
  "use strict";
  var KINDS = { seizure: "Seizure", med: "Medicine", mood: "Behavior", note: "Sleep, food or other" };
  var LOOKS = { jerk: "Stiff or jerking", stare: "Staring", fall: "Fell down", aware: "Didn't respond", other: "Something else" };
  var MOODS = { calm: "Mostly calm", mixed: "Up and down", hard: "A hard day" };
  var EFFECTS = { unsure: "Too early to tell", better: "Things got better", same: "No change", worse: "Things got worse" };
  var PARTS = [["Night (12 to 6 AM)", 0, 360], ["Morning (6 AM to 12 PM)", 360, 720], ["Afternoon (12 to 6 PM)", 720, 1080], ["Evening (6 PM to 12 AM)", 1080, 1440]];

  var CLIP = { voice: "voice note", photo: "picture", video: "video" };

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dayKey(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function hhmm(d) { return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function mins(t) { return +t.slice(0, 2) * 60 + +t.slice(3); }
  function shift(key, days) { var p = key.split("-"); return dayKey(new Date(+p[0], p[1] - 1, +p[2] + days, 12)); }
  function niceTime(t) { var h = +t.slice(0, 2); return (h % 12 || 12) + t.slice(2) + (h < 12 ? " AM" : " PM"); }
  function niceDay(key) { var p = key.split("-"); return new Date(+p[0], p[1] - 1, +p[2], 12).toLocaleDateString("en-US", { weekday: "short", year: "numeric", month: "short", day: "numeric" }); }
  function lasted(s) { var m = Math.floor(s / 60), r = s % 60; return (m ? m + (m === 1 ? " minute" : " minutes") : "") + (m && r ? " " : "") + (r || !m ? r + (r === 1 ? " second" : " seconds") : ""); }
  function isDay(v) { if (typeof v !== "string" || !/^\d{4}-\d\d-\d\d$/.test(v)) return false; return shift(v, 0) === v; }
  function isTime(v) { return typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v); }
  function text(v, max) { return typeof v === "string" ? v.slice(0, max) : ""; }
  function pick(v, from) { return Object.prototype.hasOwnProperty.call(from, v) ? v : ""; }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  // Voice notes, pictures and videos: only their id, kind and length are in the diary. js/clips.js keeps the files.
  function files(v) {
    return (Array.isArray(v) ? v : []).filter(function (x) { return x && typeof x.id === "string" && /^[a-z0-9]{6,40}$/.test(x.id) && pick(x.kind, CLIP); }).slice(0, 10).map(function (x) { return { id: x.id, kind: x.kind, secs: x.secs > 0 && x.secs <= 86400 ? Math.round(x.secs) : 0 }; });
  }
  function attached(e) {
    var L = Object.keys(CLIP).map(function (k) { var n = e.files.filter(function (x) { return x.kind === k; }).length; return n ? n + " " + CLIP[k] + (n === 1 ? "" : "s") : ""; }).filter(Boolean);
    return L.length ? "In the diary: " + L.join(", ") : "";
  }
  function when(e) { return e.day + " " + (e.time || "99"); }

  // Keeps only well-formed entries, so a damaged or edited copy can't break the page.
  function clean(s) {
    s = s && typeof s === "object" ? s : {};
    var c = s.child && typeof s.child === "object" ? s.child : {};
    return {
      v: 1,
      child: { name: text(c.name, 60), about: text(c.about, 300), allergies: text(c.allergies, 300), doctor: text(c.doctor, 120) },
      questions: text(s.questions, 1000),
      entries: (Array.isArray(s.entries) ? s.entries : []).filter(function (e) { return e && pick(e.kind, KINDS) && isDay(e.day) && typeof e.id === "string"; }).map(function (e) {
        return {
          id: e.id.slice(0, 40), kind: e.kind, day: e.day, time: isTime(e.time) ? e.time : "", note: text(e.note, 1000), added: isDay(e.added) ? e.added : e.day,
          secs: e.secs > 0 && e.secs <= 86400 ? Math.round(e.secs) : 0, looks: (Array.isArray(e.looks) ? e.looks : []).filter(function (l) { return pick(l, LOOKS); }), urgent: !!e.urgent,
          med: text(e.med, 80), dose: text(e.dose, 80), missed: !!e.missed, mood: pick(e.mood, MOODS), files: files(e.files)
        };
      }).sort(function (a, b) { return when(a) < when(b) ? 1 : when(a) > when(b) ? -1 : 0; }),
      meds: (Array.isArray(s.meds) ? s.meds : []).filter(function (m) { return m && typeof m.id === "string" && typeof m.name === "string" && m.name.trim() && isDay(m.start); }).map(function (m) {
        return { id: m.id.slice(0, 40), name: text(m.name, 80), dose: text(m.dose, 80), start: m.start, stop: isDay(m.stop) && m.stop >= m.start ? m.stop : "", effect: pick(m.effect, EFFECTS) || "unsure", note: text(m.note, 500) };
      }).sort(function (a, b) { return a.start < b.start ? 1 : a.start > b.start ? -1 : 0; })
    };
  }

  // Reads plain words, such as "He had a seizure at 8:30 this morning for two minutes". Finds what it can and leaves the rest empty.
  var NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, "forty-five": 45 };
  var N = "(\\d+|" + Object.keys(NUM).reverse().join("|") + ")", WEEK = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  function num(w) { return NUM[w] || +w || 0; }
  function read(said, now, meds) {
    var t = " " + said.toLowerCase().replace(/([ap])\.\s?m\b\.?/g, "$1m").replace(/\s+/g, " ") + " ", o = { kind: "note", day: dayKey(now), time: "", secs: 0, looks: [], mood: "", med: "", missed: false, urgent: false }, m;
    var known = (meds || []).filter(function (x) { return x.name && t.indexOf(x.name.toLowerCase()) > -1; })[0];
    if (/\b(seizures?|epileptic|episodes?|convulsions?|fits)\b|\b(a|another|had) fit\b/.test(t)) o.kind = "seizure";
    else if (known || /\b(medicines?|medications?|meds|tablets?|pills?|syrup|dose|doses|capsules?|inhaler)\b/.test(t)) o.kind = "med";
    else if (/\b(meltdowns?|shutdown|calm|angry|upset|hitting|biting|screaming|crying|behaviou?r|aggressive|happy|hard day|good day|bad day|anxious|restless)\b/.test(t)) o.kind = "mood";

    // The day
    if (/\bday before yesterday\b/.test(t)) o.day = shift(o.day, -2);
    else if (/\b(yesterday|last night)\b/.test(t)) o.day = shift(o.day, -1);
    else if ((m = /\b(?:on|last) (sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/.exec(t))) o.day = shift(o.day, -((now.getDay() - WEEK.indexOf(m[1]) + 7) % 7 || 7));

    // The time
    if ((m = new RegExp("\\b(?:(half) an hour|" + N + " (minutes?|mins?|hours?)) ago\\b").exec(t))) {
      var ago = new Date(now.getTime() - (m[1] ? 30 : num(m[2]) * (m[3].charAt(0) === "h" ? 60 : 1)) * 60000);
      o.day = dayKey(ago); o.time = hhmm(ago);
    } else if (/\b(just now|right now)\b/.test(t)) o.time = hhmm(now);
    else if ((m = /\b(1[0-2]|0?[1-9])(?:[:. ]([0-5]\d))? ?([ap]m)\b/.exec(t))) o.time = pad(m[1] % 12 + (m[3] === "pm" ? 12 : 0)) + ":" + (m[2] || "00");
    else if ((m = /\bat ([01]?\d|2[0-3])(?:[:.]([0-5]\d))?(?! ?(?:minutes?|mins?|seconds?|%|times))\b/.exec(t))) {
      var h = +m[1], eve = /\b(afternoon|evening|night|tonight)\b/.test(t), morn = /\bmorning\b/.test(t);
      // "at 8" could be morning or evening. Only fill it in when the words say which.
      if (h > 12 || h === 0 || eve || morn) o.time = pad(h < 12 && eve && !(h < 5 && /night/.test(t)) ? h + 12 : h === 12 && morn ? 0 : h) + ":" + (m[2] || "00");
    } else if (/\b(noon|midday)\b/.test(t)) o.time = "12:00";

    // How long it lasted
    if (o.kind === "seizure") {
      var d = t.replace(new RegExp(N + " (minutes?|mins?|hours?) ago", "g"), " ");
      if (/\bhalf a minute\b/.test(d)) o.secs = 30;
      else {
        var mm = new RegExp("\\b" + N + "(?: and a (half))?[ -](?:minutes?|mins?)\\b( and a half)?").exec(d), ss = new RegExp("\\b" + N + "[ -](?:seconds?|secs?)\\b").exec(d);
        o.secs = (mm ? num(mm[1]) * 60 + (mm[2] || mm[3] ? 30 : 0) : 0) + (ss ? num(ss[1]) : 0);
      }
      if (/\b(jerk\w*|shak\w*|stiff\w*|twitch\w*)\b/.test(t)) o.looks.push("jerk");
      if (/\b(star(ed|ing)|blank)\b/.test(t)) o.looks.push("stare");
      if (/\b(fell|collapsed|dropped)\b/.test(t)) o.looks.push("fall");
      if (/\b(didn('|’)?t|not|wasn('|’)?t|no) (respond\w*|answer\w*|response|aware)\b|\bunconscious\b|\bpassed out\b/.test(t)) o.looks.push("aware");
      o.urgent = /\b(911|ambulance|hospital|emergency)\b/.test(t) && !/\b(no|not|didn('|’)?t) (\w+ ){0,3}(911|ambulance|hospital|emergency)\b/.test(t);
    }
    if (o.kind === "med") {
      if (known) o.med = known.name;
      o.missed = /\b(missed|forgot\w*|skipped|refused|didn('|’)?t (take|give|have)|threw up|vomited)\b/.test(t);
    }
    if (o.kind === "mood") o.mood = /\b(meltdowns?|shutdown|angry|upset|hitting|biting|screaming|hard day|bad day|aggressive)\b/.test(t) ? "hard" : /\b(not|wasn('|’)?t) (calm|happy)\b/.test(t) ? "" : /\b(calm|happy|good day)\b/.test(t) ? "calm" : "";
    return o;
  }

  // Everything the report needs, for the days from..to (both included).
  function report(s, from, to) {
    var inside = function (a, b) { return function (e) { return e.day >= a && e.day <= b; }; };
    var rows = s.entries.filter(inside(from, to)), fits = rows.filter(function (e) { return e.kind === "seizure"; }), timed = fits.filter(function (e) { return e.secs; });
    var days = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;
    var before = s.entries.length && s.entries[s.entries.length - 1].day < from ? s.entries.filter(inside(shift(from, -days), shift(from, -1))).filter(function (e) { return e.kind === "seizure"; }).length : null;
    var doses = {};
    rows.forEach(function (e) { if (e.kind === "med") { var k = e.med || "Not named"; doses[k] = doses[k] || { given: 0, missed: 0 }; doses[k][e.missed ? "missed" : "given"]++; } });
    return {
      from: from, to: to, days: days, rows: rows,
      seizures: { count: fits.length, before: before, longest: timed.reduce(function (n, e) { return Math.max(n, e.secs); }, 0), average: timed.length ? Math.round(timed.reduce(function (n, e) { return n + e.secs; }, 0) / timed.length) : 0,
        long: fits.filter(function (e) { return e.secs >= 300; }).length, urgent: fits.filter(function (e) { return e.urgent; }).length,
        parts: PARTS.map(function (p) { return [p[0], fits.filter(function (e) { return e.time && mins(e.time) >= p[1] && mins(e.time) < p[2]; }).length]; }).filter(function (p) { return p[1]; }) },
      moods: Object.keys(MOODS).map(function (k) { return [MOODS[k], rows.filter(function (e) { return e.kind === "mood" && e.mood === k; }).length]; }).filter(function (p) { return p[1]; }),
      doses: Object.keys(doses).map(function (k) { return [k, doses[k].given, doses[k].missed]; }),
      // For every medicine ever listed: what the diary holds for the time it was taken.
      meds: s.meds.map(function (m) {
        var then = s.entries.filter(inside(m.start, m.stop || "9999-12-31")), mood = function (k) { return then.filter(function (e) { return e.kind === "mood" && e.mood === k; }).length; };
        return { med: m, now: !m.stop || m.stop >= to, seizures: then.filter(function (e) { return e.kind === "seizure"; }).length, calm: mood("calm"), hard: mood("hard") };
      })
    };
  }

  function detail(e) {
    var p = [];
    if (e.kind === "seizure") {
      if (e.secs) p.push("lasted " + lasted(e.secs));
      e.looks.forEach(function (l) { p.push(LOOKS[l].toLowerCase()); });
      if (e.urgent) p.push("called 911 or went to the hospital");
    }
    if (e.kind === "med") p.push((e.med || "medicine") + (e.dose ? ", " + e.dose : "") + (e.missed ? ": missed or not kept down" : ": given"));
    if (e.kind === "mood" && e.mood) p.push(MOODS[e.mood].toLowerCase());
    return p.join(", ");
  }
  // The same report as plain words, to paste into a message or a patient portal.
  function plain(s, r) {
    var L = ["HEALTH DIARY REPORT", (s.child.name ? "For: " + s.child.name + "\n" : "") + "Dates: " + niceDay(r.from) + " to " + niceDay(r.to)], z = r.seizures;
    if (s.child.about) L.push("Conditions: " + s.child.about);
    if (s.child.allergies) L.push("Allergies: " + s.child.allergies);
    if (s.child.doctor) L.push("Doctor: " + s.child.doctor);
    L.push("", "SEIZURES: " + z.count + (z.before === null ? "" : " (" + z.before + " in the " + r.days + " days before)"));
    if (z.longest) L.push("Longest: " + lasted(z.longest) + ". Average: " + lasted(z.average) + ".");
    if (z.long) L.push("5 minutes or longer: " + z.long);
    if (z.urgent) L.push("Called 911 or went to the hospital: " + z.urgent);
    z.parts.forEach(function (p) { L.push("- " + p[0] + ": " + p[1]); });
    if (r.moods.length) { L.push("", "BEHAVIOR NOTES"); r.moods.forEach(function (p) { L.push("- " + p[0] + ": " + p[1]); }); }
    if (r.doses.length) { L.push("", "MEDICINES GIVEN"); r.doses.forEach(function (d) { L.push("- " + d[0] + ": given " + d[1] + ", missed " + d[2]); }); }
    if (r.meds.length) {
      L.push("", "MEDICINE HISTORY");
      r.meds.forEach(function (x) { L.push("- " + x.med.name + (x.med.dose ? ", " + x.med.dose : "") + ": " + niceDay(x.med.start) + " to " + (x.med.stop ? niceDay(x.med.stop) : "now") + ". " + EFFECTS[x.med.effect] + ". Seizures in the diary then: " + x.seizures + "." + (x.med.note ? " " + x.med.note : "")); });
    }
    if (r.rows.length) { L.push("", "DAY BY DAY"); r.rows.forEach(function (e) { var d = detail(e); L.push("- " + niceDay(e.day) + (e.time ? ", " + niceTime(e.time) : "") + ": " + KINDS[e.kind] + (d ? ", " + d : "") + (e.note ? ". " + e.note : "") + (attached(e) ? ". " + attached(e) : "")); }); }
    if (s.questions) L.push("", "QUESTIONS FOR THE DOCTOR", s.questions);
    return L.join("\n") + "\n\nWritten by a parent or carer. It isn't a medical record.\n";
  }
  if (typeof module !== "undefined") { module.exports = { clean: clean, read: read, report: report, plain: plain, lasted: lasted, shift: shift }; return; }

  // ---------- The page ----------
  var KEY = "ss-health", BIN = "ss-health-bin", $ = function (id) { return document.getElementById(id); }, esc = SS.esc, memory = null, blocked = false, gone = null, showAll = false;
  function load() {
    var s = memory;
    try { s = JSON.parse(localStorage.getItem(KEY)) || memory; } catch (e) { /* blocked or damaged: use this page's copy */ }
    return clean(s);
  }
  function save(s) {
    memory = s = clean(s);
    try { localStorage.setItem(KEY, JSON.stringify(s)); blocked = false; } catch (e) { blocked = true; }
    $("blocked").hidden = !blocked;
    draw();
  }
  function para(t) { return esc(t).replace(/\n/g, "<br>"); }
  function choices(box, name, from, type) {
    $(box).innerHTML = Object.keys(from).map(function (k) { return '<label><input type="' + type + '" name="' + name + '" value="' + k + '"><span>' + from[k] + "</span></label>"; }).join("");
  }
  choices("kinds", "kind", KINDS, "radio");
  choices("looks", "looks", LOOKS, "checkbox");
  choices("moods", "mood", MOODS, "radio");
  $("medEffect").innerHTML = Object.keys(EFFECTS).map(function (k) { return '<option value="' + k + '">' + EFFECTS[k] + "</option>"; }).join("");

  // Diary form
  var form = $("entry"), f = form.elements;
  function kind() { return (form.querySelector("[name=kind]:checked") || {}).value; }
  function show() { form.querySelectorAll("[data-for]").forEach(function (x) { x.hidden = x.getAttribute("data-for") !== kind(); }); }
  function fill(o) {
    form.reset();
    form.querySelectorAll("[name=kind],[name=mood],[name=looks]").forEach(function (i) { i.checked = i.value === o.kind || i.value === o.mood || o.looks.indexOf(i.value) > -1; });
    f.day.value = o.day; f.day.max = dayKey(new Date()); f.time.value = o.time;
    f.mins.value = o.secs ? Math.floor(o.secs / 60) : ""; f.secs.value = o.secs ? o.secs % 60 : "";
    f.urgent.checked = o.urgent; f.med.value = o.med; f.missed.checked = o.missed; f.note.value = o.note || "";
    if (o.med) dose();
    $("saved").textContent = "";
    show();
  }
  function blank(k) { var d = new Date(); fill({ kind: k || "seizure", day: dayKey(d), time: hhmm(d), secs: 0, looks: [], mood: "", med: "", missed: false, urgent: false }); }
  function current(s) { var t = dayKey(new Date()); return s.meds.filter(function (m) { return !m.stop || m.stop >= t; }); }
  // Copies the dose the person wrote in their own list. The page never suggests one.
  function dose() { var m = current(load()).filter(function (x) { return x.name.toLowerCase() === f.med.value.trim().toLowerCase(); })[0]; if (m && !f.dose.value) f.dose.value = m.dose; }
  $("kinds").onchange = show;
  f.med.onchange = dose;
  function bad(field, message) { $("entryError").textContent = message; if (field) { field.setAttribute("aria-invalid", "true"); field.focus(); } }
  form.onsubmit = function (e) {
    e.preventDefault();
    $("entryError").textContent = "";
    form.querySelectorAll("[aria-invalid]").forEach(function (i) { i.removeAttribute("aria-invalid"); });
    var k = kind(), today = dayKey(new Date()), m = +f.mins.value || 0, s = +f.secs.value || 0;
    if (!isDay(f.day.value) || f.day.value > today) return bad(f.day, "Choose today or an earlier date.");
    if (k === "seizure" && (m < 0 || s < 0 || s > 59 || m > 600)) return bad(s < 0 || s > 59 ? f.secs : f.mins, "Check how long it lasted. Seconds go from 0 to 59.");
    if (k === "med" && !f.med.value.trim()) return bad(f.med, "Write the medicine's name.");
    if (CLIPS.busy()) return bad($("recGo"), "Stop the recording first.");
    if (CLIPS.adding()) return bad(null, "Your files are still being added. Choose Save again in a moment.");
    var clips = CLIPS.drafts();
    if (k === "note" && !f.note.value.trim() && !clips.length) return bad(f.note, "Write what you noticed, or add a recording or a picture.");
    var mood = form.querySelector("[name=mood]:checked");
    if (k === "mood" && !mood && !f.note.value.trim() && !clips.length) return bad(null, "Choose how it went, write a note, or add a recording.");
    var entry = { id: newId(), kind: k, day: f.day.value, time: f.time.value.slice(0, 5), note: f.note.value.trim(), added: today, files: clips };
    if (k === "seizure") { entry.secs = m * 60 + s; entry.looks = Array.from(form.querySelectorAll("[name=looks]:checked")).map(function (i) { return i.value; }); entry.urgent = f.urgent.checked; }
    if (k === "med") { entry.med = f.med.value.trim(); entry.dose = f.dose.value.trim(); entry.missed = f.missed.checked; }
    if (k === "mood") entry.mood = mood ? mood.value : "";
    if (!clips.length) return finish(entry);
    var button = form.querySelector("[type=submit]");
    button.disabled = true;
    CLIPS.keep(clips).then(function () {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () { /* the browser decides */ });
      finish(entry);
    }, function (err) {
      bad(null, err && err.name === "QuotaExceededError" ? "There isn't enough space on this device for these files, so nothing was saved yet. Remove the longest video, then save again." : "This browser can't keep recordings, so nothing was saved yet. Leave private browsing, or remove the files and save the words.");
    }).then(function () { button.disabled = false; });
  };
  function finish(entry) {
    var k = entry.kind, st = load();
    st.entries.push(entry);
    save(st);
    CLIPS.done();
    if (ear) ear.stop();
    blank(k);
    $("said").value = "";
    $("saidMsg").textContent = "";
    $("saved").innerHTML = (blocked ? "Added for now." : "Saved.") + (k === "seizure" && entry.secs >= 300 ? " <strong>A seizure of 5 minutes or longer needs a doctor's attention.</strong> If your child hasn't been seen, call the doctor now, or 911 if they aren't fully awake." : k === "seizure" ? " Was it a first seizure? Then get medical care today." : "");
    $("saved").focus();
  }

  // Say or type what happened
  $("useSaid").onclick = function () {
    var t = $("said").value.trim();
    if (!t) { $("saidMsg").textContent = "Say or type something first."; $("said").focus(); return; }
    var o = read(t, new Date(), load().meds);
    o.note = t;
    fill(o);
    $("saidMsg").textContent = "The form is filled in with what we understood. Check it, then choose Save." + (o.time ? "" : " Add the time if you know it.");
    f.day.focus({ preventScroll: true });
    form.scrollIntoView({ block: "start" });
  };
  var Speech = window.SpeechRecognition || window.webkitSpeechRecognition, ear = null, speak = $("speak");
  if (!Speech) { speak.hidden = $("noteSpeak").hidden = true; $("speakNote").textContent = "This browser can't turn speech into text. Use the microphone key on your phone's keyboard, or type."; }
  // Turns speech into words in a box. One microphone, so only one box listens at a time.
  function listen(button, box, msg, then) {
    button.onclick = function () {
      if (ear) { ear.stop(); return; }
      if (CLIPS.busy()) { msg.textContent = "Stop the recording first."; return; }
      var was = box.value.trim(), mine = ear = new Speech();
      ear.lang = /^en/i.test(navigator.language) ? navigator.language : "en-US";
      ear.interimResults = true;
      ear.continuous = true;
      ear.onresult = function (e) { if (ear === mine) box.value = ((was ? was + " " : "") + Array.from(e.results).map(function (r) { return r[0].transcript.trim(); }).join(" ")).slice(0, 1000); };
      ear.onerror = function (e) { msg.textContent = e.error === "not-allowed" || e.error === "service-not-allowed" ? "The microphone is blocked. Allow it in your browser's settings, or type instead." : e.error === "no-speech" ? "We didn't hear anything. Try again, or type." : e.error === "aborted" ? "" : "Speech isn't working right now. Please type instead."; };
      ear.onend = function () { ear = null; button.textContent = "Speak"; button.setAttribute("aria-pressed", "false"); if (then && box.value.trim() && !msg.textContent) then(); };
      try { ear.start(); } catch (e) { ear = null; msg.textContent = "Speech isn't working right now. Please type instead."; return; }
      msg.textContent = "";
      button.textContent = "Stop";
      button.setAttribute("aria-pressed", "true");
    };
  }
  listen(speak, $("said"), $("saidMsg"), function () { $("useSaid").focus(); });
  listen($("noteSpeak"), f.note, $("noteMsg"));
  CLIPS.before(function () { if (ear) ear.stop(); });

  // Seizure timer. Uses the clock, so it stays right if the screen sleeps.
  var start = 0, ticking = null, warned = false;
  function clock() {
    var s = Math.floor((Date.now() - start) / 1000);
    $("timer").textContent = Math.floor(s / 60) + ":" + pad(s % 60);
    if (s >= 300 && !warned) { warned = true; $("call").hidden = false; $("timerSay").textContent = "Five minutes. Call 911 now."; }
  }
  $("timerStart").onclick = function () {
    start = Date.now(); warned = false;
    $("call").hidden = true; $("timing").hidden = false; $("timerStart").hidden = true; $("timerSay").textContent = "Timer started.";
    clock(); ticking = setInterval(clock, 500);
    $("timerStop").focus();
  };
  function endTimer() { clearInterval(ticking); $("timing").hidden = true; $("timerStart").hidden = false; $("timerSay").textContent = ""; }
  $("timerCancel").onclick = function () { endTimer(); $("timerStart").focus(); };
  $("timerStop").onclick = function () {
    var s = Math.max(1, Math.round((Date.now() - start) / 1000)), d = new Date(start);
    endTimer();
    fill({ kind: "seizure", day: dayKey(d), time: hhmm(d), secs: s, looks: [], mood: "", med: "", missed: false, urgent: false });
    $("saidMsg").textContent = "It lasted " + lasted(s) + ". Stay with your child until they're fully awake. You can finish and save this later.";
    form.scrollIntoView({ block: "start" });
    f.note.focus({ preventScroll: true });
  };

  // Medicine history
  var mf = $("medForm");
  mf.onsubmit = function (e) {
    e.preventDefault();
    var m = mf.elements, err = $("medError"), fail = function (i, t) { err.textContent = t; i.setAttribute("aria-invalid", "true"); i.focus(); };
    err.textContent = "";
    mf.querySelectorAll("[aria-invalid]").forEach(function (i) { i.removeAttribute("aria-invalid"); });
    if (!m.name.value.trim()) return fail(m.name, "Write the medicine's name.");
    if (!isDay(m.start.value)) return fail(m.start, "Choose the date it started. A rough date is fine.");
    if (m.stop.value && (!isDay(m.stop.value) || m.stop.value < m.start.value)) return fail(m.stop, "The stop date can't be before the start date.");
    var s = load(), id = m.id.value;
    s.meds = s.meds.filter(function (x) { return x.id !== id; }).concat({ id: id || newId(), name: m.name.value.trim(), dose: m.dose.value.trim(), start: m.start.value, stop: m.stop.value, effect: m.effect.value, note: m.note.value.trim() });
    save(s);
    closeMed();
    $("medMsg").textContent = "Saved.";
    $("medAdd").focus();
  };
  function closeMed() { mf.reset(); mf.elements.id.value = ""; mf.hidden = true; $("medAdd").hidden = false; $("medError").textContent = ""; }
  function openMed(x) {
    var m = mf.elements;
    mf.reset();
    m.id.value = x ? x.id : "";
    if (x) { m.name.value = x.name; m.dose.value = x.dose; m.start.value = x.start; m.stop.value = x.stop; m.effect.value = x.effect; m.note.value = x.note; }
    mf.hidden = false; $("medAdd").hidden = true; $("medMsg").textContent = "";
    m.name.focus();
  }
  $("medAdd").onclick = function () { openMed(null); };
  $("medCancel").onclick = function () { closeMed(); $("medAdd").focus(); };
  $("medList").onclick = function (e) {
    var edit = e.target.closest("[data-edit]"), del = e.target.closest("[data-delmed]"), s = load();
    if (edit) openMed(s.meds.filter(function (x) { return x.id === edit.getAttribute("data-edit"); })[0]);
    if (del) remove("meds", del.getAttribute("data-delmed"), "medMsg");
  };

  // Delete, with undo. The files of a deleted entry are erased once it can't be undone any more.
  function used(s) { return [].concat.apply([], s.entries.map(function (e) { return e.files.map(function (x) { return x.id; }); })); }
  function bury() {
    if (gone && gone.list === "entries") {
      var left = used(load()), ids = used({ entries: gone.items }).filter(function (id) { return left.indexOf(id) < 0; });
      // A closing page may not get to finish, so the next visit has the list too.
      if (ids.length) { try { localStorage.setItem(BIN, JSON.stringify(ids)); } catch (e) { /* blocked */ } }
      CLIPS.drop(ids);
    }
    gone = null;
    $("diaryMsg").textContent = $("medMsg").textContent = "";
  }
  addEventListener("pagehide", bury);
  function removeClip(entry, id) {
    var s = load();
    bury();
    gone = { list: "entries", items: s.entries.filter(function (x) { return x.id === entry; }) };
    s.entries = s.entries.map(function (x) { return x.id === entry ? Object.assign({}, x, { files: x.files.filter(function (y) { return y.id !== id; }) }) : x; });
    save(s);
    undoable("diaryMsg");
  }
  function undoable(where) {
    $(where).innerHTML = 'Deleted. <button type="button" class="linkbtn" data-undo>Undo</button>';
    $(where).querySelector("button").focus();
  }
  function remove(list, id, where) {
    var s = load();
    bury();
    gone = { list: list, items: s[list].filter(function (x) { return x.id === id; }) };
    s[list] = s[list].filter(function (x) { return x.id !== id; });
    save(s);
    undoable(where);
  }
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-undo]") || !gone) return;
    var s = load();
    var back = gone.items.map(function (x) { return x.id; });
    s[gone.list] = s[gone.list].filter(function (x) { return back.indexOf(x.id) < 0; }).concat(gone.items);
    gone = null;
    $("diaryMsg").textContent = $("medMsg").textContent = "";
    save(s);
  });
  $("diary").onclick = function (e) { var c = e.target.closest("[data-delclip]"); if (c) return removeClip(c.getAttribute("data-of"), c.getAttribute("data-delclip")); var b = e.target.closest("[data-del]"); if (b) remove("entries", b.getAttribute("data-del"), "diaryMsg"); };
  $("more-entries").onclick = function () { showAll = true; draw(); };

  // Child's details and questions, saved as they're typed
  ["name", "about", "allergies", "doctor"].forEach(function (k) { $("child-" + k).onchange = function () { var s = load(); s.child[k] = this.value.trim(); save(s); }; });
  $("questions").onchange = function () { var s = load(); s.questions = this.value.trim(); save(s); };

  // Report
  function range() {
    var today = dayKey(new Date()), p = $("period").value;
    if (p !== "own") return [shift(today, 1 - p), today];
    var a = $("from").value, b = $("to").value;
    return isDay(a) && isDay(b) && a <= b ? [a, b] : null;
  }
  function drawReport(s) {
    var span = range(), box = $("report");
    $("own").hidden = $("period").value !== "own";
    $("printIt").disabled = $("copyIt").disabled = !span;
    if (!span) { box.innerHTML = "<p>Choose a first and last date.</p>"; return; }
    var r = report(s, span[0], span[1]), z = r.seizures, row = function (k, v) { return "<div><dt>" + k + "</dt><dd>" + v + "</dd></div>"; }, c = s.child;
    var pairs = function (a) { return "<ul>" + a.map(function (p) { return "<li>" + esc(p[0]) + ": " + p[1] + "</li>"; }).join("") + "</ul>"; };
    box.innerHTML = "<h3>Health report" + (c.name ? " for " + esc(c.name) : "") + "</h3><p>" + niceDay(r.from) + (r.from === r.to ? "" : " to " + niceDay(r.to)) + "</p>" +
      (c.about || c.allergies || c.doctor ? "<dl>" + (c.about ? row("Conditions", para(c.about)) : "") + (c.allergies ? row("Allergies", para(c.allergies)) : "") + (c.doctor ? row("Doctor", esc(c.doctor)) : "") + "</dl>" : "") +
      "<h4>Seizures: " + z.count + "</h4>" + (z.before === null ? "" : "<p>In the " + (r.days === 1 ? "day" : r.days + " days") + " before that: " + z.before + ".</p>") +
      (z.count ? "<ul>" + (z.longest ? "<li>Longest: " + lasted(z.longest) + ". Average: " + lasted(z.average) + ".</li>" : "") + (z.long ? "<li>5 minutes or longer: " + z.long + "</li>" : "") + (z.urgent ? "<li>Called 911 or went to the hospital: " + z.urgent + "</li>" : "") + "</ul>" + (z.parts.length ? "<p>When they happened:</p>" + pairs(z.parts) : "") : "") +
      (r.moods.length ? "<h4>Behavior notes</h4>" + pairs(r.moods) : "") +
      (r.doses.length ? "<h4>Medicines given</h4><ul>" + r.doses.map(function (d) { return "<li>" + esc(d[0]) + ": given " + d[1] + ", missed " + d[2] + "</li>"; }).join("") + "</ul>" : "") +
      (r.meds.length ? '<h4>Medicine history</h4><div class="scroll"><table><thead><tr><th scope="col">Medicine and dose</th><th scope="col">When</th><th scope="col">What you noticed</th><th scope="col">In the diary then</th></tr></thead><tbody>' + r.meds.map(function (x) {
        return '<tr><th scope="row">' + esc(x.med.name) + (x.med.dose ? "<br>" + esc(x.med.dose) : "") + "</th><td>" + niceDay(x.med.start) + " to " + (x.med.stop ? niceDay(x.med.stop) : "now") + "</td><td>" + EFFECTS[x.med.effect] + (x.med.note ? "<br>" + para(x.med.note) : "") + "</td><td>Seizures: " + x.seizures + "<br>Calm: " + x.calm + "<br>Hard days: " + x.hard + "</td></tr>";
      }).join("") + '</tbody></table></div><p class="small">These counts cover the days each medicine was taken. They can\'t show that a medicine caused a change.</p>' : "") +
      "<h4>Day by day</h4>" + (r.rows.length ? "<ul>" + r.rows.map(function (e) { var d = detail(e); return "<li><strong>" + niceDay(e.day) + (e.time ? ", " + niceTime(e.time) : "") + ":</strong> " + KINDS[e.kind] + (d ? ", " + esc(d) : "") + (e.note ? ". " + para(e.note) : "") + (attached(e) ? ". " + attached(e) : "") + "</li>"; }).join("") + "</ul>" : "<p>Nothing was written down on these days.</p>") +
      (s.questions ? "<h4>Questions for the doctor</h4><p>" + para(s.questions) + "</p>" : "") + '<p class="small">Written by a parent or carer with NeuroShine. It isn\'t a medical record.</p>';
  }
  $("period").onchange = $("from").onchange = $("to").onchange = function () { drawReport(load()); };
  $("printIt").onclick = function () { document.body.classList.add("onlyreport"); window.print(); };
  addEventListener("afterprint", function () { document.body.classList.remove("onlyreport"); });
  $("copyIt").onclick = function () {
    var s = load(), span = range(), t = plain(s, report(s, span[0], span[1]));
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { $("reportMsg").textContent = "Copied. Paste it into a message to the doctor."; }, function () { $("reportMsg").textContent = "Your browser didn't let us copy. Choose Print or save as PDF instead."; });
  };

  // Keep a copy
  $("backup").onclick = function () {
    var s = load(), ids = used(s);
    Promise.all(ids.map(function (id) { return CLIPS.get(id).then(function (b) { return b && { id: id, blob: b }; }, function () { return null; }); })).then(function (all) {
      var have = all.filter(Boolean), lost = ids.length - have.length;
      var url = URL.createObjectURL(have.length ? CLIPS.pack(s, have) : new Blob([JSON.stringify(s, null, 1)], { type: "application/json" })), a = document.createElement("a");
      a.href = url; a.download = "health-diary-" + dayKey(new Date()) + (have.length ? ".diary" : ".json");
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      $("copyMsg").textContent = "Copy saved to your downloads" + (have.length ? ", with your recordings and pictures" : "") + ". It holds health details, so keep it somewhere private." + (lost ? " " + lost + (lost === 1 ? " file is" : " files are") + " missing from this browser, so " + (lost === 1 ? "it isn't" : "they aren't") + " in the copy." : "");
    });
  };
  $("restore").onchange = function () {
    var file = this.files[0], box = this;
    if (!file) return;
    var more;
    CLIPS.unpack(file).then(function (d) {
      if (!d.diary || !Array.isArray(d.diary.entries)) throw new Error();
      more = clean(d.diary);
      var want = used(more);
      return CLIPS.keep(d.files.filter(function (x) { return want.indexOf(x.id) > -1; })).catch(function () { return Promise.reject("full"); });
    }).then(function () {
      var s = load(), add = function (k) { var have = s[k].map(function (x) { return x.id; }), n = more[k].filter(function (x) { return have.indexOf(x.id) < 0; }); s[k] = s[k].concat(n); return n.length; };
      var n = add("entries"), m = add("meds");
      Object.keys(s.child).forEach(function (k) { s.child[k] = s.child[k] || more.child[k]; });
      s.questions = s.questions || more.questions;
      save(s);
      $("copyMsg").textContent = "Added " + n + (n === 1 ? " entry" : " entries") + " and " + m + (m === 1 ? " medicine." : " medicines.") + " Nothing you already had was changed.";
    }).catch(function (e) { $("copyMsg").textContent = e === "full" ? "This browser can't keep the recordings in that copy. There may not be enough space. Nothing was added." : "That file isn't a complete health diary copy. Nothing was added."; }).then(function () { box.value = ""; });
  };
  var asked = false;
  $("wipe").onclick = function () {
    if (!asked) { asked = true; $("wipe").textContent = "Yes, delete everything"; $("copyMsg").textContent = "This deletes the whole diary, with its recordings and pictures, from this browser. It can't be undone. Save a copy first if you may need it."; return; }
    asked = false; memory = null; gone = null;
    try { localStorage.removeItem(KEY); } catch (e) { /* blocked */ }
    $("wipe").textContent = "Delete my diary";
    draw(); blank();
    CLIPS.clear().then(function () { $("copyMsg").textContent = "Your diary has been deleted from this browser."; }, function () { $("copyMsg").textContent = "The words have been deleted. If you saved recordings, clear this site's data in your browser's settings to delete them too."; });
  };

  function draw() {
    var s = load(), today = dayKey(new Date()), rows = showAll ? s.entries : s.entries.slice(0, 15), last = "";
    $("diary").innerHTML = rows.map(function (e) {
      var d = detail(e), head = e.day === last ? "" : '<h3 class="dayhead">' + (e.day === today ? "Today" : e.day === shift(today, -1) ? "Yesterday" : niceDay(e.day)) + "</h3>";
      last = e.day;
      return head + '<div class="logrow ' + e.kind + '"><p><span class="when">' + (e.time ? niceTime(e.time) : "No time") + "</span> <strong>" + KINDS[e.kind] + "</strong>" + (d ? ": " + esc(d) : "") + (e.note ? "<br>" + para(e.note) : "") + '</p><button type="button" class="linkbtn" data-del="' + esc(e.id) + '" aria-label="Delete ' + KINDS[e.kind].toLowerCase() + " on " + niceDay(e.day) + '">Delete</button>' + (e.files.length ? '<div class="clips">' + e.files.map(function (x) { return CLIPS.html(x, niceDay(e.day), '<button type="button" class="linkbtn" data-of="' + esc(e.id) + '" data-delclip="' + x.id + '" aria-label="Delete this ' + CLIP[x.kind] + '">Delete</button>'); }).join("") + "</div>" : "") + "</div>";
    }).join("") || "<p>Nothing here yet. Your first entry can be very short.</p>";
    CLIPS.show($("diary"));
    $("more-entries").hidden = rows.length === s.entries.length;
    $("medList").innerHTML = s.meds.map(function (m) {
      return '<div class="logrow med"><p><strong>' + esc(m.name) + "</strong>" + (m.dose ? ", " + esc(m.dose) : "") + "<br>" + niceDay(m.start) + " to " + (m.stop ? niceDay(m.stop) : "now") + ". " + EFFECTS[m.effect] + "." + (m.note ? "<br>" + para(m.note) : "") + '</p><span><button type="button" class="linkbtn" data-edit="' + esc(m.id) + '" aria-label="Change ' + esc(m.name) + '">Change</button> <button type="button" class="linkbtn" data-delmed="' + esc(m.id) + '" aria-label="Delete ' + esc(m.name) + '">Delete</button></span></div>';
    }).join("") || "<p>No medicines listed yet.</p>";
    $("medNames").innerHTML = current(s).map(function (m) { return '<option value="' + esc(m.name) + '">'; }).join("");
    Object.keys(s.child).forEach(function (k) { var i = $("child-" + k); if (i !== document.activeElement) i.value = s.child[k]; });
    if ($("questions") !== document.activeElement) $("questions").value = s.questions;
    drawReport(s);
  }
  addEventListener("storage", function (e) { if (e.key === KEY || e.key === null) { memory = null; draw(); } });
  blank();
  draw();
  // Only when the diary was really read: a blocked or damaged one must never look like an empty one here.
  function tidy() {
    try {
      if (!JSON.parse(localStorage.getItem(KEY)).entries) return;
      var now = used(load()).concat(gone && gone.list === "entries" ? used({ entries: gone.items }) : []), bin = JSON.parse(localStorage.getItem(BIN));
      if (Array.isArray(bin)) CLIPS.drop(bin.filter(function (id) { return now.indexOf(id) < 0; })).then(function () { localStorage.removeItem(BIN); });
      CLIPS.sweep(now);
    } catch (e) { /* no diary yet */ }
  }
  tidy();
  setTimeout(tidy, 65000);
})();
