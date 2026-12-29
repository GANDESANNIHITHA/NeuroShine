// Sign-up, sign-in and account pages. Passwords go only to this site's own server.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };

  var post = SS.post;

  // Wires a form: shows errors next to the right field and blocks double submits.
  function wire(id, route, read, done) {
    var f = $(id);
    if (!f) return;
    var msg = f.querySelector(".error"), btn = f.querySelector("[type=submit]");
    f.onsubmit = function (e) {
      e.preventDefault();
      if (btn.disabled) return;
      msg.textContent = "";
      f.querySelectorAll("[aria-invalid]").forEach(function (i) { i.removeAttribute("aria-invalid"); });
      btn.disabled = true;
      post(route, read(f.elements)).then(function (d) { btn.disabled = false; done(d, f); }, function (err) {
        btn.disabled = false;
        if (err.status === 401 && route !== "login") { location.href = "login.html"; return; }
        msg.textContent = err.message;
        var i = err.field && f.elements[err.field];
        if (i) { i.setAttribute("aria-invalid", "true"); i.focus(); }
      });
    };
  }
  // After signing in or signing up, open the chat page. Someone who was saving a hospital goes back to Find care instead.
  var h = SS.hash(), next = "ask.html";
  if (h.next === "care") {
    next = "care.html#country=" + encodeURIComponent(h.country || "US") + "&state=" + encodeURIComponent(h.state || "") + "&age=" + encodeURIComponent(h.age || "") + "&need=" + encodeURIComponent(h.need || "");
    keepNext();
  } else if (["book", "bookings", "history", "myhospital", "owner", "parents", "achievements"].indexOf(h.next) > -1) {
    next = h.next + ".html" + (/^\d+$/.test(h.hospital || "") ? "#hospital=" + h.hospital : "");
    keepNext();
  }
  function keepNext() { document.querySelectorAll('a[href="login.html"], a[href="signup.html"], a[href="forgot.html"]').forEach(function (l) { if (l.closest("form") || $("resetForm")) l.href += location.hash; }); }
  // The next person to use this tab shouldn't see the last person's chat.
  function forget() { try { sessionStorage.removeItem("ss-chat"); sessionStorage.removeItem("ss-chat-id"); sessionStorage.removeItem("ss-chat-parent"); sessionStorage.removeItem("ss-book"); } catch (e) { /* blocked */ } }
  // Back then skips the sign-in form. Hospital staff start at their dashboard.
  function toNext(d) { location.replace(d.user.hospital && !h.next ? "myhospital.html" : next); }

  wire("signupForm", "signup", function (e) { return { email: e.email.value, name: e.name.value, password: e.password.value, age13: e.age13.checked }; }, toNext);
  wire("loginForm", "login", function (e) { return { email: e.email.value, password: e.password.value, remember: e.remember.checked }; }, toNext);
  // Forgot your password: ask for a code, then choose a new password. The rules are in server/reset.js.
  if ($("resetForm")) {
    var one = $("codeForm"), two = $("resetForm");
    var second = function (sent) {
      two.elements.email.value = two.elements.email.value || one.elements.email.value;
      one.hidden = true; two.hidden = false; $("codeSent").hidden = !sent;
      (sent ? $("codeSent") : two.elements.email.value ? two.elements.code : two.elements.email).focus();
    };
    $("haveCode").onclick = function () { second(false); };
    $("newCode").onclick = function () { one.elements.email.value = two.elements.email.value; two.elements.code.value = ""; two.hidden = true; one.hidden = false; one.elements.email.focus(); };
    wire("codeForm", "reset/code", function (e) { return { email: e.email.value }; }, function () { two.elements.email.value = one.elements.email.value; second(true); });
    wire("resetForm", "reset", function (e) { return { email: e.email.value, code: e.code.value, password: e.password.value }; }, toNext);
  }
  wire("deleteForm", "delete", function (e) { return { password: e.password.value }; }, function () { forget(); location.href = "signup.html#deleted"; });
  wire("logoutForm", "logout", function () { return {}; }, function () { forget(); location.href = "index.html"; });

  if ($("deleted") && location.hash === "#deleted") $("deleted").hidden = false;

  SS.me.then(function (user) {
    if ($("accountBody")) {
      if (!user) { location.replace("login.html"); return; }
      $("hello").textContent = user.name ? "Hello, " + user.name : "Your account";
      $("email").textContent = user.email;
      $("since").textContent = new Date(user.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
      $("accountBody").hidden = false;
      var box = $("savedList"), count = $("savedCount");
      var draw = function () {
        var mine = SS.saved.map(function (id) { return CENTERS.filter(function (c) { return c.id === id; })[0]; }).filter(Boolean);
        box.innerHTML = mine.map(function (c) { return SS.card(c, true); }).join("");
        count.innerHTML = mine.length ? "" : 'Nothing saved yet. <a href="care.html">Find care in your state</a> and choose Save on any hospital.';
      };
      SS.saveButtons(box, function () { return "login.html"; }, function () {
        draw();
        count.insertAdjacentText("afterbegin", "Removed. ");
        $("savedTitle").focus();
      });
      SS.loadSaved().then(draw);
    } else if (user && location.hash !== "#deleted") toNext({ user: user });
  });
})();
