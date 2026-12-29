// Shared header, footer and page renderers.
(function () {
  "use strict";
  var PAGES = [
    ["health.html", "Health diary"], ["food.html", "Food and reminders"], ["treatments.html", "Treatments"],
    ["care.html", "Find care"], ["parents.html", "Parents"], ["achievements.html", "Achievements"], ["ask.html", "Ask"], ["about.html", "About"]
  ];
  // The three-dot menu
  var MORE = [
    ["treatments.html#benefits", "US benefits and healthcare"], ["achievements.html#careers", "Careers and future support"], ["future.html", "Guardianship and planning"],
    ["book.html", "Book a hospital visit"], ["bookings.html", "My bookings"], ["history.html", "Chat history"],
    ["hospitals.html", "Registered hospitals"], ["myhospital.html", "For hospitals"], ["emergency.html", "Emergency help"]
  ];
  var here = location.pathname.split("/").pop() || "index.html";

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function list(a) { return "<ul>" + a.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>"; }
  function tel(p) { return '<a class="phone" href="tel:' + (p.charAt(0) === "+" ? "+" : "+1") + p.replace(/ ext\. /, ",").replace(/[^\d,]/g, "") + '">' + esc(p) + "</a>"; }
  function hash() {
    var o = {};
    location.hash.slice(1).split("&").forEach(function (p) { var i = p.split("="); o[i[0]] = decodeURIComponent(i[1] || ""); });
    return o;
  }
  window.SS = { esc: esc, list: list, tel: tel, hash: hash };

  function links(pages) {
    return pages.map(function (p) { return '<a href="' + p[0] + '"' + (p[0] === here ? ' aria-current="page"' : "") + ">" + p[1] + "</a>"; }).join("");
  }
  var header = document.getElementById("top");
  if (header) {
    header.className = "top";
    header.innerHTML = '<div class="wrap"><a class="logo" href="index.html"><svg viewBox="0 0 32 32" aria-hidden="true">' +
      '<g fill="none" stroke-width="4" stroke-linecap="round"><path stroke="var(--a1)" d="M16 3v7"/><path stroke="var(--a3)" d="M27.3 9.5l-6 3.5"/><path stroke="var(--a5)" d="M27.3 22.5l-6-3.5"/><path stroke="var(--a7)" d="M16 29v-7"/><path stroke="var(--a8)" d="M4.700 22.500l6-3.500"/><path stroke="var(--a9)" d="M4.700 9.500l6 3.500"/></g></svg>NeuroShine</a>' +
      '<nav class="nav" aria-label="Main">' + links(PAGES) + '</nav><div class="tools"><a class="signin" id="signin" href="login.html" hidden></a>' +
      '<button type="button" class="dots" id="dots" aria-expanded="false" aria-controls="more" aria-label="More services"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="19" r="2.2"/></svg></button>' +
      '<nav class="more" id="more" aria-label="More services" hidden>' + links(MORE) + "</nav></div></div>";
    var dots = document.getElementById("dots"), more = document.getElementById("more"), tools = dots.parentNode;
    var menu = function (on) { more.hidden = !on; dots.setAttribute("aria-expanded", on); };
    dots.onclick = function () { menu(more.hidden); };
    tools.addEventListener("keydown", function (e) { if (e.key === "Escape" && !more.hidden) { menu(false); dots.focus(); } });
    tools.addEventListener("focusout", function (e) { if (e.relatedTarget && !tools.contains(e.relatedTarget)) menu(false); });
    document.addEventListener("click", function (e) { if (!tools.contains(e.target)) menu(false); });
  }
  // The moving picture behind each page's title. It stays still for people who ask their device for less motion.
  var band = document.querySelector(".band"), lessMotion = matchMedia("(prefers-reduced-motion: reduce)");
  function setMotion() { document.documentElement.classList.toggle("moving", !lessMotion.matches); }
  if (band && window.ART) {
    band.insertAdjacentHTML("beforeend", ART.scene(here));
    band.parentNode.insertAdjacentHTML("beforeend", ART.backdrop(here));
    setMotion();
    lessMotion.addEventListener("change", setMotion);
  }
  // Who is signed in, if anyone. The site works the same when there's no account server.
  SS.me = location.protocol === "file:" ? Promise.resolve(null) :
    fetch("/api/me").then(function (r) { return r.ok ? r.json() : {}; }).then(function (d) { return d.user || null; }).catch(function () { return null; });
  // Top right: sign in, or the account page once signed in.
  SS.me.then(function (u) {
    var a = document.getElementById("signin");
    if (!a) return;
    a.href = u ? "account.html" : "login.html";
    a.innerHTML = u ? "My account" : 'Sign in<span class="wide"> / Sign up</span>';
    if (here === "account.html" || here === "login.html" || here === "signup.html" || here === "forgot.html") a.setAttribute("aria-current", here === a.getAttribute("href") ? "page" : "true");
    a.hidden = false;
  });
  SS.me.then(function (u) { if (u && u.owner && more) more.insertAdjacentHTML("beforeend", links([["owner.html", "Check hospitals"]])); });
  var acct = document.getElementById("acct");
  if (acct) SS.me.then(function (u) {
    acct.innerHTML = u ? '<a href="account.html">See your saved hospitals</a>' : '<a href="login.html">Sign in</a> to save hospitals and find them again later.';
  });
  SS.get = function (route) {
    return fetch("/api/" + route).catch(function () { throw new Error("We couldn't reach the site. Check your connection and try again."); }).then(function (r) {
      return r.json().then(function (d) { if (r.ok) return d; var e = new Error(d.error); e.status = r.status; throw e; });
    });
  };
  SS.post = function (route, body) {
    if (location.protocol === "file:") return Promise.reject(new Error("Accounts need the NeuroShine server. Start it with “node server/server.js”, then open http://localhost:5178."));
    return fetch("/api/" + route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .catch(function () { throw new Error("We couldn't reach the site. Check your connection and try again."); })
      .then(function (r) {
        return r.json().catch(function () { throw new Error("Accounts aren't running on this server."); }).then(function (d) {
          if (r.ok) return d;
          var e = new Error(d.error); e.field = d.field; e.status = r.status; throw e;
        });
      });
  };

  // Hospital cards, with a Save button (Find care and account pages)
  var AGE = { child: "Children", teen: "Teens", adult: "Adults" };
  SS.saved = [];
  function where(c) {
    if (!c.country) return c.city + ", " + c.st;
    var parts = [c.city, c.st.replace(/ \(.*\)$/, ""), new Intl.DisplayNames(["en"], { type: "region" }).of(c.country)];
    return parts.filter(function (p, i) { return p && parts.indexOf(p) === i && p !== "Wilayah Persekutuan"; }).join(", ");
  }
  SS.card = function (c, inList) {
    var on = SS.saved.indexOf(c.id) > -1;
    return '<div class="center">' + ART.clinic(c.org, c.id, c.ages) + "<div><h3>" + esc(c.name) + "</h3><p>" + esc(c.org) + " · " + esc(where(c)) + '</p></div><p class="call">' + tel(c.phone) + '</p><div class="meta"><p><strong>Sees:</strong> ' +
      c.ages.map(function (a) { return AGE[a]; }).join(", ") + "</p>" + (c.offers.length ? "<p><strong>Offers:</strong> " + esc(c.offers.join(", ")) + "</p>" : "") + (c.note ? "<p>" + esc(c.note) + "</p>" : "") +
      '<p class="acts"><button type="button" class="save" data-save="' + c.id + (inList ? '" aria-label="Remove ' : '" aria-pressed="' + on + '" aria-label="Save ') + esc(c.name + ", " + c.org) + '">' + (inList ? "Remove" : on ? "Saved" : "Save") + '</button><a href="book.html#center=' + c.id + '" aria-label="' + esc("Book a visit at " + c.name) + '">Book a visit</a><a href="' + c.url +
      '" target="_blank" rel="noopener">Program website<span class="small"> (new tab)</span></a></p><p class="savemsg" role="status"></p></div></div>';
  };
  SS.loadSaved = function () {
    return SS.me.then(function (u) {
      return u ? fetch("/api/saved").then(function (r) { return r.ok ? r.json() : {}; }).then(function (d) { SS.saved = d.saved || []; }).catch(function () {}) : null;
    });
  };
  // signInLink(): where to sign in and come back to. after(id, on): optional, runs once saved or removed.
  SS.saveButtons = function (box, signInLink, after) {
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-save]");
      if (!b || b.disabled) return;
      var id = b.dataset.save, on = SS.saved.indexOf(id) < 0, msg = b.closest(".meta").querySelector(".savemsg");
      var ask = function () { msg.innerHTML = '<a href="' + esc(signInLink()) + '">Sign in or create an account</a> to save hospitals.'; };
      msg.textContent = "";
      b.disabled = true;
      SS.me.then(function (u) {
        if (!u) { b.disabled = false; ask(); return; }
        return SS.post("saved", { id: id, saved: on }).then(function () {
          SS.saved = SS.saved.filter(function (x) { return x !== id; }).concat(on ? id : []);
          b.disabled = false;
          if (after) { after(id, on); return; }
          b.setAttribute("aria-pressed", on);
          b.textContent = on ? "Saved" : "Save";
          if (on) msg.innerHTML = 'Saved to <a href="account.html">your account</a>.';
        });
      }).catch(function (err) { b.disabled = false; if (err.status === 401) ask(); else msg.textContent = err.message; });
    });
  };
  // Show or hide a typed password
  document.querySelectorAll("[data-show]").forEach(function (b) {
    b.onclick = function () {
      var i = document.getElementById(b.dataset.show), on = i.type === "password";
      i.type = on ? "text" : "password";
      b.textContent = on ? "Hide" : "Show";
      b.setAttribute("aria-label", on ? "Hide password" : "Show password");
    };
  });

  var footer = document.getElementById("foot");
  if (footer) footer.innerHTML = '<div class="wrap"><p class="crisis">In danger? Call 911. Thinking about suicide, or need to talk? Call or text <a href="tel:988">988</a>, any time.</p>' +
    '<p>NeuroShine gives general information. It does not diagnose, and it does not replace a doctor. <a href="about.html#site">Our sources and your privacy</a></p></div>';

  // Age line (home and ages pages)
  var line = document.getElementById("ageline");
  function drawLine(current) {
    line.innerHTML = AGES.map(function (a) {
      return '<li><a href="ages.html#' + a.id + '"' + (a.id === current ? ' aria-current="true"' : "") + ">" + a.short + "</a></li>";
    }).join("");
  }
  if (line) drawLine(null);

  // Ages page
  var agePanel = document.getElementById("agePanel");
  if (agePanel) {
    var showAge = function (focus) {
      var id = location.hash.slice(1);
      var a = AGES.filter(function (x) { return x.id === id; })[0] || AGES[0];
      drawLine(a.id);
      agePanel.innerHTML = '<h2 tabindex="-1">' + esc(a.label) + '</h2><p class="lead">' + esc(a.lead) + "</p>" +
        '<div class="cols gap"><div><h3>' + esc(a.signsTitle) + "</h3>" + (a.signsNote ? "<p>" + esc(a.signsNote) + "</p>" : "") + list(a.signs) + "</div>" +
        (a.most ? "<div><h3>What most children do by this age</h3>" + list(a.most) + "</div>" : "") +
        "<div><h3>What to do now</h3>" + list(a.doNow) + "</div><div><h3>Help that fits this age</h3>" + list(a.help) + "</div></div>" +
        '<div class="row"><a class="btn" href="care.html">Find care in your state</a><a class="btn alt" href="food.html">Food and reminders</a></div>';
      if (focus) agePanel.querySelector("h2").focus({ preventScroll: true });
    };
    addEventListener("hashchange", function () { showAge(true); });
    showAge(false);
  }

  // Care finder
  var care = document.getElementById("careResults");
  if (care) {
    var st = document.getElementById("state"), age = document.getElementById("age");
    var co = document.getElementById("country"), need = document.getElementById("need"), town = document.getElementById("town");
    // What someone can filter by. The words are looked for in each hospital's "offers".
    var NEEDS = [
      ["hospital", "Hospitals", /./, "children's hospital"], ["neuro", "Pediatric neurology", /neurology/i, "pediatric neurologist"], ["epilepsy", "Epilepsy and seizures", /epilepsy/i, "epilepsy specialist"],
      ["dev", "Developmental pediatrics", /diagnos|developmental/i, "developmental pediatrician"], ["eval", "Autism evaluation", /diagnos|evaluation|assessment/i, "autism evaluation"],
      ["speech", "Speech therapy", /speech/i, "speech therapist for children"], ["ot", "Occupational therapy", /occupational/i, "occupational therapy for children"],
      ["behavior", "Behavior therapy, CBT or counseling", /behavior|cbt|counsel|psychotherapy/i, "autism behavioral therapy"], ["meds", "Child psychiatry and medicines", /medication/i, "child psychiatrist"],
      ["feeding", "Feeding therapy", /feeding/i, "feeding therapy for children"], ["genetics", "Genetics", /genetic/i, "pediatric genetics clinic"],
      ["social", "Social skills or groups", /social/i, "autism social skills group"], ["jobs", "Job support", /job/i, "autism job support"],
      ["parent", "Parent training or support", /parent/i, "autism parent support group"], ["tele", "Telehealth (video visits)", /telehealth/i, "autism telehealth"]
    ];
    // What the nearby list calls each kind, for a child and for an adult. The rest have no such list, only a map search.
    var NEAR = { "": ["Hospitals"], hospital: ["Hospitals"], neuro: ["Pediatric neurologists", "Neurologists"], epilepsy: ["Epilepsy specialists"], dev: ["Developmental pediatricians", "Neuropsychologists"],
      eval: ["Developmental pediatricians", "Neuropsychologists"], meds: ["Child psychiatrists", "Psychiatrists"], speech: ["Speech therapists"], ot: ["Occupational therapists"], behavior: ["Behavior analysts (ABA)"], genetics: ["Genetics doctors"] };
    var names = function (n) { return age.value !== "adult" ? n[1] : n[0] === "neuro" ? "Neurology" : n[0] === "dev" ? "Developmental and memory testing" : n[0] === "meds" ? "Psychiatry and medicines" : n[1]; };
    var brain = function () { return need.value === "neuro" || need.value === "epilepsy"; };
    var wants = function () { return NEEDS.filter(function (n) { return n[0] === need.value; })[0]; };
    var suits = function (c) { var n = wants(); return (!age.value || c.ages.indexOf(age.value) > -1) && (!n || c.offers.some(function (o) { return n[2].test(o); })); };
    var NEURO = '<div class="note"><p><strong>Seeing a neurologist</strong></p><p>Many need a referral, so call the pediatrician first and say how often the seizures happen. Bring your <a href="health.html#doctor">health diary report</a> and a video of an episode if you have one.</p><p>For seizures that medicine doesn\'t control, ask for an epilepsy center: <a href="https://naec-epilepsy.org/" target="_blank" rel="noopener">National Association of Epilepsy Centers<span class="small"> (new tab)</span></a>. The Epilepsy Foundation helpline is ' + tel("800-332-1000") + ".</p></div>";
    var mapLink = function (what, place, text, alt) {
      return '<a class="btn' + (alt ? " alt" : "") + '" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(what + " " + place) + '">' + esc(text) + "</a>";
    };
    var opts = function (first, rows) {
      return '<option value="">' + first + "</option>" + rows.map(function (r) { return '<option value="' + esc(r[0]) + '">' + esc(r[1]) + "</option>"; }).join("");
    };
    var fillStates = function () {
      var us = co.value === "US", regions = WORLD.filter(function (c) { return c[0] === co.value; })[0][2];
      document.getElementById("stateLabel").textContent = us ? "State or territory" : "State, province or region";
      document.getElementById("stateField").hidden = !us && !regions.length;
      st.innerHTML = us ? opts("Choose a state or territory", STATES.map(function (s) { return [s.ab, s.name]; }))
        : opts("Anywhere in the country", regions.map(function (r) { return [r, r]; }));
    };
    co.innerHTML = WORLD.map(function (c) { return '<option value="' + c[0] + '">' + esc(c[1]) + "</option>"; }).join("");
    var h = hash();
    co.value = WORLD.some(function (c) { return c[0] === h.country; }) ? h.country : "US";
    fillStates();
    if (h.state && Array.from(st.options).some(function (o) { return o.value === h.state; })) st.value = h.state;
    if (["child", "teen", "adult"].indexOf(h.age) > -1) age.value = h.age;
    need.innerHTML = opts("Anything", NEEDS);
    if (NEEDS.some(function (n) { return n[0] === h.need; })) need.value = h.need;
    var card = function (c) { return SS.card(c); };
    // Outside the US the hospital list is short, so start with first steps and end with a map search.
    var abroad = function () {
      var plain = function (n) { return n.replace(/ \(.*\)$/, ""); };
      var country = plain(WORLD.filter(function (c) { return c[0] === co.value; })[0][1]);
      var typed = town.value.trim(), n = wants();
      var place = (st.value ? plain(st.value) + ", " : "") + country, org = ORGS[co.value];
      var out = function (url, text) { return '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(text) + '<span class="small"> (new tab)</span></a>'; };
      var map = function (what, text, alt) { return mapLink(what, (typed ? typed + ", " : "") + place, text, alt); };
      var adult = age.value === "adult", child = age.value === "child";
      var here = CENTERS.filter(function (c) { return c.country === co.value && suits(c); });
      var local = here.filter(function (c) { return st.value && c.st === st.value; }), others = here.filter(function (c) { return local.indexOf(c) < 0; });
      care.innerHTML = "<h2>" + esc(place) + '</h2><div class="cols">' +
        "<div>" + ART.pic("report") + "<h3>See a doctor first</h3><p>Ask a family doctor" + (adult ? "" : ", pediatrician") + " or local health center to refer you for an autism evaluation.</p><p>" +
        (adult ? "Ask for a psychiatrist or psychologist who evaluates adults." : "Ask for a child development clinic, child psychiatrist or psychologist." + (child ? "" : " Adults need a psychiatrist or psychologist who evaluates adults.")) +
        " Large public and university hospitals are a good place to start.</p></div>" +
        "<div>" + ART.pic("phonecall") + "<h3>Contact an autism organization</h3><p>They can often tell you which local clinics to trust, what is free, and where to meet other families.</p><p>" +
        (org ? out(org[1], org[0]) : out("https://autism-india.org/organisations-worldwide.php", "Autism organizations worldwide") +
          (EUROPE.indexOf(co.value) > -1 ? "</p><p>" + out("https://www.autismeurope.org/who-we-are/our-members/", "Autism-Europe members") : "")) + "</p></div>" +
        (adult ? "" : "<div>" + ART.pic("school") + "<h3>Ask the school</h3><p>Ask in writing what support your child can get. If the school can't help, ask the local education office.</p></div>") + "</div>" + (brain() ? '<div class="gap">' + NEURO + "</div>" : "") +
        (local.length ? '<h2 class="gap">Hospitals and clinics in ' + esc(plain(st.value)) + "</h2>" + local.map(card).join("") : "") +
        (others.length ? '<h2 class="gap">' + (st.value ? "Elsewhere in " : "Hospitals and clinics in ") + esc(country) + "</h2>" + others.map(card).join("") : "") +
        '<h2 class="gap">Search nearby</h2><p>' + (here.length ? "Our list is short, and there are many more places than these." : "We don't have a checked hospital listed for this choice. That doesn't mean there isn't one.") +
        ' These buttons open Google Maps with this place filled in. Results may include clinics that aren\'t right for you, so check their license and ask a doctor you trust.</p><div class="row">' + (n ? map(adult ? n[3].replace("pediatric ", "").replace("child ", "").replace(" for children", "") : n[3], n[1]) : "") +
        map(adult ? "adult autism assessment" : "autism hospital", "Hospitals and clinics", !!n) +
        map(adult ? "psychologist" : "speech and occupational therapy", adult ? "Psychologists" : "Speech and occupational therapy", 1) +
        map("autism support group", "Support groups", 1) + "</div>" +
        '<p class="note urgent"><strong>In danger?</strong> Call your local emergency number. The numbers at the bottom of this page work only in the US. ' +
        out("https://findahelpline.com/", "Find a crisis line in your country") + "</p>";
    };
    // Doctors, therapists and hospitals around the city or ZIP code someone typed. The server asks the government's lists.
    var got = null, asked = "", all = false;
    var spots = function () { return '<div id="spots"></div>'; };
    var spotCard = function (p) {
      var full = p.address + ", " + p.city + ", " + p.state + " " + p.zip;
      return '<li><div><h3>' + esc(p.name) + "</h3><p>" + esc(p.kind) + "</p><p>" + esc(full) + '</p></div><p class="call">' + (p.phone ? tel(p.phone) : "No phone listed") + '</p><p class="acts"><a href="https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(p.name + ", " + full) +
        '" target="_blank" rel="noopener" aria-label="' + esc("Map for " + p.name) + ' (new tab)">Map</a>' + (p.npi ? '<a href="https://npiregistry.cms.hhs.gov/provider-view/' + p.npi + '" target="_blank" rel="noopener" aria-label="' + esc("Official record for " + p.name) + ' (new tab)">Official record</a>' : "") + "</p></li>";
    };
    var showSpots = function () {
      var box = document.getElementById("spots"), place = town.value.trim(), k = NEAR[need.value];
      if (!box) return;
      var what = k && (age.value === "adult" && k[1] || k[0]), h = "<h2>" + esc(k ? what : "People and places") + (place ? " near " + esc(place) : " near you") + "</h2>";
      if (!k) { box.innerHTML = place ? h + "<p>There's no national list for this kind of help. Use the map buttons lower down to search near " + esc(place) + ".</p>" : ""; return; }
      if (!place) { box.innerHTML = h + '<p class="note">Type your city or ZIP code in the box above, and press Search, to see ' + esc(what === "Hospitals" ? "hospitals" : what.charAt(0).toLowerCase() + what.slice(1)) + " around you.</p>"; return; }
      if (!got) { box.innerHTML = h + '<p class="note">Searching…</p>'; return; }
      if (got.error) { box.innerHTML = h + '<p class="note">' + esc(got.error) + "</p>"; return; }
      if (got.unknown) { box.innerHTML = h + '<p class="note">We couldn\'t find that place. Check the spelling and the state, or type a ZIP code.</p>'; return; }
      var list = got.found, some = all ? list : list.slice(0, 8);
      if (!list.length) { box.innerHTML = h + '<p class="note">None are listed around there. Try a bigger city nearby, or ask your pediatrician who they refer to.</p>'; return; }
      box.innerHTML = h + "<p>" + (got.wide ? "There are few close by, so this list goes further out. " : "") + (what === "Hospitals" ? (list[0].kind === "Children's hospital" && age.value !== "adult" ? "Children's hospitals come first. " : "") + "This is Medicare's list of hospitals. Ask each one if it has " + (age.value === "adult" ? "a neurology or autism clinic for adults." : "a pediatric neurology or autism clinic.") :
        "This is the government's directory, not our recommendation. Some details are old, so call first. Ask if they see " + (age.value === "adult" ? "autistic adults" : "autistic children") + ", take your insurance and need a referral.") + '</p><ul class="spots">' + some.map(spotCard).join("") + "</ul>" +
        (list.length > some.length ? '<p><button type="button" class="btn alt" id="moreSpots">Show ' + (list.length - some.length) + " more</button></p>" : "");
    };
    var look = function () {
      var place = town.value.trim(), body = JSON.stringify({ place: place, state: st.value, need: need.value, adult: age.value === "adult" });
      if (co.value !== "US" || !place || !NEAR[need.value]) { got = null; asked = ""; showSpots(); return; }
      if (body === asked && !(got && got.error)) { showSpots(); return; }
      asked = body; got = null; all = false; showSpots();
      var done = function (d) { if (asked === body) { got = d; showSpots(); } };
      fetch("/api/nearby", { method: "POST", headers: { "Content-Type": "application/json" }, body: body })
        .then(function (r) { return r.json().then(function (d) { return r.ok ? d : { error: d.error || "Something went wrong. Please try again." }; }); })
        .then(done, function () { done({ error: "We couldn't reach the site. Check your connection and try again." }); });
    };
    care.addEventListener("click", function (e) {
      if (e.target.id !== "moreSpots") return;
      var n = 8; all = true; showSpots();
      var next = document.querySelectorAll("#spots li a")[0], li = document.querySelectorAll("#spots li")[n];
      if (li) next = li.querySelector("a");
      if (next) next.focus();
    });
    var run = function () { draw(); look(); };
    var draw = function () {
      if (co.value !== "US") { abroad(); return; }
      var s = STATES.filter(function (x) { return x.ab === st.value; })[0];
      var fits = CENTERS.filter(function (c) { return !c.country && suits(c); }), n = wants(), adult = age.value === "adult";
      var spot = town.value.trim() ? town.value.trim() + (s ? ", " + s.name : "") : s ? s.name : "", what = !n ? "" : adult ? n[3].replace("pediatric ", "").replace("child ", "").replace(" for children", "") : n[3];
      var nearby = '<h2 class="gap">Search nearby</h2><p>Our list only has large programs we checked. ' + (spot ? "These buttons open Google Maps for <strong>" + esc(spot) + "</strong>, and send it that place. Results may include places that aren't right for you, so check their license and ask your doctor.</p><div class=\"row\">" +
        (n ? mapLink(what, spot, names(n)) : "") + mapLink(adult ? "adult autism assessment" : "children's hospital", spot, adult ? "Adult autism assessment" : "Children's hospitals", !!n) + (brain() ? "" : mapLink(adult ? "neurologist" : "pediatric neurologist", spot, "Neurologists", true)) + mapLink("speech and occupational therapy", spot, "Speech and occupational therapy", true) + "</div>" : "Choose a state, or type a city or ZIP code above, to search a map.</p>");
      if (!s) {
        care.innerHTML = spots() + '<h2 class="gap">' + (n ? "Large programs: " + esc(names(n)) : "All large programs listed") + "</h2><p>Choose a state above to see its programs and free services. " + (fits.length === 1 ? "1 program matches." : fits.length + " programs match.") + "</p>" + (brain() ? NEURO : "") + fits.map(card).join("") + nearby;
        return;
      }
      var region = Object.keys(REGIONS).filter(function (r) { return REGIONS[r].indexOf(s.ab) > -1; })[0];
      var mine = fits.filter(function (c) { return c.st === s.ab; });
      var near = fits.filter(function (c) { return c.st !== s.ab && ((c.also || []).indexOf(s.ab) > -1 || REGIONS[region].indexOf(c.st) > -1); });
      near.sort(function (a, b) { return ((b.also || []).indexOf(s.ab) > -1) - ((a.also || []).indexOf(s.ab) > -1); });
      var pub = "";
      if (!age.value || age.value === "child") pub += "<div>" + ART.pic("baby") + "<h3>Birth to 3: " + esc(s.prog) + '</h3><p>Free evaluation, and free or low-cost services. Refer your child yourself; no diagnosis needed.</p><ul class="phones">' +
        s.phones.map(function (p) { return "<li>" + tel(p[0]) + " " + esc(p[1]) + "</li>"; }).join("") + '</ul><p><a href="' + s.url + '" target="_blank" rel="noopener">State program information<span class="small"> (new tab)</span></a></p></div>';
      if (age.value !== "adult") pub += "<div>" + ART.pic("school") + "<h3>Age 3 to 21: your public school district</h3><p>Write to the special education office and ask for a “full evaluation for special education”. It's free. Keep a dated copy.</p>" +
        '<p>Free help with the process: <a href="https://www.parentcenterhub.org/find-your-center/" target="_blank" rel="noopener">find your Parent Center</a>.</p></div>';
      if (age.value !== "child") pub += '<div>' + ART.pic("future") + '<h3>Teens and adults</h3><p>Ask your state\'s vocational rehabilitation agency about job support, and its developmental disabilities agency about Medicaid waivers.</p><p><a href="https://rsa.ed.gov/about/states" target="_blank" rel="noopener">Find your vocational rehabilitation agency</a></p><p><a href="treatments.html#benefits">US benefits</a>, <a href="achievements.html#careers">careers</a> and <a href="future.html">guardianship</a></p></div>';
      // Someone looking for one kind of help sees that first. Everyone else starts with the free public services.
      var free = "<h2" + (n ? ' class="gap"' : "") + ">" + (n ? "Free public help in " : "Start here in ") + esc(s.name) + '</h2><div class="cols">' + pub + "</div>";
      care.innerHTML = spots() + (n ? "" : free.replace("<h2>", '<h2 class="gap">')) +
        '<h2 class="gap">' + (n ? "Large programs: " + esc(names(n)) + " in " : "Hospital and university programs in ") + esc(s.name) + "</h2>" + (brain() ? NEURO : "") +
        (mine.length ? mine.map(card).join("") : "<p>We don't have a verified program listed here for " + (n ? "this choice" : "this age") + ". That doesn't mean there isn't one. Every state has a federally funded university disability center that can point you to local evaluators: " +
          '<a href="https://www.aucd.org/directory-center-list?type=UCEDD" target="_blank" rel="noopener">find yours</a>.</p>') +
        (near.length ? '<h2 class="gap">Elsewhere in the ' + esc(region) + " region</h2>" + near.map(card).join("") : "") + nearby + (n ? free : "");
    };
    st.onchange = age.onchange = need.onchange = town.onchange = run;
    document.getElementById("careForm").onsubmit = function (e) {
      e.preventDefault(); run();
      var box = document.getElementById("spots");
      (box || care).scrollIntoView({ block: "start" });
      if (!town.value.trim() && box) town.focus();
    };
    co.onchange = function () {
      var territory = ["AS", "GU", "MP", "PR", "VI"].indexOf(co.value) > -1 ? co.value : "";
      if (territory) co.value = "US"; // Puerto Rico and others have US services, listed under the United States
      fillStates();
      st.value = territory;
      town.value = "";
      run();
    };
    SS.saveButtons(care, function () { return "login.html#next=care&country=" + co.value + "&state=" + encodeURIComponent(st.value) + "&age=" + age.value + "&need=" + need.value; });
    run();
    SS.loadSaved().then(function () { if (SS.saved.length) run(); });
  }
})();
