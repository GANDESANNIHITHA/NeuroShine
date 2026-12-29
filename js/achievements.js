// A child's milestones on achievements.html. Kept in this browser (localStorage) and never sent. Each one lights a star.
// There are no target ages and no scores: every child has their own pace. Keep it that way.
(function () {
  "use strict";
  var KINDS = { talk: "Talking and understanding", move: "Moving", feel: "Feelings and friends", self: "Eating, dressing and daily life", learn: "Learning", joy: "Something they love" };
  var PICTURE = { talk: "speech", move: "play", feel: "buddies", self: "dinner", learn: "school", joy: "starkid" };
  var KEY = "ss-milestones", STARS = 24, FIRST = 10;

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dayKey(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function date(k) { var p = k.split("-"); return new Date(+p[0], p[1] - 1, +p[2], 12); }
  function isDay(v) { return typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && dayKey(date(v)) === v; }
  function nice(k) { return date(k).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }); }
  function text(v, max) { return typeof v === "string" ? v.trim().slice(0, max) : ""; }
  // Keeps only well-formed milestones, newest first.
  function clean(s) {
    return (s && Array.isArray(s.items) ? s.items : []).filter(function (m) { return m && /^[a-z0-9]{1,40}$/.test(m.id) && text(m.what, 120) && isDay(m.day); }).map(function (m) {
      return { id: String(m.id), what: text(m.what, 120), day: m.day, kind: Object.prototype.hasOwnProperty.call(KINDS, m.kind) ? m.kind : "joy", child: text(m.child, 30), note: text(m.note, 500) };
    }).sort(function (a, b) { return a.day < b.day ? 1 : a.day > b.day ? -1 : a.id < b.id ? 1 : -1; });
  }
  function plain(items) {
    return "MILESTONES\n" + items.map(function (m) { return "- " + nice(m.day) + ": " + m.what + (m.child ? " (" + m.child + ")" : "") + (m.note ? ". " + m.note.replace(/\n+/g, " ") : ""); }).join("\n") + "\n";
  }
  if (typeof module !== "undefined") { module.exports = { clean: clean, plain: plain }; return; }

  var $ = function (id) { return document.getElementById(id); }, esc = SS.esc, memory = null, editing = "", gone = null, all = false, who = "";
  var form = $("mileForm"), f = form.elements;
  function load() {
    var s = memory;
    try { s = JSON.parse(localStorage.getItem(KEY)) || memory; } catch (e) { /* blocked or damaged: use this page's copy */ }
    return clean(s);
  }
  // Returns false when the browser can't keep it.
  function save(items) {
    var ok = true;
    memory = { v: 1, items: items };
    try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch (e) { ok = false; }
    draw();
    document.dispatchEvent(new Event("ss-milestones")); // the sticker book counts them
    return ok;
  }
  function say(html) { $("mileMsg").innerHTML = html; $("mileMsg").hidden = !html; }

  $("whoBox").innerHTML = '<label for="who">Show</label><select id="who"></select>';
  $("mileKinds").innerHTML = Object.keys(KINDS).map(function (k) { return '<label><input type="radio" name="kind" value="' + k + '"><span>' + KINDS[k] + "</span></label>"; }).join("");
  function fill(m) {
    editing = m ? m.id : "";
    form.reset();
    f.what.value = m ? m.what : ""; f.day.value = m ? m.day : dayKey(new Date()); f.day.max = dayKey(new Date()); f.child.value = m ? m.child : who; f.note.value = m ? m.note : "";
    form.querySelectorAll("[name=kind]").forEach(function (i) { i.checked = !!m && i.value === m.kind; });
    $("mileTitle").textContent = m ? "Change this milestone" : "Add a milestone";
    $("mileSave").textContent = m ? "Save changes" : "Save milestone";
    $("mileCancel").hidden = !m;
    clearErrors();
  }
  function clearErrors() { $("mileError").textContent = ""; form.querySelectorAll("[aria-invalid]").forEach(function (i) { i.removeAttribute("aria-invalid"); }); }
  function bad(field, message) { $("mileError").textContent = message; field.setAttribute("aria-invalid", "true"); field.focus(); }
  form.onsubmit = function (e) {
    e.preventDefault();
    clearErrors();
    var kind = form.querySelector("[name=kind]:checked"), old = editing;
    if (!f.what.value.trim()) return bad(f.what, "Write what your child did.");
    if (!kind) return bad(form.querySelector("[name=kind]"), "Choose what kind of milestone it is.");
    if (!isDay(f.day.value) || f.day.value > dayKey(new Date())) return bad(f.day, "Choose today or an earlier date.");
    var m = { id: old || Date.now().toString(36) + Math.random().toString(36).slice(2, 6), what: f.what.value, kind: kind.value, day: f.day.value, child: f.child.value, note: f.note.value };
    if (who && m.child.trim() !== who) who = "";
    var items = clean({ items: load().filter(function (x) { return x.id !== m.id; }).concat(m) }), ok = save(items);
    fill(null);
    say((old ? "Changed." : items.length === 1 ? "<strong>Your first star is lit.</strong>" : "<strong>Another star is lit.</strong> That's " + items.length + " milestones.") + (old ? "" : " You earned 3 sparks.") + (ok ? "" : " This browser isn't letting us keep it, so it will be lost when you close the page. Copy the list first."));
    $("mileMsg").focus();
  };
  $("mileCancel").onclick = function () { fill(null); f.what.focus(); };

  $("mileList").onclick = function (e) {
    var b = e.target.closest("[data-act]"), items = load();
    if (!b) return;
    var m = items.filter(function (x) { return x.id === b.dataset.id; })[0];
    if (!m) return draw();
    if (b.dataset.act === "edit") { fill(m); form.scrollIntoView({ block: "start" }); f.what.focus({ preventScroll: true }); return; }
    gone = m;
    if (editing === m.id) fill(null);
    save(items.filter(function (x) { return x !== m; }));
    say('Deleted. <button type="button" class="linkbtn" id="mileUndo">Undo</button>');
    $("mileUndo").focus();
  };
  $("mileMsg").onclick = function (e) {
    if (e.target.id !== "mileUndo" || !gone) return;
    save(clean({ items: load().concat(gone) }));
    gone = null;
    say("It's back.");
    $("mileMsg").focus();
  };
  $("who").onchange = function () { who = this.value; draw(); };
  $("mileMore").onclick = function () { all = true; draw(); };
  $("mileCopy").onclick = function () {
    (navigator.clipboard ? navigator.clipboard.writeText(plain(shown(load()))) : Promise.reject()).then(function () { say("Copied. Paste it somewhere safe, or into a message to family, a teacher or the doctor."); }, function () { say("Your browser didn't let us copy. Select the list and copy it by hand."); });
  };
  function shown(items) { return who ? items.filter(function (m) { return m.child === who; }) : items; }

  function draw() {
    var items = load(), names = items.map(function (m) { return m.child; }).filter(function (n, i, a) { return n && a.indexOf(n) === i; }).sort();
    if (names.indexOf(who) < 0) who = "";
    var mine = shown(items), rows = all ? mine : mine.slice(0, FIRST), n = mine.length;
    $("sky").innerHTML = ART.night(Math.min(n, STARS));
    $("skySay").textContent = !n ? "Your first milestone lights the first star." : n < STARS ? n + (n === 1 ? " star is" : " stars are") + " lit. " + (STARS - n) + " more fill the sky." : "The whole sky is lit. " + n + " milestones and counting.";
    $("whoBox").hidden = names.length < 2;
    $("who").innerHTML = '<option value="">Every child</option>' + names.map(function (x) { return "<option" + (x === who ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("");
    $("children").innerHTML = names.map(function (x) { return '<option value="' + esc(x) + '">'; }).join("");
    $("mileList").innerHTML = n ? '<div class="miles">' + rows.map(function (m) {
      return '<article class="mile"><span data-icon>' + ART.icon(PICTURE[m.kind]) + "</span><div><h3>" + esc(m.what) + "</h3><p>" + nice(m.day) + (m.child ? " · " + esc(m.child) : "") + '</p><p class="small">' + KINDS[m.kind] + "</p>" + (m.note ? "<p>" + esc(m.note).replace(/\n/g, "<br>") + "</p>" : "") +
        '<p class="acts"><button type="button" class="linkbtn" data-act="edit" data-id="' + m.id + '" aria-label="Change: ' + esc(m.what) + '">Change</button><button type="button" class="linkbtn" data-act="delete" data-id="' + m.id + '" aria-label="Delete: ' + esc(m.what) + '">Delete</button></p></div></article>';
    }).join("") + "</div>" : "";
    $("mileMore").hidden = rows.length === n;
    $("mileCopy").hidden = !n;
  }
  addEventListener("storage", function (e) { if (e.key === KEY || e.key === null) { memory = null; draw(); } });
  fill(null);
  draw();
})();
