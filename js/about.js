// The "needs wheel" on the About page. The people are made-up examples, not real cases.
(function () {
  "use strict";
  var AREAS = ["Talking", "Social rules", "Change", "Senses", "Movement", "Attention", "Daily tasks"];
  var WORD = ["", "very little", "a little", "some", "a lot of", "a great deal of"];
  var PEOPLE = [
    { name: "A chatty 7-year-old", pic: "chatty", needs: [1, 4, 5, 5, 3, 3, 2], text: "Talks nonstop about planets. Loud rooms and changed plans are very hard." },
    { name: "A quiet 15-year-old", pic: "tablet", needs: [5, 3, 2, 4, 2, 2, 5], text: "Speaks with a tablet. Copes well with change, and needs help with washing and dressing." },
    { name: "An office worker, 38", pic: "office", needs: [1, 4, 3, 3, 1, 4, 2], text: "Lives independently. Office chat and keeping track of tasks are exhausting." }
  ];
  var svg = document.getElementById("wheel"), cap = document.getElementById("wheelText"), box = document.getElementById("people");
  var CX = 220, CY = 200, IN = 22, STEP = 24, now = [0, 0, 0, 0, 0, 0, 0], frame;
  var still = matchMedia("(prefers-reduced-motion: reduce)");

  function at(r, deg) { var a = (deg - 90) * Math.PI / 180; return (CX + r * Math.cos(a)).toFixed(1) + " " + (CY + r * Math.sin(a)).toFixed(1); }
  function wedge(i, v) {
    var w = 360 / AREAS.length, a = i * w - w / 2 + 2, b = a + w - 4, r = IN + STEP * v;
    return "M" + at(IN, a) + "L" + at(r, a) + "A" + r + " " + r + " 0 0 1 " + at(r, b) + "L" + at(IN, b) + "A" + IN + " " + IN + " 0 0 0 " + at(IN, a) + "Z";
  }
  svg.innerHTML = [1, 2, 3, 4, 5].map(function (n) { return '<circle class="ring" cx="' + CX + '" cy="' + CY + '" r="' + (IN + STEP * n) + '"/>'; }).join("") +
    AREAS.map(function (a, i) {
      var p = at(IN + STEP * 5 + 16, i * 360 / AREAS.length).split(" "), x = +p[0] - CX;
      return '<path fill="var(--a' + [1, 2, 3, 5, 6, 8, 9][i] + ')"/><text x="' + p[0] + '" y="' + (+p[1] + 5) + '" text-anchor="' + (Math.abs(x) < 10 ? "middle" : x > 0 ? "start" : "end") + '">' + a + "</text>";
    }).join("");
  var paths = svg.querySelectorAll("path");
  function paint(v) { now = v; v.forEach(function (n, i) { paths[i].setAttribute("d", wedge(i, n)); }); }
  function show(p) {
    cancelAnimationFrame(frame);
    box.querySelectorAll("button").forEach(function (b, i) { b.setAttribute("aria-pressed", PEOPLE[i] === p); });
    cap.innerHTML = (window.ART ? ART.pic(p.pic) : "") + "<span><strong>" + p.text + '</strong> <span class="small">A bigger slice means more support is needed.</span><span class="sr"> Needs ' +
      AREAS.map(function (a, i) { return WORD[p.needs[i]] + " support with " + a.toLowerCase(); }).join(", ") + ".</span></span>";
    if (still.matches || document.hidden) { paint(p.needs); return; }
    var from = now.slice(), t0 = performance.now();
    (function tick(t) {
      var k = Math.min(1, Math.max(0, (t - t0) / 450)), e = 1 - Math.pow(1 - k, 3);
      paint(p.needs.map(function (n, i) { return from[i] + (n - from[i]) * e; }));
      if (k < 1) frame = requestAnimationFrame(tick);
    })(t0);
  }
  PEOPLE.forEach(function (p) {
    var b = document.createElement("button");
    b.type = "button"; b.textContent = p.name; b.className = "pick";
    b.onclick = function () { show(p); };
    box.append(b);
  });
  show(PEOPLE[0]);
})();
