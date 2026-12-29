// Signs checker. Runs entirely in the browser; answers are never stored or sent.
// This is an original, unvalidated checklist. It is NOT the M-CHAT-R/F, AQ, RAADS-R or any other
// licensed test. Don't copy items from those in here without permission from their authors.
(function () {
  "use strict";
  var OPTS = {
    skill: [["0", "Yes"], ["1", "Sometimes"], ["2", "Not yet"], ["u", "Not sure"]],
    sign: [["2", "Often"], ["1", "Sometimes"], ["0", "Rarely or never"], ["u", "Not sure"]],
    yesno: [["2", "Yes"], ["0", "No"], ["u", "Not sure"]]
  };

  // Under 6: skills shown only once a child has reached the age in "by" (months).
  // "until" drops early items when later ones cover them.
  var SKILLS = [
    { id: "calm", by: 2, until: 8, t: "Calms when spoken to or picked up", miss: "Doesn't calm when spoken to or picked up" },
    { id: "smile", by: 2, until: 8, t: "Smiles when you talk to or smile at them", miss: "Doesn't smile back at people" },
    { id: "watch", by: 2, until: 8, t: "Watches you as you move", miss: "Doesn't watch people as they move" },
    { id: "loud", by: 2, until: 17, t: "Reacts to loud sounds", miss: "Doesn't react to loud sounds" },
    { id: "sounds", by: 4, until: 11, t: "Makes sounds back when you talk to them", miss: "Doesn't make sounds back when spoken to" },
    { id: "laugh", by: 6, until: 11, t: "Laughs and takes turns making sounds with you", miss: "Doesn't laugh or take turns making sounds" },
    { id: "name", by: 9, until: 71, t: "Looks when you call their name", eg: "Most times, when not deeply busy", miss: "Doesn't respond to their name" },
    { id: "face", by: 9, until: 35, t: "Shows feelings on their face", eg: "Happy, sad, angry, surprised", miss: "Shows few facial expressions" },
    { id: "games", by: 12, until: 35, t: "Plays simple back-and-forth games", eg: "Pat-a-cake or peek-a-boo", miss: "Doesn't play simple interactive games" },
    { id: "gesture", by: 12, until: 47, t: "Uses gestures", eg: "Waving goodbye, reaching up, nodding", miss: "Uses few or no gestures" },
    { id: "share", by: 15, until: 71, t: "Shows you things they like, just to share", miss: "Doesn't share interests by showing things" },
    { id: "point", by: 18, until: 47, t: "Points to show you something interesting", eg: "Not only to ask for something", miss: "Doesn't point to show interest" },
    { id: "words", by: 18, until: 23, t: "Tries to say three or more words besides “mama” and “dada”", miss: "Says fewer than three words" },
    { id: "two", by: 24, until: 71, t: "Puts two or more words together", eg: "“More milk”", miss: "Doesn't put two words together" },
    { id: "hurt", by: 24, until: 71, t: "Notices when others are hurt or upset", miss: "Doesn't notice when others are hurt or upset" },
    { id: "join", by: 36, until: 71, t: "Notices other children and joins them to play", miss: "Doesn't notice or join other children in play" },
    { id: "pretend", by: 48, until: 71, t: "Pretends to be someone or something else", eg: "A teacher, superhero or dog", miss: "Doesn't pretend to be someone or something else" },
    { id: "perform", by: 60, until: 71, t: "Sings, dances or acts for you", miss: "Doesn't sing, dance or act for others" }
  ];
  var EARLY_SIGNS = [
    { id: "lines", t: "Lines up toys or objects, and gets upset if the order changes" },
    { id: "same", t: "Plays with a toy in the same way every time, or focuses on one part of it", eg: "Spinning the wheels of a car" },
    { id: "change", t: "Gets very upset by small changes" },
    { id: "moves", t: "Flaps hands, rocks, or spins in circles" },
    { id: "sense", t: "Reacts strongly, or hardly at all, to sound, smell, taste, texture or light" },
    { id: "echo", t: "Repeats words or phrases over and over", by: 18 }
  ];
  var CHILD = [
    { id: "friends", a: "s", t: "Finds it hard to make or keep friends" },
    { id: "chat", a: "s", t: "Has one-sided conversations, or struggles with back-and-forth" },
    { id: "literal", a: "s", t: "Takes words literally and misses jokes, hints or sarcasm" },
    { id: "cues", a: "s", t: "Misreads facial expressions, tone of voice or body language" },
    { id: "eye", a: "s", t: "Uses eye contact or gestures differently from other children" },
    { id: "interest", a: "p", t: "Has very strong interests that crowd out most other things" },
    { id: "change", a: "p", t: "Is very upset by changes of plan or broken rules" },
    { id: "moves", a: "p", t: "Repeats movements, sounds or phrases", eg: "Flapping, pacing, repeating lines from shows" },
    { id: "sense", a: "p", t: "Is overwhelmed by, or seeks out, certain sounds, lights, textures or smells" },
    { id: "routine", a: "p", t: "Needs things done in a certain order or way" }
  ];
  var TEEN = [
    { id: "different", a: "s", t: "Finds unwritten social rules confusing", eg: "Group chats, flirting, when to join in" },
    { id: "chat", a: "s", t: "Finds small talk or back-and-forth conversation hard work" },
    { id: "cues", a: "s", t: "Misses hints, sarcasm or how someone feels" },
    { id: "friends", a: "s", t: "Finds friendships hard to start or keep up" },
    { id: "mask", a: "s", t: "Copies others or rehearses what to say in order to fit in" },
    { id: "interest", a: "p", t: "Has deep interests that take up much of the day" },
    { id: "change", a: "p", t: "Gets very stressed by sudden changes" },
    { id: "routine", a: "p", t: "Relies on set routines or ways of doing things" },
    { id: "moves", a: "p", t: "Uses repeated movements or sounds to stay calm or focus", eg: "Rocking, tapping, pacing, humming" },
    { id: "sense", a: "p", t: "Is overwhelmed by noise, light, touch, smells or crowds" }
  ];
  var ADULT = [
    { id: "smalltalk", a: "s", t: "Small talk feels confusing or draining" },
    { id: "hints", a: "s", t: "Hints, sarcasm or office politics are easy to miss" },
    { id: "turn", a: "s", t: "It's hard to know when to speak, or when to stop" },
    { id: "friends", a: "s", t: "Friendships or relationships are hard to start or keep up" },
    { id: "mask", a: "s", t: "Fitting in takes rehearsing, copying others or hiding natural reactions" },
    { id: "change", a: "p", t: "Unexpected changes are very upsetting" },
    { id: "routine", a: "p", t: "The day depends on set routines or ways of doing things" },
    { id: "interest", a: "p", t: "Interests are unusually deep or absorbing" },
    { id: "moves", a: "p", t: "Repeated movements help with calm or focus", eg: "Rocking, tapping, pacing, fidgeting" },
    { id: "sense", a: "p", t: "Everyday noise, light, textures or smells are hard to bear" }
  ];

  function itemsFor(age) {
    if (typeof age === "number") {
      var k = SKILLS.filter(function (i) { return age >= i.by && age <= i.until; }).map(function (i) { return mk(i, "skill", "s"); });
      if (age >= 12) k = k.concat(EARLY_SIGNS.filter(function (i) { return age >= (i.by || 0); }).map(function (i) { return mk(i, "sign", "p"); }));
      if (age >= 4) k.push({ id: "loss", kind: "yesno", area: "x", t: "Has lost words, babbling, gestures or social skills they used to have", miss: "Has lost skills they used to have" });
      return k;
    }
    var set = { child: CHILD, teen: TEEN, adult: ADULT }[age].map(function (i) { return mk(i, "sign", i.a); });
    set.push({ id: "since", kind: "yesno", area: "x", t: "Signs like these have been there since early childhood", miss: "Present since early childhood" });
    set.push({ id: "impact", kind: "yesno", area: "x", t: "They make school, work, home life or friendships harder", miss: "Makes daily life harder" });
    return set;
  }
  function mk(i, kind, area) { return { id: i.id, kind: kind, area: area, t: i.t, eg: i.eg, miss: i.miss || i.t }; }

  // Returns {level, count, lost, recent}. Rules are explained to the reader on the page.
  function score(age, items, ans) {
    var soc = 0, pat = 0, socStrong = 0, patStrong = 0, unsure = 0;
    items.forEach(function (i) {
      var v = ans[i.id];
      if (v === "u") { unsure++; return; }
      v = +v;
      if (i.area === "s") { soc += v; if (v === 2) socStrong++; }
      if (i.area === "p") { pat += v; if (v === 2) patStrong++; }
    });
    var r = { lost: ans.loss === "2", recent: ans.since === "0", level: "watch" };
    if (typeof age === "number") {
      if (r.lost || (age >= 9 && (socStrong >= 2 || (socStrong >= 1 && patStrong >= 1)))) r.level = "act";
      else if (socStrong >= 1 || soc >= 2 || pat >= 3) r.level = "talk";
    } else {
      if (socStrong >= 3 && patStrong >= 2 && !r.recent) r.level = "act";
      else if (soc + pat >= 5) r.level = "talk";
    }
    if (r.level === "watch" && unsure >= items.length / 3) r.level = "unsure";
    return r;
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { itemsFor: itemsFor, score: score }; return; }

  var esc = SS.esc, form = document.getElementById("checkForm"), sel = document.getElementById("ageSel"), out = document.getElementById("out");
  var qs = document.getElementById("questions"), submit = document.getElementById("submitRow"), err = document.getElementById("err");
  var opts = '<option value="">Choose an age</option><optgroup label="Under 3 years">';
  for (var m = 0; m < 36; m++) opts += '<option value="' + m + '">' + (m === 0 ? "Under 1 month" : m + (m === 1 ? " month" : " months")) + "</option>";
  opts += '</optgroup><optgroup label="3 years and older"><option value="36">3 years</option><option value="48">4 years</option><option value="60">5 years</option><option value="child">6 to 12 years</option><option value="teen">13 to 17 years</option><option value="adult">18 or older</option></optgroup>';
  sel.innerHTML = opts;
  var items = [], age = null;

  sel.onchange = function () {
    out.innerHTML = ""; err.textContent = "";
    age = sel.value === "" ? null : (isNaN(sel.value) ? sel.value : +sel.value);
    submit.hidden = true;
    if (age === null) { qs.innerHTML = ""; return; }
    if (age < 2) {
      qs.innerHTML = '<div class="note"><p><strong>It\'s too early to check.</strong> Autism can\'t be recognized at this age. Keep the 1-month and 2-month checkups, and call the doctor about any worry with feeding, hearing, movement or alertness.</p><p><a href="ages.html#newborn">What to expect from birth to 3 months</a></p></div>';
      return;
    }
    items = itemsFor(age);
    var intro = age < 9 ? "These questions are about general development. Autism can't be checked reliably before about 9 months." :
      typeof age === "number" ? "Think about what your child usually does, not their best or worst day." :
      age === "adult" ? "Answer for yourself, or for someone you know well." : "Think about the past six months. If you can, answer together.";
    qs.innerHTML = "<p>" + intro + "</p>" + items.map(function (i) {
      return '<fieldset class="q" data-id="' + i.id + '"><legend>' + esc(i.t) + (i.eg ? '<span class="eg">' + esc(i.eg) + "</span>" : "") + '</legend><div class="opts">' + OPTS[i.kind].map(function (o) {
        return '<label><input type="radio" name="' + i.id + '" value="' + o[0] + '"><span>' + o[1] + "</span></label>";
      }).join("") + "</div></fieldset>";
    }).join("");
    submit.hidden = false;
  };

  form.onsubmit = function (e) {
    e.preventDefault();
    var ans = {}, first = null;
    items.forEach(function (i) {
      var c = form.querySelector('input[name="' + i.id + '"]:checked'), f = qs.querySelector('[data-id="' + i.id + '"]');
      f.classList.toggle("missing", !c);
      if (c) ans[i.id] = c.value; else if (!first) first = f;
    });
    if (first) { err.textContent = "Some questions still need an answer. “Not sure” is fine."; first.querySelector("input").focus(); return; }
    err.textContent = "";
    show(score(age, items, ans), ans);
  };

  var HEAD = {
    act: ["Ask for an evaluation now", "Your answers include several signs that professionals look into. Many children and adults with these signs are autistic, and some turn out to have something else. An evaluation is how you find out."],
    talk: ["Talk to a doctor about this", "Your answers include some signs worth discussing. They can have many causes, including hearing, language, anxiety or ADHD."],
    unsure: ["Watch a little longer, then check again", "You weren't sure about many of these. Watch for them over the next two weeks, or ask a teacher, relative or partner what they notice."],
    watch: ["Nothing here stands out today", "That's only what this short list can tell you. It can miss autism. If something worries you, trust that and ask a doctor anyway."]
  };

  function show(r, ans) {
    var num = typeof age === "number", h = HEAD[r.level].slice();
    if (age < 9 && r.level === "talk") h[1] = "One or more early skills aren't there yet. Many babies catch up, but a doctor should check hearing and development.";
    if (r.lost) h = ["Call the doctor this week", "Losing words, gestures or social skills should be checked promptly at any age. Don't wait for the next regular visit."];
    var noted = items.filter(function (i) { return i.area !== "x" && (ans[i.id] === "1" || ans[i.id] === "2"); });
    var steps = [];
    if (num) {
      steps.push(r.level === "watch" || r.level === "unsure" ? "Keep regular checkups, including autism screening at 18 and 24 months." : "Call your child's doctor. Say: “I'm worried about my child's development and I'd like a referral for an autism evaluation.”");
      if (r.level === "act" || r.level === "talk") {
        steps.push("Ask for a full hearing test.");
        steps.push(age < 36 ? "Call your state's early intervention program yourself. It's free to be evaluated, and you don't need a diagnosis." : "Write to your public school district and ask for a full special education evaluation. It's free.");
      }
      if (age >= 16 && age <= 30) steps.push("Take the official M-CHAT-R toddler screening at mchatscreen.com (ages 16 to 30 months). It's a tested tool that doctors use.");
    } else if (age === "adult") {
      steps.push("Ask your doctor or insurer for a psychologist or psychiatrist who evaluates adults for autism.");
      steps.push("Write down childhood examples, and ask a parent or sibling what they remember.");
      steps.push("Mention mood, anxiety, attention and sleep too. They can overlap with autism.");
    } else {
      steps.push("Ask the doctor for a referral to a developmental pediatrician, child psychologist or child psychiatrist.");
      steps.push("Write to the school and ask for a full special education evaluation. It's free.");
      steps.push("Ask about anxiety, mood, ADHD, learning and bullying as well.");
    }
    if (r.recent && !num) steps.unshift("You said these signs are not from early childhood. Autism starts early in life, so a recent change needs its own medical check. See a doctor soon.");
    var bucket = num || age === "child" ? "child" : age;
    var label = sel.options[sel.selectedIndex].text;
    out.innerHTML = '<div class="result ' + r.level + '"><h2 tabindex="-1">' + h[0] + "</h2><p>" + h[1] + '</p><p><strong>This is not a diagnosis.</strong> Only a trained professional can diagnose autism.</p></div>' +
      '<div class="cols gap"><div><h3>What to do next</h3><ol>' + steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>" +
      (age === "teen" || age === "adult" ? '<p class="note"><strong>Feeling hopeless or thinking about suicide?</strong> Call or text <a href="tel:988">988</a> any time. It\'s free.</p>' : "") +
      (age >= 16 && age <= 30 ? '<p><a href="https://www.mchatscreen.com/" target="_blank" rel="noopener">Open the official M-CHAT-R site</a></p>' : "") + "</div>" +
      '<div class="panel"><h3>Notes for the doctor</h3><p>Age: ' + label + ". Checked on " + new Date().toLocaleDateString("en-US") + ".</p>" +
      (r.lost ? "<p><strong>Reported loss of skills.</strong></p>" : "") +
      (noted.length ? "<ul>" + noted.map(function (i) { return "<li>" + esc(i.miss) + (ans[i.id] === "1" ? (i.kind === "skill" ? " (does it sometimes)" : " (sometimes)") : "") + "</li>"; }).join("") + "</ul>" : "<p>No signs marked.</p>") +
      (num ? "" : "<p>Since early childhood: " + yn(ans.since) + ". Makes daily life harder: " + yn(ans.impact) + ".</p>") +
      '<label for="own" class="noprint">Add your own examples</label><textarea id="own" rows="4"></textarea><p class="small">From NeuroShine, an information website. Not a validated screening test.</p></div></div>' +
      '<div class="row noprint"><button type="button" class="btn" id="print">Print or save as PDF</button><a class="btn alt" href="care.html#age=' + bucket + '">Find care in your state</a></div>';
    document.getElementById("print").onclick = function () { window.print(); };
    out.querySelector("h2").focus({ preventScroll: true });
    out.scrollIntoView();
  }
  function yn(v) { return v === "2" ? "yes" : v === "0" ? "no" : "not sure"; }
})();
