// Daily rewards on achievements.html: a little adventure, five small steps, star charts and a sticker book. Kept in this browser (localStorage) and never sent.
// Rules to keep: no streaks, nothing is ever lost, no surprises to gamble on. The child always sees every sticker and chooses.
(function () {
  "use strict";
  var STEPS = [
    ["diary", "Look at the health diary", "Add an entry, or tick this if there's nothing to report.", "health.html"],
    ["play", "Follow your child's lead for 10 minutes", "They choose what to do. No teaching."],
    ["good", "Name one thing that went well", "Say it out loud, to them or to yourself."],
    ["rest", "Take 10 minutes just for you", "Tea, a walk, or nothing at all."],
    ["reach", "Send one message to someone kind", "“Thinking of you” is enough."]
  ];
  var STEP_PICS = { diary: "diary", play: "play", good: "praise", rest: "tea", reach: "letter" };
  // One a day, to do together. Quiet, free, and fine to skip.
  var FUN = [
    ["Find five blue things at home.", "shapes"], ["Build the tallest tower you can, then knock it down.", "play"], ["Draw your child's favorite thing together.", "album"],
    ["Let your child choose a song, and listen to it twice.", "mic"], ["Look at the sky for one minute. What do you see?", "balloons"], ["Line up toys any way your child likes.", "train"],
    ["Let your child teach you something they know a lot about.", "chatty"], ["Smell three things in the kitchen. Which is best?", "taste"], ["Make a cozy corner with a blanket.", "quiet"],
    ["Wash an apple or stir a bowl together.", "food"], ["Take a photo of something your child loves.", "camera"], ["Walk outside and count the trees.", "plant"],
    ["Copy your child's game for five minutes.", "buddies"], ["Choose tomorrow's clothes together.", "day"], ["Look through old photos and find a happy one.", "album"],
    ["Pour water between two cups at the sink.", "water"], ["Read one page of a book, any page.", "school"], ["Move like an animal your child picks.", "puppy"]
  ];
  var STICKERS = [["rocket", "Rocket"], ["dino", "Dinosaur"], ["kitty", "Cat"], ["whale", "Whale"], ["train", "Train"], ["planet", "Planet"], ["owl", "Owl"], ["bus", "Bus"], ["rainbow", "Rainbow"], ["turtle", "Turtle"],
    ["puppy", "Dog"], ["cupcake", "Cupcake"], ["snail", "Snail"], ["flutter", "Butterfly"], ["bee", "Bee"], ["balloons", "Balloons"]];
  var MARKS = [[1, "First day"], [7, "7 days"], [30, "30 days"], [100, "100 days"], [365, "365 days"]];
  var KEY = "ss-parent", GOAL = 5, MAX = 3, EACH = 5, MILESTONE = 3, CHART = 5;

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dayKey(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function whole(n) { return Math.max(0, Math.floor(n) || 0); }
  function clean(s) {
    s = s && typeof s === "object" ? s : {};
    var days = {}, ids = STEPS.map(function (x) { return x[0]; }).concat("fun"), names = STICKERS.map(function (x) { return x[0]; }), seen = {};
    Object.keys(s.days && typeof s.days === "object" ? s.days : {}).forEach(function (k) {
      var a = /^\d{4}-\d\d-\d\d$/.test(k) && Array.isArray(s.days[k]) ? ids.filter(function (i) { return s.days[k].indexOf(i) > -1; }) : [];
      if (a.length) days[k] = a;
    });
    return { days: days, prizes: whole(s.prizes),
      // Each sticker once, or twice when it has turned gold
      picked: (Array.isArray(s.picked) ? s.picked : []).filter(function (p) { if (names.indexOf(p) < 0) return false; seen[p] = (seen[p] || 0) + 1; return seen[p] < 3; }),
      charts: (Array.isArray(s.charts) ? s.charts : []).filter(function (c) { return c && typeof c.id === "string" && typeof c.goal === "string" && typeof c.prize === "string"; }).slice(0, MAX).map(function (c) {
        return { id: c.id, goal: c.goal.slice(0, 60), prize: c.prize.slice(0, 60), stars: Math.min(GOAL, whole(c.stars)), won: whole(c.won) };
      }) };
  }
  // Days and sparks are only ever added up. There's no streak to lose.
  function progress(s) {
    var n = Object.keys(s.days).length, next = MARKS.filter(function (m) { return m[0] > n; })[0], reached = MARKS.filter(function (m) { return m[0] <= n; });
    return { days: n, sparks: Object.keys(s.days).reduce(function (t, k) { return t + s.days[k].length; }, 0), next: next || null, last: reached[reached.length - 1] || null };
  }
  // Sparks from everything on the page, and how many stickers are waiting to be chosen
  function book(s, milestones) {
    var charts = s.charts.reduce(function (t, c) { return t + c.won + (c.stars === GOAL ? 1 : 0); }, s.prizes);
    var sparks = progress(s).sparks + milestones * MILESTONE + charts * CHART, room = STICKERS.length * 2, ready = Math.max(0, Math.min(room, Math.floor(sparks / EACH)) - s.picked.length);
    return { sparks: sparks, ready: ready, more: Math.max(EACH - sparks % EACH, (s.picked.length + ready + 1) * EACH - sparks), full: s.picked.length >= room };
  }
  if (typeof module !== "undefined") { module.exports = { clean: clean, progress: progress, book: book, STICKERS: STICKERS, FUN: FUN }; return; }

  var $ = function (id) { return document.getElementById(id); }, esc = SS.esc, memory = null;
  function load() {
    var s = memory;
    try { s = JSON.parse(localStorage.getItem(KEY)) || memory; } catch (e) { /* blocked or damaged: use this page's copy */ }
    return clean(s);
  }
  function save(s) { memory = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* blocked: this page only */ } draw(); }
  function count(n, one) { return n + " " + one + (n === 1 ? "" : "s"); }

  // Today's steps
  var COLORS = ["--a1", "--a3", "--a5", "--a7", "--a9"];
  function rays(n) {
    return STEPS.map(function (x, i) {
      var a = (i * 72 - 90) * Math.PI / 180, p = function (r) { return (100 + r * Math.cos(a)).toFixed(1) + " " + (100 + r * Math.sin(a)).toFixed(1); };
      return '<path d="M' + p(32) + "L" + p(82) + '" class="' + (i < n ? "lit" : "") + '" stroke="' + "var(" + COLORS[i] + ')"/>';
    }).join("") + '<text x="100" y="110" text-anchor="middle">' + n + "</text>";
  }
  function diaryToday() { // an entry added today ticks the first step
    try { var t = dayKey(new Date()); return (JSON.parse(localStorage.getItem("ss-health")) || {}).entries.some(function (e) { return e.added === t; }); } catch (e) { return false; }
  }
  function milestones() { try { return JSON.parse(localStorage.getItem("ss-milestones")).items.length || 0; } catch (e) { return 0; } }
  function mark(id, on) {
    var s = load(), t = dayKey(new Date()), a = (s.days[t] || []).filter(function (x) { return x !== id; });
    if (on) a.push(id);
    if (a.length) s.days[t] = a; else delete s.days[t];
    save(s);
  }
  $("steps").onchange = function (e) { mark(e.target.value, e.target.checked); };

  // Today's little adventure: the same one all day, or another if it doesn't suit
  var at = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5) % FUN.length;
  $("quest").onclick = function (e) {
    var b = e.target.closest("[data-fun]"), what = b && b.getAttribute("data-fun");
    if (!b) return;
    if (what === "other") { at = (at + 1) % FUN.length; draw(); } else mark("fun", what === "done");
    ($("quest").querySelector('[data-fun="' + what + '"]') || $("quest").querySelector("button")).focus();
  };

  // Sticker book
  $("book").onclick = function (e) {
    var b = e.target.closest("[data-pick]"), s = load(), id = b && b.getAttribute("data-pick");
    if (!b || !book(s, milestones()).ready) return;
    var before = s.picked.filter(function (x) { return x === id; }).length;
    if (before > 1) return;
    s.picked.push(id);
    save(s);
    $("bookSay").innerHTML = "<strong>" + b.getAttribute("data-name") + (before ? " turned gold!" : " is in the book!") + "</strong> " + $("bookSay").innerHTML;
    $("bookSay").focus();
  };

  // Star charts
  var form = $("starForm");
  form.onsubmit = function (e) {
    e.preventDefault();
    var g = form.elements.goal, p = form.elements.prize, s = load(), miss = !g.value.trim() ? g : !p.value.trim() ? p : null;
    $("starError").textContent = miss ? (miss === g ? "Write what they're practicing." : "Write what happens after 5 stars.") : "";
    [g, p].forEach(function (i) { i.removeAttribute("aria-invalid"); });
    if (miss) { miss.setAttribute("aria-invalid", "true"); miss.focus(); return; }
    s.charts.push({ id: Date.now().toString(36), goal: g.value.trim(), prize: p.value.trim(), stars: 0, won: 0 });
    form.reset();
    save(s);
    $("charts").lastElementChild.querySelector("button").focus();
  };
  $("charts").onclick = function (e) {
    var b = e.target.closest("[data-star]");
    if (!b) return;
    var id = b.getAttribute("data-id"), what = b.getAttribute("data-star"), s = load(), c = s.charts.filter(function (x) { return x.id === id; })[0];
    if (!c) return;
    if (what === "add") c.stars = Math.min(GOAL, c.stars + 1);
    if (what === "undo") c.stars = Math.max(0, c.stars - 1);
    if (what === "again") { c.stars = 0; c.won++; }
    if (what === "end") {
      if (b.textContent === "End chart") { b.textContent = "Yes, end it"; return; }
      s.prizes += c.won + (c.stars === GOAL ? 1 : 0); // its sparks stay
      s.charts = s.charts.filter(function (x) { return x.id !== id; });
    }
    save(s);
    var again = document.querySelector('#charts [data-id="' + id + '"]');
    (again || form.elements.goal).focus();
  };
  var STAR = "M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.800 3.100 1.100-6.500L2.600 9.400l6.500-.900z";
  function chart(c) {
    var stars = "", full = c.stars === GOAL, i;
    for (i = 0; i < GOAL; i++) stars += '<svg viewBox="0 0 24 24" class="star' + (i < c.stars ? " on" : "") + '"><path d="' + STAR + '"/></svg>';
    var btn = function (what, text, cls) { return '<button type="button" class="' + cls + '" data-star="' + what + '" data-id="' + esc(c.id) + '">' + text + "</button>"; };
    return '<article class="panel"><h3>' + esc(c.goal) + '</h3><p class="starrow" role="img" aria-label="' + c.stars + " of " + GOAL + ' stars">' + stars + "</p><p>" + (full ? "<strong>Five stars!</strong> Time for: " + esc(c.prize) : "After 5 stars: " + esc(c.prize)) + (c.won ? ' <span class="small">Reached ' + c.won + (c.won === 1 ? " time" : " times") + " before.</span>" : "") + '</p><p class="acts">' +
      (full ? btn("again", "Start again", "btn") : btn("add", "Give a star", "btn")) + (c.stars ? btn("undo", "Take back", "linkbtn") : "") + btn("end", "End chart", "linkbtn") + "</p></article>";
  }

  function draw() {
    var s = load(), t = dayKey(new Date());
    if (diaryToday() && (s.days[t] || []).indexOf("diary") < 0) { (s.days[t] = s.days[t] || []).unshift("diary"); memory = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* blocked */ } }
    var today = s.days[t] || [], fun = today.indexOf("fun") > -1, done = today.filter(function (x) { return x !== "fun"; }), p = progress(s), b = book(s, milestones()), f = document.activeElement, had = f && f.closest("#steps") && f.value;
    $("quest").innerHTML = "<span data-icon>" + ART.icon(FUN[at][1]) + "</span><div><h3>Today's little adventure</h3><p>" + FUN[at][0] + '</p><p class="acts">' + (fun ? '<strong>Done. That\'s one spark.</strong><button type="button" class="linkbtn" data-fun="undo">Undo</button>' :
      '<button type="button" class="btn" data-fun="done">We did it</button><button type="button" class="linkbtn" data-fun="other">Try another</button>') + "</p></div>";
    $("rays").innerHTML = rays(done.length);
    $("steps").innerHTML = STEPS.map(function (x) {
      return "<li><span data-icon>" + ART.icon(STEP_PICS[x[0]]) + '</span><label class="tick"><input type="checkbox" value="' + x[0] + '"' + (done.indexOf(x[0]) > -1 ? " checked" : "") + "><span><strong>" + x[1] + "</strong><br>" + x[2] + "</span></label>" + (x[3] ? '<a href="' + x[3] + '">Open the diary</a>' : "") + "</li>";
    }).join("");
    if (had) $("steps").querySelector('[value="' + had + '"]').focus();
    $("stepsSay").innerHTML = (done.length === STEPS.length ? "<strong>All five. Well done, both of you.</strong> " : "") + (p.days ? "You've taken time for this on " + count(p.days, "day") + "." + (p.next ? " Next mark: " + p.next[1] + "." : "") : "Your first step counts as day one.");
    $("bookSay").innerHTML = "You have " + count(b.sparks, "spark") + ". " + (b.full ? "<strong>Every sticker is gold. What a book!</strong>" : b.ready ? "<strong>Your child can choose " + count(b.ready, "sticker") + " now.</strong>" : count(b.more, "more spark") + " until the next sticker.");
    $("book").innerHTML = STICKERS.map(function (x) {
      var n = s.picked.filter(function (y) { return y === x[0]; }).length, inner = ART.icon(x[0]) + "<span>" + x[1] + (n > 1 ? ", gold" : "") + "</span>";
      return '<li class="' + (n ? n > 1 ? "got gold" : "got" : "") + '">' + (b.ready && n < 2 ? '<button type="button" data-pick="' + x[0] + '" data-name="' + x[1] + '" aria-label="' + (n ? "Turn the " + x[1].toLowerCase() + " gold" : "Choose the " + x[1].toLowerCase()) + '">' + inner + "</button>" : "<div>" + inner + (n ? "" : '<span class="sr">, not chosen yet</span>') + "</div>") + "</li>";
    }).join("");
    $("charts").innerHTML = s.charts.map(chart).join("");
    form.hidden = s.charts.length >= MAX;
  }
  addEventListener("storage", function (e) { if (e.key === KEY || e.key === "ss-health" || e.key === "ss-milestones" || e.key === null) { memory = null; draw(); } });
  document.addEventListener("ss-milestones", draw);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) draw(); });
  draw();
})();
