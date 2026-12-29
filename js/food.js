// Sample day by age, and daily reminders. Reminders stay in this browser (localStorage) and are never sent.
(function () {
  "use strict";
  var KINDS = { water: "Water", meal: "Food", med: "Medicine", move: "Exercise" };
  var PLANS = [
    { id: "t", name: "Ages 1 to 3", drinks: "About 4 cups of drinks a day, counting milk and water.", day: [
      ["07:30", "meal", "Breakfast: oatmeal, soft banana, milk"], ["10:00", "meal", "Snack: yogurt and soft pear"], ["11:00", "water", ""],
      ["12:30", "meal", "Lunch: soft pasta with beans or shredded chicken"], ["15:00", "meal", "Snack: toast with hummus"], ["16:00", "water", ""], ["16:30", "move", "Active play outside"],
      ["17:30", "meal", "Dinner: flaked fish, mashed sweet potato, peas"]] },
    { id: "c", name: "Ages 4 to 8", drinks: "About 5 cups of drinks a day, counting milk and water.", day: [
      ["07:00", "meal", "Breakfast: whole grain cereal, milk, berries"], ["10:00", "water", "With a piece of fruit"],
      ["12:00", "meal", "Lunch: turkey or cheese sandwich, cucumber"], ["15:30", "meal", "Snack: crackers with cheese or hummus"], ["16:30", "water", ""],
      ["16:45", "move", "Playground, bike or ball game"], ["18:00", "meal", "Dinner: chicken, rice, peas"], ["19:00", "move", "10 minutes of calm yoga"]] },
    { id: "o", name: "Ages 9 to 18", drinks: "About 7 to 8 cups of drinks a day, counting milk and water.", day: [
      ["07:00", "meal", "Breakfast: eggs, whole wheat toast, fruit"], ["10:00", "water", ""], ["12:00", "meal", "Lunch: rice and bean bowl, or leftovers"],
      ["14:00", "water", ""], ["15:30", "meal", "Snack: yogurt with granola"], ["16:30", "water", ""], ["16:45", "move", "Walk, swim, bike or sport"],
      ["18:30", "meal", "Dinner: salmon or tofu, potatoes, green beans"], ["19:30", "water", ""], ["20:30", "move", "10 minutes of calm yoga"]] },
    { id: "a", name: "Adults", drinks: "About 9 cups of drinks a day for women and 13 for men, counting every drink. Many people need less or more.", day: [
      ["07:30", "meal", "Breakfast: oatmeal with nuts and fruit"], ["09:30", "water", ""], ["11:00", "water", ""],
      ["12:30", "meal", "Lunch: lentil soup, whole grain bread"], ["14:30", "water", ""], ["16:00", "meal", "Snack: fruit and a handful of nuts"], ["17:00", "water", ""], ["17:30", "move", "30-minute brisk walk"],
      ["18:30", "meal", "Dinner: chicken or fish, brown rice, vegetables"], ["20:00", "water", ""], ["21:00", "move", "10 minutes of calm yoga"]] }
  ];
  var KEY = "ss-reminders", WINDOW = 60; // minutes after its time that a reminder still counts as due

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dayKey(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function hhmm(d) { return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function mins(t) { return +t.slice(0, 2) * 60 + +t.slice(3); }
  function nice(t) { var h = +t.slice(0, 2); return (h % 12 || 12) + t.slice(2) + (h < 12 ? " AM" : " PM"); }
  function title(r) { return r.label ? (r.kind === "meal" ? r.label : KINDS[r.kind] + ": " + r.label) : KINDS[r.kind]; }
  function byTime(a, b) { return a.time < b.time ? -1 : a.time > b.time ? 1 : 0; }

  // Keeps only well-formed reminders and clears yesterday's ticks.
  function clean(s, today) {
    s = s && typeof s === "object" ? s : {};
    var items = (Array.isArray(s.items) ? s.items : []).filter(function (r) {
      return r && KINDS.hasOwnProperty(r.kind) && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time) && typeof r.id === "string" && typeof r.label === "string";
    }).sort(byTime);
    var same = s.day === today;
    return { items: items, day: today, done: same && s.done || {}, shown: same && s.shown || {}, popups: !!s.popups };
  }
  // Which reminders should pop up now: due within the last hour, not ticked, not shown yet.
  function dueNow(s, now) {
    var m = mins(hhmm(now));
    return s.items.filter(function (r) { var late = m - mins(r.time); return late >= 0 && late < WINDOW && !s.done[r.id] && !s.shown[r.id]; });
  }
  // iCalendar file: one daily repeating event with an alert for each reminder, in the device's own time zone.
  function calendar(items, now) {
    function text(t) { return t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/[\r\n]+/g, " "); }
    function fold(line) {
      var out = "", n = 0;
      Array.from(line).forEach(function (ch) {
        var b = new TextEncoder().encode(ch).length;
        if (n + b > 73) { out += "\r\n "; n = 1; }
        out += ch; n += b;
      });
      return out;
    }
    var stamp = now.toISOString().replace(/[-:]|\.\d+/g, ""), day = dayKey(now).replace(/-/g, "");
    var L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//NeuroShine//Reminders//EN", "CALSCALE:GREGORIAN"];
    items.forEach(function (r) {
      L.push("BEGIN:VEVENT", "UID:" + r.id + "@spectrumspark", "DTSTAMP:" + stamp, "DTSTART:" + day + "T" + r.time.replace(":", "") + "00", "DURATION:PT5M",
        "RRULE:FREQ=DAILY", "TRANSP:TRANSPARENT", "SUMMARY:" + text(title(r)),
        "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + text(title(r)), "TRIGGER:PT0M", "END:VALARM", "END:VEVENT");
    });
    L.push("END:VCALENDAR");
    return L.map(fold).join("\r\n") + "\r\n";
  }
  if (typeof module !== "undefined") { module.exports = { PLANS: PLANS, clean: clean, dueNow: dueNow, calendar: calendar, nice: nice }; return; }

  var $ = function (id) { return document.getElementById(id); }, esc = SS.esc, memory = null, undoState = null;
  function load() {
    var s = memory;
    try { s = JSON.parse(localStorage.getItem(KEY)) || memory; } catch (e) { /* blocked or damaged: use this page's copy */ }
    return clean(s, dayKey(new Date()));
  }
  function save(s) {
    memory = s;
    try { localStorage.setItem(KEY, JSON.stringify(s)); $("status").removeAttribute("data-unsaved"); }
    catch (e) { $("status").setAttribute("data-unsaved", "1"); }
    draw();
  }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  // Sample day
  $("ageplan").innerHTML = PLANS.map(function (p) { return '<option value="' + p.id + '">' + p.name + "</option>"; }).join("");
  function plan() { return PLANS.filter(function (p) { return p.id === $("ageplan").value; })[0]; }
  // The picture that fits each line of the sample day
  function picture(kind, label) {
    if (kind === "water") return "water";
    if (kind === "move") return /yoga/.test(label) ? "balloon" : "play";
    var fits = [[/oatmeal|cereal/, "porridge"], [/eggs/, "protein"], [/pasta/, "pasta"], [/sandwich/, "sandwich"], [/bowl/, "food"], [/soup/, "grain"], [/yogurt/, "yogurt"], [/toast/, "toast"], [/cheese/, "cheese"], [/nuts/, "fruit"], [/chicken/, "dinner"], [/fish|salmon/, "fish"]].filter(function (f) { return f[0].test(label); })[0];
    return fits ? fits[1] : "food";
  }
  function drawPlan() {
    $("drinks").textContent = plan().drinks;
    $("sample").innerHTML = plan().day.map(function (d) {
      return '<li class="' + d[1] + '"><span class="when">' + nice(d[0]) + '</span><span class="food">' + esc(title({ kind: d[1], label: d[2] })) + "</span><span data-icon>" + ART.icon(picture(d[1], d[2])) + "</span></li>";
    }).join("");
  }
  $("ageplan").onchange = drawPlan;
  drawPlan();
  $("usePlan").onclick = function () {
    var s = load();
    // Replaces an earlier sample day, but never reminders the person added.
    s.items = s.items.filter(function (r) { return !r.sample; }).concat(plan().day.map(function (d) {
      return { id: newId(), kind: d[1], time: d[0], label: d[2], sample: true };
    })).sort(byTime);
    forget();
    save(s);
    $("todayhead").tabIndex = -1;
    $("todayhead").focus({ preventScroll: true });
    $("reminders").scrollIntoView();
  };

  // Add form
  $("kinds").innerHTML = Object.keys(KINDS).map(function (k, i) {
    return '<label><input type="radio" name="kind" value="' + k + '"' + (i ? "" : " checked") + "><span>" + KINDS[k] + "</span></label>";
  }).join("");
  $("addMove").onclick = function () {
    document.querySelector('[name=kind][value="move"]').checked = true;
    if (!$("rlabel").value) $("rlabel").value = "10 minutes of calm yoga";
    $("addForm").scrollIntoView({ block: "center" });
    $("rtime").focus({ preventScroll: true });
  };
  $("addForm").onsubmit = function (e) {
    e.preventDefault();
    var t = $("rtime").value.slice(0, 5), bad = !/^\d\d:\d\d$/.test(t);
    $("rerror").textContent = bad ? "Choose a time, including AM or PM." : "";
    if (bad) { $("rtime").setAttribute("aria-invalid", "true"); $("rtime").focus(); return; }
    $("rtime").removeAttribute("aria-invalid");
    var s = load();
    s.items.push({ id: newId(), kind: document.querySelector("[name=kind]:checked").value, time: t, label: $("rlabel").value.trim() });
    s.items.sort(byTime);
    forget();
    save(s);
    $("rlabel").value = "";
  };

  // Today's list
  function draw() {
    var s = load(), now = hhmm(new Date()), left = s.items.filter(function (r) { return !s.done[r.id]; });
    // Old unticked items are never called "due", so nobody is nudged into taking a late dose.
    function isDue(r) { var late = mins(now) - mins(r.time); return late >= 0 && late < WINDOW; }
    var due = left.filter(isDue), next = left.filter(function (r) { return r.time > now; })[0];
    var msg = !s.items.length ? "No reminders yet. Add one, or start from the sample day above."
      : !left.length ? "All done for today."
      : s.items.length - left.length + " of " + s.items.length + " done." + (due.length ? " Due now: " + due.map(title).join("; ") + "." : "") + (next ? " Next: " + title(next) + " at " + nice(next.time) + "." : "");
    if ($("status").hasAttribute("data-unsaved")) msg += " This browser isn't letting us keep them, so they'll be lost when you close the page.";
    if ($("status").textContent !== msg) $("status").textContent = msg;
    $("listacts").hidden = !s.items.length;
    var html = s.items.map(function (r) {
      var done = s.done[r.id], state = done ? "Done at " + nice(done) : isDue(r) ? "Due now" : r.time <= now ? "Not ticked" : "";
      return '<li class="' + r.kind + (done ? " done" : isDue(r) ? " due" : "") + '"><label class="tick"><input type="checkbox" data-id="' + esc(r.id) + '"' + (done ? " checked" : "") + '><span class="what"><span class="when">' + nice(r.time) +
        "</span><span>" + esc(title(r)) + (state ? ' <em class="state">' + esc(state) + "</em>" : "") + '</span></span></label><button class="linkbtn" type="button" data-del="' + esc(r.id) + '" aria-label="Delete ' + esc(title(r)) + " at " + nice(r.time) + '">Delete</button></li>';
    }).join("");
    var list = $("today");
    if (list.getAttribute("data-html") === html) return; // unchanged: leave keyboard focus alone
    var f = document.activeElement, id = f && list.contains(f) && f.getAttribute("data-id");
    list.innerHTML = html;
    list.setAttribute("data-html", html);
    if (id) list.querySelectorAll("[data-id]").forEach(function (b) { if (b.getAttribute("data-id") === id) b.focus(); });
  }
  $("today").onchange = function (e) {
    var id = e.target.getAttribute("data-id"), s = load();
    if (!id) return;
    if (e.target.checked) s.done[id] = hhmm(new Date()); else delete s.done[id];
    save(s);
  };

  // Delete, with undo
  function forget() { undoState = null; $("undo").innerHTML = ""; }
  function remove(test, what) {
    var s = load(), gone = s.items.filter(test);
    if (!gone.length) return;
    undoState = gone;
    s.items = s.items.filter(function (r) { return !test(r); });
    save(s);
    $("undo").innerHTML = esc(what) + ' deleted. <button class="linkbtn" type="button">Undo</button>';
    $("undo").querySelector("button").focus();
  }
  $("undo").onclick = function (e) {
    if (!e.target.closest("button") || !undoState) return;
    var s = load();
    s.items = s.items.concat(undoState).sort(byTime);
    forget();
    save(s);
  };
  $("today").onclick = function (e) {
    var id = e.target.getAttribute("data-del");
    if (id) remove(function (r) { return r.id === id; }, "Reminder");
  };
  $("clear").onclick = function () { remove(function () { return true; }, "All reminders"); };

  // Calendar file
  $("ics").onclick = function () {
    var url = URL.createObjectURL(new Blob([calendar(load().items, new Date())], { type: "text/calendar" })), a = document.createElement("a");
    a.href = url; a.download = "neuroshine-reminders.ics";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
    $("popmsg").textContent = "Calendar file created. Open it to add your reminders. If you change them here later, change your calendar too.";
  };

  // Pop-ups, only while this page is open
  function pop(text, tag) {
    try { new Notification("NeuroShine", { body: text, tag: tag }); return true; } catch (e) { return false; } // Android browsers refuse this
  }
  function popState() {
    $("popups").textContent = load().popups && window.Notification && Notification.permission === "granted" ? "Turn off pop-ups" : "Turn on pop-ups";
  }
  $("popups").onclick = function () {
    var s = load();
    if (s.popups && window.Notification && Notification.permission === "granted") {
      s.popups = false; save(s); popState(); $("popmsg").textContent = "Pop-ups are off."; return;
    }
    if (!window.Notification) { $("popmsg").textContent = "This browser can't show pop-ups. Add the reminders to your calendar instead."; return; }
    Notification.requestPermission().then(function (p) {
      var ok = p === "granted" && pop("Pop-up reminders are on.", "test");
      s = load(); s.popups = ok; save(s); popState();
      $("popmsg").textContent = ok ? "Pop-ups are on. Keep this page open to get them. If you didn't just see a test message, use your calendar instead."
        : p === "granted" ? "This browser can't show pop-ups. Add the reminders to your calendar instead."
        : "Pop-ups are blocked for this site. Allow notifications in your browser's settings, or use your calendar.";
    });
  };
  function tick() {
    var s = load();
    if (s.popups && window.Notification && Notification.permission === "granted") {
      var due = dueNow(s, new Date());
      if (due.length) {
        due.forEach(function (r) { if (pop(title(r) + " (" + nice(r.time) + ")", r.id)) s.shown[r.id] = 1; });
        save(s);
      }
    }
    draw();
  }
  window.addEventListener("storage", function (e) { if (e.key === KEY || e.key === null) { memory = null; draw(); popState(); } });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });
  popState();
  tick();
  setInterval(tick, 15000);
})();
