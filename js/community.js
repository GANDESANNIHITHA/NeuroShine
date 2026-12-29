// Buddies and family get-togethers on achievements.html, and the owner's checks on owner.html. The rules are in server/community.js.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, esc = SS.esc;
  var ROLE = { buddy: "Looking for a buddy", mentor: "Looking for a mentor", offer: "Happy to be a mentor" };
  var JOIN = { buddy: "I'd like a buddy", mentor: "I'd like a mentor", offer: "I can be a mentor" };
  var CHILD = { "0-5": "Child aged 0 to 5", "6-12": "Child aged 6 to 12", "13-17": "Teen aged 13 to 17", "18+": "Adult child" };
  function lines(t) { return esc(t).replace(/\n/g, "<br>"); }
  function say(box, text) { box.textContent = text; box.hidden = !text; if (text) box.focus(); }
  function day(k, t) { var p = k.split("-"), h = +t.slice(0, 2); return new Date(+p[0], p[1] - 1, +p[2], 12).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }) + " at " + (h % 12 || 12) + t.slice(2) + (h < 12 ? " AM" : " PM"); }
  function site(url) { return url ? '<p><a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer nofollow">More about it<span class="small"> (new tab)</span></a></p>' : ""; }

  // ---------- For the site's owner ----------
  var area = $("ownerCommunity");
  if (area) {
    var list = $("communityList"), msg = $("communityMsg");
    var show = function (d) {
      area.hidden = false;
      var acts = function (kind, id, yes, no) { return '<p class="acts"><button type="button" class="btn" data-kind="' + kind + '" data-id="' + id + '" data-act="approve">' + yes + '</button><button type="button" class="btn alt" data-kind="' + kind + '" data-id="' + id + '" data-act="remove">' + no + "</button></p>"; };
      var why = function (r) { return r.length ? '<div class="note"><p><strong>Reports</strong></p>' + r.map(function (x) { return "<p>" + esc(x) + "</p>"; }).join("") + "</div>" : ""; };
      list.innerHTML = d.meets.map(function (m) {
        return '<article class="panel booking"><div class="bhead"><h3>' + esc(m.title) + '</h3><p class="badge requested">' + (m.reported ? "Reported" : "New get-together") + "</p></div><p>" + day(m.day, m.time) + "<br>" + esc(m.place + ", " + m.city + ", " + m.state) + "</p><p>" + lines(m.about) + "</p>" + site(m.link) + "<p>Posted by " + esc(m.email) + "</p>" + why(m.reasons) + acts("meet", m.id, "Show it", "Don't show it") + "</article>";
      }).concat(d.buddies.map(function (b) {
        return '<article class="panel booking"><div class="bhead"><h3>' + esc(b.nick) + '</h3><p class="badge requested">Reported person</p></div><p>' + ROLE[b.role] + ". " + CHILD[b.child] + "</p><p>" + lines(b.about) + "</p><p>Account: " + esc(b.email) + "</p>" + why(b.reasons) + acts("buddy", b.id, "Put them back", "Keep them off the list") + "</article>";
      })).join("") || "<p>Nothing is waiting for you.</p>";
    };
    list.onclick = function (e) {
      var b = e.target.closest("[data-act]");
      if (!b) return;
      b.disabled = true;
      SS.post("community", { kind: b.dataset.kind, id: +b.dataset.id, action: b.dataset.act }).then(function (d) { show(d); say(msg, "Done."); }).catch(function (x) { b.disabled = false; say(msg, x.message); });
    };
    SS.get("community").then(show).catch(function () { /* not the owner: the page already says so */ });
    return;
  }

  // ---------- For parents ----------
  var box = $("buddyArea"), lists = [$("buddyList"), $("mentorList")], note = $("buddyMsg"), now = null, where = "", editing = false;
  if (!box) return;
  var states = STATES.map(function (s) { return [s.ab, s.name]; }).concat([["XX", "Outside the US"]]);
  function stateName(ab) { return (states.filter(function (s) { return s[0] === ab; })[0] || ["", ab])[1]; }
  function options(rows, first, on) { return '<option value="">' + first + "</option>" + rows.map(function (r) { return '<option value="' + r[0] + '"' + (r[0] === on ? " selected" : "") + ">" + esc(r[1]) + "</option>"; }).join(""); }
  function pairs(o) { return Object.keys(o).map(function (k) { return [k, o[k]]; }); }
  function from(p) { return (p.city ? esc(p.city) + ", " : "") + esc(stateName(p.state)); }
  // Shows an error beside the field it belongs to.
  function wrong(form, e) {
    form.querySelector(".error").textContent = e.message;
    var i = e.field && form.elements[e.field];
    if (i && i.setAttribute) { i.setAttribute("aria-invalid", "true"); i.focus(); }
  }
  function reset(form) { form.querySelector(".error").textContent = ""; form.querySelectorAll("[aria-invalid]").forEach(function (i) { i.removeAttribute("aria-invalid"); }); }

  function myForm() {
    var m = now.me || { nick: "", role: "", state: "", city: "", child: "", about: "" };
    return '<form id="buddyForm" class="panel form wideform" novalidate><h3>' + (now.me ? "Change your listing" : "Add yourself to the list") + "</h3><p>Only signed-in people can see it. They never see your email address unless you say yes to them.</p>" +
      '<div class="filters"><div class="field"><label for="nick">Your nickname</label><input id="nick" name="nick" type="text" maxlength="30" autocomplete="off" value="' + esc(m.nick) + '"></div><div class="field"><label for="role">What would you like?</label><select id="role" name="role">' + options(pairs(ROLE), "Choose one", m.role) + "</select></div></div>" +
      '<div class="filters"><div class="field"><label for="bstate">State</label><select id="bstate" name="state">' + options(states, "Choose a state", m.state) + '</select></div><div class="field"><label for="bcity">City <span class="opt">(optional)</span></label><input id="bcity" name="city" type="text" maxlength="60" autocomplete="off" value="' + esc(m.city) + '"></div></div>' +
      '<div class="field"><label for="bchild">Your child\'s age</label><select id="bchild" name="child">' + options(pairs(CHILD), "Choose an age", m.child) + "</select></div>" +
      '<div class="field wide"><label for="babout">A few words about you <span class="opt">(languages, interests, what you\'d like to talk about)</span></label><textarea id="babout" name="about" rows="3" maxlength="300">' + esc(m.about) + "</textarea></div>" +
      '<label class="tick"><input type="checkbox" name="adult"' + (now.me ? " checked" : "") + "><span>I'm 18 or older. I've left out my child's name.</span></label>" + '<p class="error" role="alert"></p><p class="acts"><button class="btn" type="submit">' + (now.me ? "Save" : "Add me") + "</button>" + (now.me ? '<button class="linkbtn" type="button" data-do="cancel">Cancel</button>' : "") + "</p></form>";
  }
  function hello(h) {
    var text = h.status === "yes" ? "<p>You're in touch. Write to <a href=\"mailto:" + esc(h.email) + '">' + esc(h.email) + "</a>.</p>" : h.mine ? "<p>Waiting for an answer.</p>" : "<p>Would like to be in touch. If you say yes, you'll each see the other's email address.</p>";
    return '<div class="logrow"><div><strong>' + esc(h.nick) + "</strong>" + (h.note ? "<p>" + (h.mine ? "You wrote: " : "") + lines(h.note) + "</p>" : "") + text + '</div><p class="acts">' +
      (h.status === "asked" && !h.mine ? '<button type="button" class="save" data-do="yes" data-id="' + h.id + '">Yes</button><button type="button" class="linkbtn" data-do="no" data-id="' + h.id + '">No, thanks</button>' : '<button type="button" class="linkbtn" data-do="end" data-id="' + h.id + '">' + (h.status === "yes" ? "Remove" : "Take back") + "</button>") + "</p></div>";
  }
  function person(p) {
    return '<article class="panel booking" data-person="' + p.id + '"><div class="bhead"><h3>' + esc(p.nick) + '</h3><p class="badge">' + ROLE[p.role] + "</p></div><p>" + from(p) + ". " + CHILD[p.child] + ".</p>" + (p.about ? "<p>" + lines(p.about) + "</p>" : "") +
      '<details class="contact"><summary>Say hello</summary><form class="reply" data-hello="' + p.id + '"><div class="field wide"><label for="h' + p.id + '">Your message <span class="opt">(no phone numbers or links)</span></label><textarea id="h' + p.id + '" name="note" rows="2" maxlength="300"></textarea></div><p class="error" role="alert"></p><p class="acts"><button class="btn" type="submit">Send</button></p></form></details>' +
      '<p class="acts"><button type="button" class="linkbtn" data-do="report" data-id="' + p.id + '" aria-label="Report ' + esc(p.nick) + '">Report</button></p></article>';
  }
  function draw(d) {
    if (d) now = d;
    var me = now.me, there = now.people.filter(function (p) { return !where || p.state === where; });
    box.innerHTML = (me && !editing ? '<div class="panel"><h3>Your listing</h3><p><strong>' + esc(me.nick) + "</strong>. " + ROLE[me.role] + ". " + from(me) + ". " + CHILD[me.child] + ".</p>" + (me.about ? "<p>" + lines(me.about) + "</p>" : "") +
        (me.hidden ? '<p class="note">Your listing is hidden because someone reported it. The site\'s owner will look at it.</p>' : '<p class="acts"><button type="button" class="save" data-do="edit">Change</button><button type="button" class="linkbtn" data-do="leave">Leave the list</button></p>') + "</div>" : myForm()) +
      (now.hellos.length ? '<h3 class="gapup">Your messages</h3>' + now.hellos.map(hello).join("") : "") +
      "";
    box.hidden = false;
    var pickState = function (id) { return '<div class="field"><label for="' + id + '">Where?</label><select id="' + id + '" data-where>' + options(states, "Everywhere", where) + "</select></div>"; };
    var some = function (roles) { return there.filter(function (p) { return roles.indexOf(p.role) > -1; }).map(person).join(""); };
    var none = function (t) { return "<p>" + t + (where ? " there right now. Try “Everywhere”." : " right now. Please look again soon.") + "</p>"; };
    var join = function (acts) { return me ? "" : "<p>Add yourself to the list first, so other parents know who's asking.</p><p class=\"acts\">" + acts.map(function (a) { return '<button type="button" class="save" data-join="' + a + '">' + JOIN[a] + "</button>"; }).join("") + "</p>"; };
    var open = me && !me.hidden;
    lists[0].innerHTML = open ? pickState("whereBuddy") + '<div class="stack">' + (some(["buddy"]) || none("Nobody else is looking for a buddy")) + "</div>" : join(["buddy"]);
    lists[1].innerHTML = open ? pickState("whereMentor") + "<h3>Happy to be a mentor</h3><div class=\"stack\">" + (some(["offer"]) || none("There are no other mentors")) + "</div><h3>Looking for a mentor</h3><div class=\"stack\">" + (some(["mentor"]) || none("Nobody else is looking for a mentor")) + "</div>" : join(["mentor", "offer"]);
  }
  function send(route, body, done, form) {
    return SS.post(route, body).then(function (d) { if (done) say(note, done); return d; }).catch(function (e) {
      if (e.status === 401) { location.href = "login.html#next=achievements"; return; }
      if (form) wrong(form, e); else say(note, e.message);
    });
  }
  function onSubmit(e) {
    e.preventDefault();
    var f = e.target, b = f.querySelector("[type=submit]"), x = f.elements;
    if (b.disabled) return;
    b.disabled = true;
    reset(f);
    (f.id === "buddyForm" ? send("buddies", { nick: x.nick.value, role: x.role.value, state: x.state.value, city: x.city.value, child: x.child.value, about: x.about.value, adult: x.adult.checked }, "", f)
      : send("hello", { id: +f.dataset.hello, note: x.note.value }, "", f)).then(function (d) {
      b.disabled = false;
      if (!d) return;
      editing = false;
      draw(d);
      say(note, f.id === "buddyForm" ? "You're on the list." : "Sent. If they say yes, their email address will show here.");
    });
  }
  function onClick(e) {
    var j = e.target.closest("[data-join]");
    if (j) { $("role").value = j.dataset.join; box.scrollIntoView({ block: "start" }); $("nick").focus({ preventScroll: true }); return; }
    var b = e.target.closest("[data-do]");
    if (!b) return;
    var what = b.dataset.do, id = +b.dataset.id;
    if (what === "edit" || what === "cancel") { editing = what === "edit"; draw(); (editing ? $("nick") : box.querySelector("[data-do=edit]")).focus(); return; }
    if ((what === "leave" || what === "report" || (what === "end" && b.textContent === "Remove")) && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = what === "leave" ? "Yes, leave" : what === "report" ? "Yes, report this person" : "Yes, remove"; return; }
    b.disabled = true;
    if (what === "report") {
      send("report", { kind: "buddy", id: id }, "").then(function (d) { if (!d) { b.disabled = false; return; } SS.get("buddies").then(draw); say(note, "Thank you. They're hidden from the list until the site's owner has looked."); });
      return;
    }
    (what === "leave" ? send("buddies", { remove: true }, "") : send("hello/answer", { id: id, answer: what }, "")).then(function (d) {
      b.disabled = false;
      if (!d) return;
      draw(d);
      say(note, { leave: "You've left the list.", yes: "You're in touch. Their email address is under Your messages.", no: "Okay. We won't tell them.", end: "Removed." }[what]);
    });
  }
  [box].concat(lists).forEach(function (x) {
    x.addEventListener("submit", onSubmit);
    x.addEventListener("click", onClick);
    x.addEventListener("change", function (e) { if (e.target.hasAttribute("data-where")) { var id = e.target.id; where = e.target.value; draw(); $(id).focus(); } });
  });

  // Get-togethers
  var meets = [], meetForm = $("meetForm"), meetMsg = $("meetMsg"), pick = $("meetState");
  pick.innerHTML = options(states, "Everywhere", "");
  $("mstate").innerHTML = options(states, "Choose a state", "");
  function meet(m, mine) {
    var badge = { pending: "Waiting to be checked", approved: "On the site", hidden: "Not shown" }[m.status];
    return '<article class="panel booking"><div class="bhead"><h3>' + esc(m.title) + "</h3>" + (mine ? '<p class="badge">' + badge + "</p>" : "") + "</div><p><strong>" + day(m.day, m.time) + "</strong><br>" + esc(m.place) + ", " + from(m) + "</p>" + (m.about ? "<p>" + lines(m.about) + "</p>" : "") + site(m.link) +
      '<p class="acts"><button type="button" class="linkbtn" data-meet="' + (mine ? "remove" : "report") + '" data-id="' + m.id + '">' + (mine ? "Remove" : "Report") + "</button></p></article>";
  }
  function drawMeets() {
    var there = meets.filter(function (m) { return !pick.value || m.state === pick.value; });
    $("meetList").innerHTML = there.map(function (m) { return meet(m); }).join("") || "<p>Nothing is planned " + (pick.value ? "there" : "") + " yet. The <a href=\"https://autismsociety.org/\" target=\"_blank\" rel=\"noopener\">Autism Society<span class=\"small\"> (new tab)</span></a> lists events run by its local groups.</p>";
  }
  function loadMeets(signed) {
    SS.get("meets").then(function (d) { meets = d.meets; drawMeets(); }).catch(function (e) { $("meetList").innerHTML = "<p>" + esc(e.message) + "</p>"; });
    if (signed) SS.get("meets/mine").then(function (d) { $("meetMine").innerHTML = d.meets.length ? '<h3 class="gapup">Yours</h3><div class="stack">' + d.meets.map(function (m) { return meet(m, true); }).join("") + "</div>" : ""; }).catch(function () { /* shown next time */ });
  }
  pick.onchange = drawMeets;
  $("meets").addEventListener("click", function (e) {
    var b = e.target.closest("[data-meet]");
    if (!b) return;
    var rep = b.dataset.meet === "report";
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = rep ? "Yes, report it" : "Yes, remove it"; return; }
    b.disabled = true;
    SS.post(rep ? "report" : "meets", rep ? { kind: "meet", id: +b.dataset.id } : { remove: +b.dataset.id }).then(function () { loadMeets(true); say(meetMsg, rep ? "Thank you. It's hidden until the site's owner has looked." : "Removed."); })
      .catch(function (x) { b.disabled = false; if (x.status === 401) location.href = "login.html#next=achievements"; else say(meetMsg, x.message); });
  });
  meetForm.onsubmit = function (e) {
    e.preventDefault();
    var x = meetForm.elements, b = meetForm.querySelector("[type=submit]");
    if (b.disabled) return;
    b.disabled = true;
    reset(meetForm);
    SS.post("meets", { title: x.title.value, day: x.day.value, time: x.time.value.slice(0, 5), place: x.place.value, city: x.city.value, state: x.state.value, about: x.about.value, link: x.link.value, adult: x.adult.checked }).then(function () {
      b.disabled = false;
      meetForm.reset();
      $("meetBox").open = false;
      loadMeets(true);
      say(meetMsg, "Sent. It shows here once we've read it.");
    }).catch(function (err) { b.disabled = false; wrong(meetForm, err); });
  };

  SS.me.then(function (u) {
    $("buddyGuest").hidden = $("meetGuest").hidden = !!u;
    meetForm.hidden = !u;
    if (location.protocol === "file:") { $("meetList").innerHTML = "<p>This part needs the NeuroShine server.</p>"; return; }
    loadMeets(!!u);
    if (!u) lists.forEach(function (x) { x.innerHTML = '<p><a href="login.html#next=achievements">Sign in</a> to see who is there.</p>'; });
    if (u) SS.get("buddies").then(draw).catch(function (e) { say(note, e.message); });
  });
})();
