// Booking, hospital pages, chat history. Each page has only the parts it needs. The rules are enforced in server/services.js.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, esc = SS.esc;
  var KIND = { checkup: "Checkup appointment", room: "Hospital room", urgent: "Urgent visit" };
  var PART = { any: "any time", morning: "morning", afternoon: "afternoon", evening: "evening" };
  var AGE = { child: "Child (0 to 12)", teen: "Teen (13 to 17)", adult: "Adult (18+)" };
  var STATUS = { requested: "Waiting for the hospital", confirmed: "Confirmed", declined: "Not available", cancelled: "Cancelled", visited: "Visit done" };

  function say(el, text, isError) { el.className = isError ? "error" : "note"; el.textContent = text; el.hidden = !text; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function iso(days) { var d = new Date(); d.setDate(d.getDate() + (days || 0)); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function nice(day) { return new Date(day + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }); }
  function clock(t) { var h = +t.slice(0, 2); return (h % 12 || 12) + t.slice(2) + (h < 12 ? " AM" : " PM"); }
  function nation(code) { return new Intl.DisplayNames(["en"], { type: "region" }).of(code); }
  function place(h) { return [h.city, h.region, nation(h.country)].filter(function (p, i, a) { return p && a.indexOf(p) === i; }).map(esc).join(", "); }
  function map(h) { return out("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(h), "Open in Google Maps"); }
  function stamp(t) { return new Date(t).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }); }
  function updates(b) { return b.updates.map(function (u) { return '<p class="update"><span class="small">' + stamp(u.at) + "</span><br>" + lines(u.text) + "</p>"; }).join(""); }
  function out(url, text) { return '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(text) + '<span class="small"> (new tab)</span></a>'; }
  function when(b) { return nice(b.day) + (b.time ? " at " + clock(b.time) : ", " + PART[b.part]); }
  function nights(b) { return b.kind === "room" ? ", " + b.nights + (b.nights === 1 ? " night" : " nights") : ""; }
  function lines(t) { return esc(t).replace(/\n/g, "<br>"); }
  function row(name, html) { return "<div><dt>" + name + "</dt><dd>" + html + "</dd></div>"; }
  function badge(b) { return '<p class="badge ' + b.status + '">' + STATUS[b.status] + "</p>"; }
  // Asks once more before doing something that can't be undone. True on the second press.
  function sure(b, text) {
    if (b.dataset.sure === "1") return true;
    b.dataset.sure = "1";
    b.textContent = text;
    return false;
  }

  // Pages that need an account send people to sign in, then back here.
  function signedIn(page, go) {
    SS.me.then(function (u) {
      if (u) go();
      else if (location.protocol === "file:") $("main").insertAdjacentHTML("beforeend", '<p class="note urgent">This page needs the NeuroShine server. Start it, then open http://localhost:5178.</p>');
      else location.replace("login.html#next=" + page);
    });
  }
  // Sends a form once, and shows an error beside the field it belongs to.
  function submit(form, route, read, done, failed) {
    var msg = form.querySelector(".error"), btn = form.querySelector("[type=submit]");
    form.onsubmit = function (e) {
      e.preventDefault();
      if (btn.disabled || btn.hidden) return;
      msg.textContent = "";
      form.querySelectorAll("[aria-invalid]").forEach(function (i) { i.removeAttribute("aria-invalid"); });
      btn.disabled = true;
      SS.post(route, read(form.elements)).then(function (d) { btn.disabled = false; done(d); }, function (err) {
        btn.disabled = false;
        msg.textContent = err.status === 401 ? "You've been signed out. Sign in again in a new tab, then press the button again." : err.message;
        var i = err.field && form.elements[err.field];
        if (i && i.setAttribute) { i.setAttribute("aria-invalid", "true"); i.focus(); }
        if (failed) failed(err);
      });
    };
  }

  // ---------- Email alerts (My bookings, For hospitals and Check hospitals) ----------
  var box = $("alerts"), sentTo = false;
  function drawAlerts(a, text) {
    var head = '<h2 id="alertsTitle">Email alerts</h2><p class="note" role="status" id="alertsMsg" tabindex="-1"' + (text ? "" : " hidden") + ">" + esc(text || "") + "</p>", to = "<strong>" + esc(a.email) + "</strong>";
    box.hidden = false;
    if (!a.available && !a.on) box.innerHTML = head + "<p>Email alerts aren't available right now. Please check this page for news.</p>";
    else if (a.on) box.innerHTML = head + "<p>" + (a.available ? "We email " + to + " when there's news." : "On for " + to + ", but emails aren't being sent right now. Please check this page for news.") + '</p><p class="error" role="alert"></p><p class="acts"><button type="button" class="save" id="alertsOff">Turn off</button></p>';
    else if (sentTo) box.innerHTML = head + '<form class="form" id="codeForm" novalidate><div class="field"><label for="code">6-digit code we sent to ' + esc(a.email) + '</label><input id="code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="10"></div><p class="error" role="alert"></p><p class="acts"><button type="submit" class="btn">Turn on alerts</button><button type="button" class="linkbtn" id="codeAgain">Send a new code</button></p><p class="small">It can take a minute. Check your spam folder too.</p></form>';
    else box.innerHTML = head + "<p>" + ($("ownerArea") ? "Get an email when a hospital is waiting for your check." : "Get an email when there's news about a booking. The emails leave out names and health details.") + "</p><p>We'll send a code to " + to + ' first, to check that it\'s yours.</p><p class="error" role="alert"></p><p class="acts"><button type="button" class="btn" id="codeSend">Email me a code</button></p>';
    var press = function (button, route, body, then) {
      if (button) button.onclick = function () {
        button.disabled = true;
        box.querySelector(".error").textContent = "";
        SS.post(route, body).then(then).catch(function (e) { button.disabled = false; box.querySelector(".error").textContent = e.message; });
      };
    };
    var asked = function () { sentTo = true; drawAlerts(a); $("code").focus(); };
    var changed = function (now) { sentTo = false; drawAlerts(now, now.on ? "Email alerts are on." : "Email alerts are off."); $("alertsMsg").focus(); };
    press($("codeSend"), "alerts/code", {}, asked);
    press($("codeAgain"), "alerts/code", {}, function () { asked(); say($("alertsMsg"), "We sent a new code. The old one no longer works."); });
    press($("alertsOff"), "alerts", { on: false }, changed);
    if ($("codeForm")) submit($("codeForm"), "alerts", function (e) { return { on: true, code: e.code.value }; }, changed);
  }
  if (box) SS.me.then(function (u) { if (u) SS.get("alerts").then(function (a) { drawAlerts(a); }).catch(function () { /* the rest of the page still works */ }); });

  // ---------- Book a visit: the form, and the helper that fills it in ----------
  var form = $("bookForm");
  if (form) SS.get("hospitals").catch(function () { return { hospitals: [] }; }).then(function (d) {
    var E = form.elements, pick = E.hospital, joined = d.hospitals, h = SS.hash(), kinds = form.querySelectorAll("[name=kind]"), groups = {}, user = null, DRAFT = "ss-book";
    var done = {}; // answers given through the helper that the form can't show, such as "any time" or "nothing to add"
    CENTERS.forEach(function (c) { var n = c.country || "US"; (groups[n] = groups[n] || []).push(c); });
    var group = function (label, options) { return '<optgroup label="' + esc(label) + '">' + options.join("") + "</optgroup>"; };
    var option = function (value, text) { return '<option value="' + value + '">' + esc(text) + "</option>"; };
    pick.innerHTML = '<option value="">Choose a hospital</option>' +
      (joined.length ? group("Takes requests on this site", joined.map(function (x) { return option("p" + x.id, x.name + ", " + x.city); })) : "") +
      Object.keys(groups).sort(function (a, b) { return nation(a) < nation(b) ? -1 : 1; }).map(function (n) {
        return group(nation(n), groups[n].map(function (c) { return option("c-" + c.id, c.name + ", " + c.org + ", " + c.city); }));
      }).join("");
    var choose = function (value) { if (Array.from(pick.options).some(function (o) { return o.value === value; })) pick.value = value; };
    choose(h.hospital ? "p" + h.hospital : h.center ? "c-" + h.center : "");
    E.day.min = iso();
    E.day.max = iso(365);

    // p: a hospital with a page here, which gets the request. c: a listed hospital, which we can't send anything to.
    function chosen() {
      return { p: joined.filter(function (x) { return "p" + x.id === pick.value; })[0], c: CENTERS.filter(function (x) { return "c-" + x.id === pick.value; })[0] };
    }
    // Open times at a joined hospital, for checkups. Loaded once for each hospital, and again if one turns out to be taken.
    var slots = {}, drawn = "", wanted = 0;
    function times() {
      var p = chosen().p;
      if (!p || kind() !== "checkup") return [];
      if (!slots[p.id]) { slots[p.id] = []; loadTimes(p.id); }
      return slots[p.id];
    }
    function loadTimes(id) { return SS.get("slots?hospital=" + id).then(function (d) { slots[id] = d.slots; show(); }).catch(function () { /* they can still ask for a date */ }); }
    function slot() { var s = form.querySelector("[name=slot]:checked"); return s ? +s.value : 0; }
    function drawTimes(open) {
      var keep = wanted || slot(), hit = open.filter(function (s) { return s.id === keep; })[0], day = hit && wanted ? hit.day : E.slotDay.value, key = open.map(function (s) { return s.id; }).join();
      if (key !== drawn) {
        var count = {};
        open.forEach(function (s) { count[s.day] = (count[s.day] || 0) + 1; });
        E.slotDay.innerHTML = Object.keys(count).map(function (d) { return option(d, nice(d) + " (" + count[d] + " open)"); }).join("");
        drawn = key;
      }
      if (open.some(function (s) { return s.day === day; })) E.slotDay.value = day;
      $("slotTimes").innerHTML = open.filter(function (s) { return s.day === E.slotDay.value; }).map(function (s) {
        return '<label><input type="radio" name="slot" value="' + s.id + '"' + (s.id === keep ? " checked" : "") + "><span>" + clock(s.time) + "</span></label>";
      }).join("");
      if (hit) wanted = 0;
    }
    function kind() { var k = form.querySelector("[name=kind]:checked"); return k ? k.value : ""; }
    function show() {
      var x = chosen(), p = x.p, c = x.c, guest = p && !user;
      kinds.forEach(function (k) {
        k.disabled = !!p && p.services.indexOf(k.value) < 0;
        k.closest("label").hidden = k.disabled;
        if (k.disabled) k.checked = false;
      });
      if (p && p.services.length === 1) form.querySelector("[name=kind]:not(:disabled)").checked = true;
      var open = times(), pickTime = open.length > 0 && !E.other.checked;
      $("slotField").hidden = !open.length;
      $("askDay").hidden = pickTime;
      $("slotTimes").hidden = E.slotDay.parentNode.hidden = !pickTime;
      if (open.length) drawTimes(open); else { $("slotTimes").innerHTML = ""; drawn = ""; }
      $("nightsField").hidden = kind() !== "room";
      $("urgentNote").hidden = kind() !== "urgent";
      $("whatsappField").hidden = !p;
      $("about").hidden = !c && !p;
      $("about").innerHTML = c ? "<p>We can't send requests to this hospital, because it hasn't joined this site. Fill in the form and we'll write the request for you to send. Or call " + SS.tel(c.phone) + ".</p>" + (c.note ? "<p>" + esc(c.note) + "</p>" : "") + (kind() === "room" ? "<p>This number is for the autism program. For a room, ask them for hospital admissions.</p>" : "") : p ? (pickTime ? "<p>This hospital has open times you can book straight away.</p>" : "<p>This hospital gets your request here and replies in My bookings.</p>") : "";
      $("ageNote").textContent = c && E.age.value && c.ages.indexOf(E.age.value) < 0 ? "This program is listed for " + c.ages.map(function (a) { return { child: "children", teen: "teens", adult: "adults" }[a]; }).join(" and ") + " only. Call to check first." : "";
      $("signInBook").href = "login.html#next=book" + (p ? "&hospital=" + p.id : "");
      $("needSignIn").hidden = !guest;
      $("sendBooking").hidden = guest;
      $("sendBooking").textContent = c ? "Write my request" : pickTime ? "Book this time" : "Send request";
      $("directBtn").hidden = !!p;
      if (p) direct(false);
      $("whoSees").textContent = c ? "What you enter in this form stays in your browser." : "The hospital's staff will see everything you enter here.";
    }
    // The hospitals registered here, so someone who can't send to a listed hospital can book one of these instead.
    function direct(on) {
      var box = $("direct"), k = kind(), c = chosen().c, near = c ? c.country || "US" : "";
      box.hidden = !on;
      $("directBtn").setAttribute("aria-expanded", on);
      if (!on) return;
      var takes = function (x) { return !k || x.services.indexOf(k) > -1; }, rank = function (x) { return (takes(x) ? 4 : 0) + (x.country === near ? 2 : 0) + (x.open ? 1 : 0); };
      box.innerHTML = '<h3 id="directTitle" tabindex="-1">Registered hospitals</h3>' + (joined.length ? "<p>Choose one to book on this site. Your answers stay in the form.</p>" + joined.slice().sort(function (a, b) { return rank(b) - rank(a); }).map(function (x) {
        return '<div class="pickone"><div><strong>' + esc(x.name) + "</strong><br>" + place(x) + '<br><span class="small">' + (takes(x) ? x.services.map(function (s) { return KIND[s]; }).join(", ") + (x.open ? ". " + x.open + (x.open === 1 ? " open time" : " open times") + " to book now" : "") : "Doesn't take this here: " + KIND[k].toLowerCase()) +
          '</span></div><button type="button" class="save" data-direct="' + x.id + '" aria-label="' + esc("Book at " + x.name) + '">Book here</button></div>';
      }).join("") : "<p>No hospital has registered on this site yet, so there's nothing to book directly. You can still write a request to any hospital in the list and send it yourself.</p>") +
        '<p class="small">Work for a hospital? <a href="myhospital.html">Register it here</a></p>';
    }
    $("directBtn").onclick = function () {
      direct($("direct").hidden);
      if (!$("direct").hidden) $("directTitle").focus();
    };
    $("direct").onclick = function (e) {
      var b = e.target.closest("[data-direct]");
      if (!b) return;
      choose("p" + b.dataset.direct);
      form.querySelector(".error").textContent = "";
      show();
      $("formHead").focus();
    };
    // Drawing the times again would move the keyboard's place, so choosing a time doesn't do it.
    form.addEventListener("change", function (e) { if (e.target.name !== "slot") show(); });
    form.addEventListener("input", function (e) { e.target.classList.remove("filled"); });

    // Keeps the answers while someone signs in. Only in this tab, and only until they're back.
    $("signInBook").onclick = function () {
      var v = { kind: kind(), whatsapp: E.whatsapp.checked, done: done, slot: slot(), other: E.other.checked };
      ["hospital", "patient", "age", "day", "part", "nights", "phone", "note"].forEach(function (k) { v[k] = E[k].value; });
      try { sessionStorage.setItem(DRAFT, JSON.stringify(v)); } catch (e) { /* blocked: they fill it in again */ }
    };
    try {
      var old = JSON.parse(sessionStorage.getItem(DRAFT));
      sessionStorage.removeItem(DRAFT);
      if (old) {
        ["patient", "age", "day", "part", "nights", "phone", "note"].forEach(function (k) { E[k].value = old[k]; });
        choose(old.hospital);
        kinds.forEach(function (k) { k.checked = k.value === old.kind; });
        E.whatsapp.checked = old.whatsapp;
        E.other.checked = old.other;
        wanted = old.slot;
        done = old.done;
      }
    } catch (e) { /* blocked or damaged: start empty */ }
    show();
    SS.me.then(function (u) { user = u; show(); });

    submit(form, "bookings", function (e) {
      return { hospital: +e.hospital.value.slice(1), kind: kind(), patient: e.patient.value, age: e.age.value, phone: e.phone.value, whatsapp: e.whatsapp.checked, day: e.day.value, part: e.part.value, nights: +e.nights.value, note: e.note.value, slot: $("slotField").hidden || e.other.checked ? 0 : slot() };
    }, function (r) {
      $("bookGrid").hidden = true;
      $("bookedTitle").textContent = r.booked ? "Your visit is booked" : "Request sent";
      $("bookedTime").hidden = !r.booked;
      $("bookedWait").hidden = !!r.booked;
      if (r.booked) $("bookedTime").innerHTML = "<strong>" + esc(nice(r.booked.day) + " at " + clock(r.booked.time)) + "</strong>, on the hospital's clock, at " + esc(chosen().p.name) + '. You can see or cancel it in <a href="bookings.html">My bookings</a>. If you can\'t come, please cancel, so someone else can have the time.';
      var at = chosen().p;
      $("bookedWhere").hidden = false;
      $("bookedWhere").innerHTML = "<strong>" + esc(at.name) + "</strong><br>" + (at.address ? esc(at.address) + ", " : "") + place(at) + "<br>" + SS.tel(at.phone);
      $("booked").hidden = false;
      $("bookedUrgent").hidden = !r.urgent;
      $("bookedUrgent").textContent = r.urgent || "";
      $("bookedTitle").focus();
      SS.get("alerts").then(function (a) {
        $("bookedAlerts").textContent = !a.available ? "We don't send alerts yet." : a.on ? "We'll email you when there's news." : "You can also turn on email alerts there.";
      }).catch(function () { /* the page still says where to look */ });
    }, function (err) { if (err.field === "slotDay") loadTimes(chosen().p.id); });
    var sendOnline = form.onsubmit;
    form.onsubmit = function (e) {
      var x = chosen(), c = x.c, err = form.querySelector(".error"), nightsOk = /^\d+$/.test(E.nights.value) && +E.nights.value >= 1 && +E.nights.value <= 30;
      var wrong = !x.p && !c ? ["hospital", "Choose a hospital."] : !kind() ? ["kind", "Choose what you need."] : x.p && !$("slotField").hidden && !E.other.checked && !slot() ? ["slotDay", "Choose an open time, or tick “None of these suit me”."] : null;
      if (!wrong && c) {
        wrong = kind() === "room" && !nightsOk ? ["nights", "Enter 1 to 30 nights."] : E.patient.value.trim().length < 2 ? ["patient", "Enter the patient's name."] : !E.age.value ? ["age", "Choose the patient's age group."] :
          !E.day.value || !E.day.validity.valid ? ["day", "Choose a date within the next year."] : E.phone.value.replace(/\D/g, "").length < 7 ? ["phone", "Enter a phone number the hospital can call."] : null;
      }
      if (x.p && !wrong) { sendOnline(e); return; }
      e.preventDefault();
      form.querySelectorAll("[aria-invalid]").forEach(function (i) { i.removeAttribute("aria-invalid"); });
      err.textContent = wrong ? wrong[1] : "";
      if (wrong) {
        var i = wrong[0] === "kind" ? form.querySelector("[name=kind]:not(:disabled)") : E[wrong[0]];
        if (wrong[0] !== "kind") i.setAttribute("aria-invalid", "true");
        i.focus();
        return;
      }
      write(c);
    };

    // A listed hospital: writes the request for the person to send themselves.
    function write(c) {
      var n = +E.nights.value, note = E.note.value.trim();
      $("readyHow").innerHTML = "Call <strong>" + esc(c.name) + "</strong> (" + esc(c.org) + ") on " + SS.tel(c.phone) + " and read this out. Or copy it into the appointment or contact form on the hospital's website, if it has one.";
      $("readyLinks").innerHTML = out(c.url, "Hospital website");
      $("readyText").value = "Hello,\n\nI'd like to ask for " + { checkup: "a checkup appointment", urgent: "an urgent visit", room: "a hospital room for " + n + (n === 1 ? " night" : " nights") }[kind()] + ". The visit is about autism.\n\nPatient: " + E.patient.value.trim() + "\nAge group: " + AGE[E.age.value] +
        "\nPreferred date: " + nice(E.day.value) + ", " + PART[E.part.value] + "\nPhone: " + E.phone.value.trim() + (note ? "\nPlease note: " + note : "") + "\n\nWhat is your first available date? Do I need a referral, and what will it cost?\n\nThank you.";
      $("readyUrgent").hidden = kind() !== "urgent";
      $("readyUrgent").textContent = "Because this is urgent, please call instead of writing. If life is at risk, call an ambulance.";
      $("readyMsg").textContent = "";
      $("bookGrid").hidden = true;
      $("ready").hidden = false;
      $("readyTitle").focus();
    }
    $("readyCopy").onclick = function () {
      var t = $("readyText"), copied = function () { $("readyMsg").textContent = "Copied."; };
      Promise.resolve().then(function () { return navigator.clipboard.writeText(t.value); }).then(copied, function () { t.select(); $("readyMsg").textContent = "Press Ctrl+C to copy the selected text."; });
    };
    $("readyBack").onclick = function () { $("ready").hidden = true; $("bookGrid").hidden = false; $("formHead").focus(); };

    // ---------- The helper ----------
    var log = $("helpLog"), text = $("helpText"), send = $("helpSend"), asked = "", busy = false;
    var talk = [{ text: "Tell me what you need in your own words, and I'll fill in the form.", ask: "For example: “A checkup for my 6-year-old daughter next Tuesday morning.”" }];
    function draw() {
      log.innerHTML = talk.map(function (m, i) {
        if (m.you) return '<div class="msg you"><p class="who">You</p><p>' + lines(m.you) + "</p></div>";
        return '<div class="msg bot"><p class="who">' + (m.ai ? "Booking helper (AI)" : "Booking helper") + "</p>" + (m.urgent ? '<p class="note urgent">' + esc(m.urgent).replace(/\b(800-222-1222|911|988)\b/g, '<a href="tel:$1">$1</a>') + "</p>" : "") +
          (m.filled ? "<p><strong>Filled in:</strong> " + esc(m.filled) + "</p>" : "") + (m.text ? "<p>" + esc(m.text) + "</p>" : "") + (m.ask ? "<p>" + esc(m.ask) + "</p>" : "") + (m.error ? '<p class="error">' + esc(m.error) + "</p>" : "") +
          (i === talk.length - 1 && m.choices && m.choices.length ? '<div class="ideas">' + m.choices.map(function (c, n) { return '<button type="button" class="save" data-choice="' + n + '">' + esc(c[1]) + "</button>"; }).join("") + "</div>" : "") +
          (i === talk.length - 1 && m.end ? '<p><button type="button" class="btn" id="helpEnd">Check the form</button></p>' : "") + "</div>";
      }).join("") + (busy ? '<p class="small">Reading…</p>' : "");
      var last = log.querySelectorAll(".msg");
      log.scrollTop = last.length > 1 ? last[last.length - 1].offsetTop - 60 : 0;
    }
    function fill(set) {
      var said = [], mark = function (el) { el.classList.add("filled"); };
      if (set.hospital) { choose(set.hospital); mark(pick); said.push(pick.selectedOptions[0].textContent); }
      if (set.kind) { kinds.forEach(function (k) { k.checked = k.value === set.kind; }); said.push(KIND[set.kind]); }
      if (set.nights) { E.nights.value = set.nights; mark(E.nights); said.push(set.nights + (set.nights === 1 ? " night" : " nights")); done.nights = true; }
      ["patient", "age", "day", "part", "phone"].forEach(function (k) {
        if (!set[k]) return;
        E[k].value = set[k];
        mark(E[k]);
        said.push(k === "age" ? AGE[set[k]] : k === "day" ? nice(set[k]) : k === "part" ? PART[set[k]] : set[k]);
      });
      if (set.day && times().some(function (s) { return s.day === set.day; })) { show(); E.slotDay.value = set.day; }
      if (set.slot) {
        E.other.checked = set.slot === "other";
        if (set.slot !== "other") {
          wanted = set.slot;
          var s = times().filter(function (x) { return x.id === wanted; })[0];
          if (s) said.push(nice(s.day) + " at " + clock(s.time)); else if (chosen().p) loadTimes(chosen().p.id);
        }
      }
      if ("part" in set) done.part = true;
      if ("note" in set) {
        done.note = true;
        if (set.note && E.note.value.indexOf(set.note) < 0) { E.note.value = (E.note.value.trim() + " " + set.note).trim().slice(0, 500); mark(E.note); said.push("your note"); }
      }
      show();
      return said.join(" · ");
    }
    function has() {
      return { hospital: pick.value, kind: kind(), nights: !!done.nights, patient: E.patient.value.trim().length > 1, age: !!E.age.value, day: E.day.value, part: done.part || E.part.value !== "any" ? E.part.value : "", slot: !times().length ? "" : E.other.checked ? "other" : slot() ? "time" : "", phone: !!E.phone.value.trim(), note: !!done.note || !!E.note.value.trim() };
    }
    function hear(r) {
      var filled = fill(r.set), end = !r.next;
      asked = r.next;
      talk.push({ ai: r.source === "ai", urgent: r.urgent, filled: filled, text: r.say, ask: end ? "That's everything I need. Please check the form, then press “" + ($("needSignIn").hidden ? $("sendBooking") : $("signInBook")).textContent + "”." : r.ask, choices: r.choices, end: end });
    }
    function tell(q, choice) {
      q = q.trim();
      if (!q || busy) return;
      talk.push({ you: q });
      text.value = "";
      busy = true;
      send.disabled = true;
      draw();
      SS.post("bookings/assist", { text: q, choice: choice || "", asked: asked, today: iso(), has: has() }).then(hear, function (e) { talk.push({ error: e.message + " You can still fill in the form yourself." }); }).then(function () { busy = false; send.disabled = false; draw(); });
    }
    $("helpForm").onsubmit = function (e) { e.preventDefault(); tell(text.value); };
    text.onkeydown = function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); tell(text.value); } };
    log.onclick = function (e) {
      if (e.target.id === "helpEnd") { $("formHead").focus(); return; }
      var b = e.target.closest("[data-choice]"), m = talk[talk.length - 1];
      if (!b || busy) return;
      tell(m.choices[b.dataset.choice][1], m.choices[b.dataset.choice][0]);
      text.focus();
    };
    draw();
  });

  // ---------- My bookings ----------
  var mine = $("myBookings");
  if (mine) signedIn("bookings", function () {
    var msg = $("bookMsg");
    var prescription = function (b, open) {
      if (open) return b.whatsapp ? "On WhatsApp, after you've seen the doctor" : "Ask the hospital at your visit";
      if (b.status !== "visited") return "";
      return !b.whatsapp ? "Ask the hospital" : b.sentAt ? "The hospital marked it as sent to your WhatsApp" : "The hospital can now send it to your WhatsApp";
    };
    var load = function () {
      return SS.get("bookings").then(function (d) {
        mine.innerHTML = d.bookings.map(function (b) {
          var open = b.status === "requested" || b.status === "confirmed", rx = prescription(b, open);
          return '<article class="panel booking"><div class="bhead"><h2>' + esc(b.hospital) + "</h2>" + badge(b) + "</div><dl>" + row("Service", KIND[b.kind] + nights(b)) +
            row(b.time ? "Date and time" : "Date you asked for", esc(when(b))) + row("Patient", esc(b.patient)) + (b.doctor ? row("Doctor", esc(b.doctor)) : "") + (rx ? row("Prescription", rx) : "") + (b.reply ? row("Hospital's message", lines(b.reply)) : "") +
            (b.updates.length ? row("Updates", updates(b)) : "") + (b.address ? row("Address", esc(b.address) + "<br>" + map(b.hospital + " " + b.address)) : "") + (b.hours ? row("Opening hours", esc(b.hours)) : "") + (b.arrive ? row("Before you come", lines(b.arrive)) : "") +
            row("Hospital phone", SS.tel(b.hospitalPhone)) + '</dl><p class="acts"><button type="button" class="save" data-id="' + b.id + '" data-do="' + (open ? "cancel" : "remove") + '">' + (open ? "Cancel booking" : "Remove from list") + "</button></p></article>";
        }).join("");
        $("noBookings").hidden = d.bookings.length > 0;
      });
    };
    mine.onclick = function (e) {
      var b = e.target.closest("[data-do]");
      if (!b || !sure(b, b.dataset.do === "cancel" ? "Yes, cancel it" : "Yes, remove it")) return;
      b.disabled = true;
      SS.post("bookings/" + b.dataset.do, { id: +b.dataset.id }).then(load).then(function () { say(msg, b.dataset.do === "cancel" ? "Booking cancelled." : "Removed from your list."); msg.focus(); })
        .catch(function (err) { b.disabled = false; say(msg, err.message, true); msg.focus(); });
    };
    load().catch(function (err) { say(msg, err.message, true); });
  });

  // ---------- Chat history ----------
  var past = $("chats");
  if (past) signedIn("history", function () {
    var all = $("allChats"), msg = $("chatMsg");
    var load = function () {
      return SS.get("chats").then(function (d) {
        past.innerHTML = d.chats.map(function (c) {
          return '<li><a href="ask.html#chat=' + c.id + '">' + esc(c.title) + '</a><span class="small">' + new Date(c.updatedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) +
            '</span><button type="button" class="linkbtn" data-chat="' + c.id + '" aria-label="' + esc("Delete chat: " + c.title) + '">Delete</button></li>';
        }).join("");
        $("noChats").hidden = d.chats.length > 0;
        all.hidden = d.chats.length < 2;
        all.dataset.sure = "";
        all.textContent = "Delete all chats";
      });
    };
    var del = function (body, text) {
      SS.post("chats/delete", body).then(load).then(function () { say(msg, text); msg.focus(); }).catch(function (err) { say(msg, err.message, true); });
    };
    past.onclick = function (e) {
      var b = e.target.closest("[data-chat]");
      if (!b) return;
      b.removeAttribute("aria-label");
      if (sure(b, "Yes, delete")) del({ id: +b.dataset.chat }, "Chat deleted.");
    };
    all.onclick = function () { if (sure(all, "Yes, delete every chat")) del({ all: true }, "All chats deleted."); };
    load().catch(function (err) { say(msg, err.message, true); });
  });

  // ---------- Hospital pages everyone can see ----------
  var pages = $("hospitalPages");
  if (pages) SS.get("hospitals").then(function (d) {
    pages.innerHTML = d.hospitals.map(function (x) {
      return '<article class="panel booking"><h2>' + esc(x.name) + "</h2><p>" + (x.address ? esc(x.address) + ", " : "") + place(x) + "</p>" + (x.about ? "<p>" + lines(x.about) + "</p>" : "") +
        "<dl>" + row("You can book", x.services.map(function (s) { return KIND[s]; }).join(", ")) + (x.open ? row("Open times", x.open + " you can book now") : "") + row("Phone", SS.tel(x.phone)) + row("Website", out(x.website, x.website.replace(/^https:\/\/|\/$/g, ""))) +
        '</dl><p class="acts"><a class="btn" href="book.html#hospital=' + x.id + '">Book an appointment</a></p></article>';
    }).join("");
    $("noPages").hidden = d.hospitals.length > 0;
  }).catch(function () { $("noPages").hidden = false; });

  // ---------- For hospital staff ----------
  var edit = $("hospitalForm");
  if (edit) SS.me.then(function (user) {
    if (location.protocol === "file:") { signedIn("myhospital"); return; }
    var E = edit.elements, list = $("requests"), note = $("pageStatus"), msg = $("requestMsg"), remove = $("removePage");
    E.country.innerHTML = '<option value="">Choose a country</option>' + WORLD.map(function (c) { return '<option value="' + c[0] + '">' + esc(c[1]) + "</option>"; }).join("");
    var read = function (e) {
      return { name: e.name.value, address: e.address.value, city: e.city.value, region: e.region.value, country: e.country.value, phone: e.phone.value, website: e.website.value, about: e.about.value, hours: e.hours.value, arrive: e.arrive.value, allowed: e.allowed.checked,
        services: Array.from(edit.querySelectorAll("[name=services]:checked")).map(function (s) { return s.value; }) };
    };
    // Not signed in: one form makes the account and registers the hospital.
    if (!user) {
      $("welcome").hidden = $("newAccount").hidden = $("detailArea").hidden = false;
      submit(edit, "signup", function (e) { return { email: e.email.value, password: e.password.value, age13: e.allowed.checked, hospital: read(e) }; }, function () { location.reload(); });
      return;
    }
    var tabs = $("tabs"), tab = "requestArea", page = null, all = [], show = "requested", seen = "";
    var open = function (id) {
      tab = id;
      tabs.querySelectorAll("button").forEach(function (b) { $(b.dataset.tab).hidden = b.dataset.tab !== id; b.setAttribute("aria-pressed", b.dataset.tab === id); });
    };
    tabs.onclick = function (e) { if (e.target.dataset.tab) open(e.target.dataset.tab); };
    var status = function (h) {
      page = h;
      note.hidden = remove.hidden = tabs.hidden = !h;
      $("allowedField").hidden = !!h;
      $("staffTitle").textContent = h ? h.name : "For hospitals";
      $("formTitle").textContent = h ? "Hospital details" : "Register your hospital";
      $("savePage").textContent = h ? "Save details" : "Register hospital";
      tabs.querySelector("[data-tab=slotArea]").hidden = !h || h.services.indexOf("checkup") < 0;
      open(!h || tab === "slotArea" && h.services.indexOf("checkup") < 0 ? "detailArea" : tab);
      if (h) note.textContent = h.status === "approved" ? "Your hospital is on the site, and patients can book it." : h.status === "hidden" ? "Your hospital isn't shown on the site." + (h.note ? " The site's owner says: " + h.note : " Contact the site's owner.") : "Your hospital is waiting to be checked by the site's owner. New patients can't see it yet.";
    };
    var fill = function (h) {
      ["name", "address", "city", "region", "country", "phone", "website", "about", "hours", "arrive"].forEach(function (k) { E[k].value = h[k]; });
      edit.querySelectorAll("[name=services]").forEach(function (s) { s.checked = h.services.indexOf(s.value) > -1; });
    };
    var button = function (act, text, cls) { return '<button class="' + (cls || "btn") + '" type="button" data-do="' + act + '">' + text + "</button>"; };
    var actions = function (b) {
      var f = "r" + b.id, on = b.status === "confirmed";
      if (on || b.status === "requested") {
        return '<form class="reply" data-id="' + b.id + '"><div class="filters"><div class="field"><label for="' + f + 'd">Date</label><input id="' + f + 'd" name="day" type="date" value="' + b.day + '"></div>' +
          '<div class="field"><label for="' + f + 't">Time</label><input id="' + f + 't" name="time" type="time" value="' + b.time + '"></div>' +
          '<div class="field"><label for="' + f + 'w">Doctor <span class="opt">(optional)</span></label><input id="' + f + 'w" name="doctor" type="text" maxlength="120" value="' + esc(b.doctor) + '"></div></div>' +
          '<div class="field wide"><label for="' + f + 'm">Message to the patient <span class="opt">(optional)</span></label><textarea id="' + f + 'm" name="reply" rows="2" maxlength="400">' + esc(b.reply) + '</textarea></div><p class="acts">' +
          button("confirm", on ? "Save changes" : "Accept appointment", on ? "btn alt" : "") + (on ? button("visited", "Patient has seen the doctor") : "") + button("decline", on ? "Cancel this booking" : "Decline", "linkbtn") + "</p></form>";
      }
      if (b.send) {
        return '<div class="reply" data-id="' + b.id + '"><p>Check the name and number. WhatsApp opens with a message ready. Attach the prescription there and send it. The file never passes through this site.</p><p class="acts"><a class="btn" href="' + esc(b.send) +
          '" target="_blank" rel="noopener noreferrer">Open WhatsApp</a>' + (b.sentAt ? "<strong>Marked as sent</strong>" : button("sent", "Mark as sent", "btn alt")) + "</p></div>";
      }
      return b.status === "visited" ? "<p>This patient didn't ask for WhatsApp. Give them any prescription in person.</p>" : "";
    };
    // Messages about a booking, such as a room number or what to bring
    var contact = function (b) {
      if (b.status === "declined" || b.status === "cancelled") return "";
      return '<details class="contact"><summary>Send the patient an update</summary><form class="reply" data-id="' + b.id + '"><div class="field wide"><label for="r' + b.id + 'x">Update</label><textarea id="r' + b.id + 'x" name="text" rows="3" maxlength="600"></textarea><p class="small">For example, the room number or what to bring. Don\'t write test results or medicine details here.</p></div><p class="acts">' + button("message", "Send update") + "</p></form></details>";
    };
    var card = function (b) {
      return '<article class="panel booking"><div class="bhead"><h3>' + esc(b.patient) + "</h3>" + (b.status === "requested" ? '<p class="badge requested">Waiting for your reply</p>' : badge(b)) + "</div><dl>" + row("Service", KIND[b.kind] + nights(b)) + row(b.time ? "Date and time" : "Date asked for", esc(when(b))) +
        row("Age group", AGE[b.age]) + row("Phone", SS.tel(b.phone)) + row("Prescription", b.whatsapp ? "On WhatsApp, after the visit" : "In person") + (b.note ? row("Note", lines(b.note)) : "") + (b.updates.length ? row("Updates you sent", updates(b)) : "") + "</dl>" + actions(b) + contact(b) + '<p class="error" role="alert"></p></article>';
    };
    var GROUPS = [["requested", "New", "No new requests."], ["confirmed", "Accepted", "No accepted appointments."], ["past", "Past and cancelled", "Nothing here yet."]];
    var group = function (b) { return b.status === "requested" || b.status === "confirmed" ? b.status : "past"; };
    var state = function (requests) { return JSON.stringify(requests.map(function (b) { return [b.id, b.status, b.day, b.time, b.updates.length, b.sentAt]; })); };
    var draw = function () {
      var rows = all.filter(function (b) { return group(b) === show; });
      // New: urgent first, then the longest wait. Accepted: the next visit first. Past: prescriptions still to send, then the newest.
      rows.sort(show === "requested" ? function (a, b) { return (b.kind === "urgent") - (a.kind === "urgent") || a.id - b.id; } :
        show === "confirmed" ? function (a, b) { return a.day + a.time < b.day + b.time ? -1 : 1; } :
        function (a, b) { return !!(b.send && !b.sentAt) - !!(a.send && !a.sentAt) || b.id - a.id; });
      $("filters").innerHTML = GROUPS.map(function (g) {
        return '<button type="button" class="save" data-show-group="' + g[0] + '" aria-pressed="' + (g[0] === show) + '">' + g[1] + " (" + all.filter(function (b) { return group(b) === g[0]; }).length + ")</button>";
      }).join("");
      list.innerHTML = rows.map(card).join("");
      $("noRequests").hidden = rows.length > 0;
      $("noRequests").textContent = GROUPS.filter(function (g) { return g[0] === show; })[0][2];
    };
    $("filters").onclick = function (e) {
      var b = e.target.closest("[data-show-group]");
      if (!b) return;
      show = b.dataset.showGroup;
      msg.hidden = true;
      draw();
      $("filters").querySelector("[aria-pressed=true]").focus();
    };
    var load = function () {
      return SS.get("hospital").then(function (d) {
        all = d.requests;
        seen = state(all);
        $("fresh").hidden = true;
        status(d.hospital);
        draw();
        drawSlots(d.slots);
        return d.hospital;
      });
    };
    // Looks for news every minute. It only says so: drawing the list again would lose a half-typed message.
    setInterval(function () {
      if (page && !document.hidden) SS.get("hospital").then(function (d) { if (state(d.requests) !== seen) $("fresh").hidden = false; }).catch(function () { /* tries again in a minute */ });
    }, 60000);
    $("freshShow").onclick = function () { load().then(function () { $("filters").querySelector("[aria-pressed=true]").focus(); }); };
    // Open times
    var slotForm = $("slotForm"), slotBox = $("slotList"), slotMsg = $("slotMsg"), zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    $("slotZone").textContent = "These use this computer's time zone: " + zone.replace(/_/g, " ") + ". Patients see the same clock times.";
    slotForm.elements.from.value = iso(1);
    slotForm.elements.to.value = iso(7);
    ["from", "to"].forEach(function (k) { slotForm.elements[k].min = iso(); slotForm.elements[k].max = iso(365); });
    function drawSlots(open) {
      var byDay = {};
      open.forEach(function (s) { (byDay[s.day] = byDay[s.day] || []).push(s); });
      slotBox.innerHTML = Object.keys(byDay).map(function (d) {
        return '<div class="slotday"><h3>' + esc(nice(d)) + '</h3><div class="acts">' + byDay[d].map(function (s) {
          return '<button type="button" class="save" data-slot="' + s.id + '" aria-label="' + esc("Remove " + clock(s.time) + " on " + nice(d)) + '">' + clock(s.time) + ' <span aria-hidden="true">×</span></button>';
        }).join("") + '<button type="button" class="linkbtn" data-day="' + d + '" aria-label="' + esc("Remove all open times on " + nice(d)) + '">Remove day</button></div></div>';
      }).join("");
      $("noSlots").hidden = open.length > 0;
    }
    submit(slotForm, "slots", function (e) {
      return { from: e.from.value, to: e.to.value, start: e.start.value, end: e.end.value, minutes: +e.minutes.value, zone: zone, days: Array.from(slotForm.querySelectorAll("[name=days]:checked")).map(function (x) { return +x.value; }) };
    }, function (r) {
      drawSlots(r.slots);
      say(slotMsg, r.added ? r.added + (r.added === 1 ? " open time added." : " open times added.") : "You already had those times.");
      slotMsg.focus();
    });
    slotBox.onclick = function (e) {
      var b = e.target.closest("[data-slot], [data-day]");
      if (!b || b.disabled) return;
      b.disabled = true;
      SS.post("slots/remove", b.dataset.day ? { day: b.dataset.day } : { id: +b.dataset.slot }).then(function (r) { drawSlots(r.slots); say(slotMsg, "Removed."); slotMsg.focus(); })
        .catch(function (x) { b.disabled = false; say(slotMsg, x.message, true); });
    };
    list.onsubmit = function (e) { e.preventDefault(); };
    list.onclick = function (e) {
      var b = e.target.closest("[data-do]");
      if (!b) return;
      var act = b.dataset.do, box = b.closest(".reply"), name = b.closest("article").querySelector("h3").textContent, err = b.closest("article").querySelector(".error"), body = { id: +box.dataset.id, action: act };
      err.textContent = "";
      if (act === "decline" && !sure(b, "Yes, I'm sure") || act === "visited" && !sure(b, "Yes, the visit is done")) return;
      if (act === "confirm" || act === "decline") ["day", "time", "doctor", "reply"].forEach(function (k) { body[k] = box.elements[k].value; });
      if (act === "message") body.text = box.elements.text.value;
      b.disabled = true;
      SS.post("request", body).then(function () { if (act === "visited") show = "past"; return load(); }).then(function () {
        say(msg, name + ": " + { confirm: "accepted. The patient can see the date, time and your details in My bookings.", decline: "declined. The patient can see this in My bookings.", visited: "visit done. If they asked for it, you can now send the prescription.", sent: "prescription marked as sent.", message: "update sent. The patient can read it in My bookings." }[act]);
        msg.focus();
      }).catch(function (x) { b.disabled = false; err.textContent = x.message; });
    };
    submit(edit, "hospital", read, function (d) { load(); fill(d.hospital); status(d.hospital); note.focus(); });
    remove.onclick = function () {
      if (!sure(remove, "Yes, remove the hospital")) return;
      SS.post("hospital/remove", {}).then(function () { location.reload(); }).catch(function (err) { edit.querySelector(".error").textContent = err.message; });
    };
    load().then(function (h) { if (h) fill(h); }).catch(function (err) { edit.querySelector(".error").textContent = err.message; });
  });

  // ---------- For the site's owner: checking hospitals. The server refuses everyone else. ----------
  var area = $("ownerArea");
  if (area) signedIn("owner", function () {
    var list = $("ownerList"), msg = $("ownerMsg"), all = [], show = "pending";
    var GROUPS = [["pending", "Waiting", "No hospitals are waiting for you."], ["approved", "On the site", "No hospitals are on the site yet."], ["hidden", "Not shown", "You haven't hidden any hospitals."]];
    var LABEL = { name: "Name", address: "Address", city: "City", region: "State or region", country: "Country", phone: "Phone", website: "Website", about: "Description" };
    var value = function (k, v) { return !v ? "(empty)" : k === "country" ? esc(nation(v)) : lines(v); };
    var card = function (h) {
      var f = "o" + h.id, was = Object.keys(h.was), on = h.status === "approved";
      return '<article class="panel booking"><div class="bhead"><h2>' + esc(h.name) + '</h2><p class="badge ' + (on ? "confirmed" : h.status === "pending" ? "requested" : "") + '">' + { pending: was.length ? "Details changed" : "New", approved: "On the site", hidden: "Not shown" }[h.status] + "</p></div>" +
        (was.length ? '<div class="note"><p><strong>Changed since you approved it</strong></p>' + was.map(function (k) { return "<p>" + LABEL[k] + " was: " + value(k, h.was[k]) + "</p>"; }).join("") + "</div>" : "") +
        "<dl>" + row("Address", (h.address ? esc(h.address) + ", " : "") + place(h)) + row("Phone they gave", esc(h.phone)) + row("Website they gave", out(h.website, h.website.replace(/^https:\/\/|\/$/g, ""))) + row("Description", value("about", h.about)) +
        row("Patients can book", h.services.map(function (s) { return KIND[s]; }).join(", ")) + row("Registered by", esc(h.email)) + row("Registered on", stamp(h.createdAt)) + row("Open bookings", h.bookings) + (h.status === "hidden" && h.note ? row("You told them", lines(h.note)) : "") +
        '</dl><form class="reply" data-id="' + h.id + '">' + (on ? "" : "<p>" + out("https://www.google.com/search?q=" + encodeURIComponent(h.name + " " + h.city + " " + nation(h.country) + " official website"), "Search for its official website") + '</p><label class="tick"><input type="checkbox" name="called"><span>I called the hospital on its official number, and it agreed.</span></label><p class="acts"><button type="button" class="btn" data-do="approve">Approve</button></p>') +
        (h.status === "hidden" ? "" : '<details class="contact"><summary>' + (on ? "Take it off the site" : "Don't approve it") + '</summary><div class="field wide"><label for="' + f + 'n">Message to the hospital <span class="opt">(optional)</span></label><textarea id="' + f + 'n" name="note" rows="2" maxlength="400"></textarea></div>' +
          (on && h.bookings ? "<p>It has " + h.bookings + (h.bookings === 1 ? " open booking" : " open bookings") + ". Those stay, and the hospital can still answer them. Nobody can make a new one.</p>" : "") + '<p class="acts"><button type="button" class="btn alt" data-do="hide">' + (on ? "Take it off the site" : "Don't approve") + "</button></p></details>") +
        '<p class="error" role="alert"></p></form></article>';
    };
    var draw = function (d) {
      if (d) all = d.hospitals;
      var rows = all.filter(function (h) { return h.status === show; });
      $("ownerFilters").innerHTML = GROUPS.map(function (g) {
        return '<button type="button" class="save" data-show-group="' + g[0] + '" aria-pressed="' + (g[0] === show) + '">' + g[1] + " (" + all.filter(function (h) { return h.status === g[0]; }).length + ")</button>";
      }).join("");
      list.innerHTML = rows.map(card).join("");
      $("ownerNone").hidden = rows.length > 0;
      $("ownerNone").textContent = GROUPS.filter(function (g) { return g[0] === show; })[0][2];
    };
    $("ownerFilters").onclick = function (e) {
      var b = e.target.closest("[data-show-group]");
      if (!b) return;
      show = b.dataset.showGroup;
      msg.hidden = true;
      draw();
      $("ownerFilters").querySelector("[aria-pressed=true]").focus();
    };
    list.onsubmit = function (e) { e.preventDefault(); };
    list.onclick = function (e) {
      var b = e.target.closest("[data-do]");
      if (!b) return;
      var f = b.closest("form"), act = b.dataset.do, err = f.querySelector(".error"), h = all.filter(function (x) { return x.id === +f.dataset.id; })[0];
      err.textContent = "";
      if (act === "hide" && !sure(b, "Yes, I'm sure")) return;
      b.disabled = true;
      SS.post("owner", { id: h.id, action: act, version: h.version, called: act === "approve" && f.elements.called.checked, note: act === "hide" ? f.elements.note.value : "" }).then(function (d) {
        draw(d);
        say(msg, h.name + (act === "approve" ? " is now on the site. Patients can book it." : " isn't shown on the site."));
        msg.focus();
      }).catch(function (x) { b.disabled = false; err.textContent = x.message; });
    };
    SS.get("owner").then(function (d) { area.hidden = false; draw(d); }).catch(function (e) { $("ownerNo").hidden = false; if (e.status !== 403) say($("ownerNo"), e.message, true); });
  });
})();
