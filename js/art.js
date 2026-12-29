// Original cartoon people, objects and scenes, drawn as SVG. Nothing here is copied or downloaded.
// Movement comes from the "Pictures" part of css/style.css, and only runs while <html> has the class "moving".
(function () {
  "use strict";
  var INK = "#33283a", SKIN = ["#ffe1cb", "#f2bf98", "#c78b61", "#8f5d3f"], SHADE = ["#f3b79b", "#d99a72", "#a06a46", "#6d432b"];

  function g(at, inner, cls) { return "<g" + (at ? ' transform="' + at + '"' : "") + (cls ? ' class="' + cls + '"' : "") + ">" + inner + "</g>"; }
  function move(x, y, inner, cls) { return g("translate(" + x + " " + y + ")", cls ? g("", inner, cls) : inner); }
  function p(d, fill, extra) { return '<path d="' + d + '" fill="' + (fill || "none") + '" ' + (extra || "") + "/>"; }
  function line(d, color, w) { return p(d, "none", 'stroke="' + color + '" stroke-width="' + (w || 3) + '" stroke-linecap="round" stroke-linejoin="round"'); }
  function shape(d, fill, w) { return p(d, fill, 'stroke="' + INK + '" stroke-width="' + (w || 2) + '" stroke-linejoin="round"'); }
  function dot(x, y, r, fill, extra) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (extra || "") + "/>"; }
  function ball(x, y, r, fill) { return dot(x, y, r, fill, 'stroke="' + INK + '" stroke-width="2"'); }
  function oval(x, y, rx, ry, fill, extra) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '" ' + (extra || "") + "/>"; }
  function box(x, y, w, h, r, fill, extra) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + fill + '" stroke="' + INK + '" stroke-width="2" ' + (extra || "") + "/>"; }
  function flat(x, y, w, h, r, fill, extra) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + fill + '" ' + (extra || "") + "/>"; }
  // An arm or leg: a thick round line with an outline behind it
  function limb(d, color, w) { return line(d, INK, w + 4) + line(d, color, w); }

  /* ---------- People ---------- */
  var CAP = "M-43 6C-50-56 50-56 43 6Z";
  var BACK = {
    cap: CAP,
    spiky: "M-41 12L-52 2-45-6-56-20-44-24-48-43-32-40-26-58-11-46 4-63 13-46 32-55 31-39 50-38 43-22 54-10 45-4 50 12Z",
    bob: "M-45-8C-50-58 50-58 45-8 47 16 48 26 41 36 30 40-30 40-41 36-48 26-47 16-45-8Z",
    long: "M-45-8C-50-58 50-58 45-8 48 24 52 52 48 76 40 70 36 78 28 74L-28 74C-36 78-40 70-48 76-52 52-48 24-45-8Z",
    curly: "M-44 14C-58 10-58-8-50-14-60-28-48-44-36-42-32-58-10-60-2-52 8-62 30-58 34-44 50-46 60-28 50-14 58-8 58 10 44 14Z",
    hijab: "M-46-4C-50-58 50-58 46-4 48 24 44 40 40 52L-40 52C-44 40-48 24-46-4Z"
  };
  var FRONT = {
    fringe: "M-40 10C-47-50 47-50 40 10 37 1 34-7 30-13L25-1 15-17 7-3-3-18-11-3-20-16-26 0-32-12C-35-6-38 2-40 10Z",
    swept: "M-40 10C-48-52 48-54 41 10 38 2 36-6 33-13 20-10 4-16-5-27-11-14-24-6-34-6-37-1-39 4-40 10Z",
    part: "M-41 14C-48-52 48-52 41 14 39-2 26-18 1-30-24-18-39-2-41 14Z",
    grey: "M-41 6C-46-46 46-46 41 6 38-8 30-19 20-22 8-19-8-19-20-22-30-19-38-8-41 6Z"
  };
  function eyes(kind, iris) {
    if (kind === "happy") return line("M-22 11q7-9 14 0M8 11q7-9 14 0", INK, 3);
    if (kind === "sleep") return line("M-22 8q7 7 14 0M8 8q7 7 14 0", INK, 2.6);
    return [-15, 15].map(function (x) {
      return move(x, 9, oval(0, 0, 7, 10, "#fff") + oval(0, .5, 6.200, 9.300, INK) + oval(0, 3, 5, 6, iris || "#5b7fb5") + oval(0, 1, 2.600, 3.600, INK) +
        dot(-2, -4, 2.700, "#fff") + dot(2.300, 4.500, 1.400, "#fff") + line(x < 0 ? "M-9-5Q-1-13 7-8" : "M9-5Q1-13-7-8", INK, 2.600), "blink");
    }).join("");
  }
  // o: skin 0-3, hair color, style, front, eyes, iris, mouth
  function head(o) {
    var s = o.skin || 0, hair = o.hair || "#4a3428", st = o.style || "cap", out = "";
    if (st === "pony") out += move(34, -26, shape("M0-6C34-16 42 24 28 60 22 44 16 26-4 12Z", hair), "sway");
    if (st === "buns") out += ball(-33, -40, 15, hair) + ball(33, -40, 15, hair);
    if (st === "bun") out += ball(0, -54, 15, hair);
    out += shape(BACK[st] || CAP, hair);
    if (st !== "hijab") out += ball(-37, 9, 6, SKIN[s]) + ball(37, 9, 6, SKIN[s]);
    out += shape("M-36-8C-37 20-19 38 0 39 19 38 37 20 36-8 35-42-35-42-36-8Z", SKIN[s]);
    if (st !== "hijab" && !o.front) out += p("M-35-6C-30 4-28 4-25 5L-19-10-11 3-2-12 8 3 16-11 25 5 35-6C32-38-32-38-35-6Z", SHADE[s], 'opacity=".45"');
    out += oval(-24, 21, 6.500, 4, "#f0786e", 'opacity=".5"') + oval(24, 21, 6.500, 4, "#f0786e", 'opacity=".5"');
    out += eyes(o.eyes, o.iris) + line("M-21-7q6-4 12-1M9-8q6-3 12 1", o.style === "hijab" ? "#4a3428" : hair, 2.200);
    out += o.mouth === "open" ? shape("M-7 24q7-2 14 0 0 10-7 10t-7-10Z", "#b5434a", 1.800) : o.mouth === "calm" ? line("M-4 27h8", INK, 2.200) : line("M-6 25q6 6 12 0", INK, 2.200);
    if (st === "hijab") out += p("M-46-4C-50-58 50-58 46-4 48 24 44 40 40 52L-40 52C-44 40-48 24-46-4ZM-32 0C-32 24-16 36 0 37 16 36 32 24 32 0 30-34-30-34-32 0Z", hair, 'fill-rule="evenodd" stroke="' + INK + '" stroke-width="2"') + line("M-30 46Q0 58 30 44", INK, 1.600);
    else out += shape(FRONT[o.front || "fringe"], hair) + line("M-23-32Q-6-41 13-37", "#fff", 4).replace("/>", ' opacity=".35"/>');
    if (o.phones) out += line("M-42 4C-46-60 46-60 42 4", INK, 9) + line("M-42 4C-46-60 46-60 42 4", o.phones, 5) + box(-52, -6, 15, 28, 7, o.phones) + box(37, -6, 15, 28, 7, o.phones);
    if (o.glasses) out += '<g fill="none" stroke="' + INK + '" stroke-width="2.4"><circle cx="-15" cy="9" r="12"/><circle cx="15" cy="9" r="12"/><path d="M-3 8q3-2 6 0"/></g>';
    if (o.beard) out += p("M-34 8C-33 32-16 42 0 42 16 42 33 32 34 8 28 20 20 20 0 18-20 20-28 20-34 8Z", hair, 'opacity=".95"') + line("M-6 27q6 5 12 0", "#fff", 2.500);
    if (o.cap) out += shape("M0-62L58-42 0-22-58-42Z", "#2b3560") + line("M44-40v26", "#f6c768", 3) + dot(44, -12, 4, "#f6c768");
    return out;
  }
  // A hand reaching to (hx, hy), holding a.hold, from a shoulder, bending through (bx, by). Measured from the feet of the person.
  function arm(a, o) {
    var sx = a.side * 19, sy = -74, bx = (a.bend ? a.bend[0] : a.side * 34) - sx, by = (a.bend ? a.bend[1] : -56) - sy, hx = a.to[0] - sx, hy = a.to[1] - sy;
    return move(sx, sy, limb("M0 0Q" + bx + " " + by + " " + hx + " " + hy, o.wear === "coat" ? "#fbfdff" : o.top || "#e79a52", 11) + ball(hx, hy, 7, SKIN[o.skin || 0]) + (a.hold ? move(hx, hy, a.hold) : ""), a.cls);
  }
  // o also takes: x, y (feet), s (size), flip, top, legs, arms, wear ("dress", "coat", "apron"), sit
  function person(o) {
    var top = o.top || "#e79a52", legs = o.legs || "#3d4d7a", body = "", low = "", arms = o.arms || [{ side: -1, to: [-31, -40] }, { side: 1, to: [31, -40] }];
    if (!o.half) low = (o.wear === "dress" ? limb("M-10-30V-8M10-30V-8", SKIN[o.skin || 0], 9) : limb("M-10-34V-8M10-34V-8", legs, 13)) + shape("M-22 0C-22-11-3-11-3 0ZM22 0C22-11 3-11 3 0Z", o.shoes || "#f4f4f8");
    if (o.wear === "dress") body = shape("M-15-82C-26-80-27-66-30-30Q0-20 30-30C27-66 26-80 15-82Z", top) + line("M-29-38Q0-28 29-38", "#fff", 3);
    else if (o.wear === "coat") body = shape("M-16-82C-28-80-28-60-30-20H30C28-60 28-80 16-82Z", "#fbfdff") + p("M-9-82L0-58 9-82Z", top) + line("M0-58V-22M-20-40h10", INK, 1.800) + line("M-11-80Q-14-56 0-54 14-56 11-80", "#4d8f9b", 3) + ball(0, -50, 4, "#f6c768");
    else body = shape("M-15-82C-26-80-26-62-27-32Q0-26 27-32C26-62 26-80 15-82Z", top) + (o.mark || "");
    if (o.wear === "apron") body += shape("M-13-70H13V-52L20-30H-20L-13-52Z", "#fff6e4");
    var neck = flat(-7, -90, 14, 14, 5, SHADE[o.skin || 0]);
    return g("translate(" + o.x + " " + o.y + ") scale(" + (o.flip ? -1 : 1) * (o.s || 1) + " " + (o.s || 1) + ")", (o.half ? "" : oval(0, 1, 34, 6, "#000", 'opacity=".18"')) + low +
      g("", arms.filter(function (a) { return a.behind; }).map(function (a) { return arm(a, o); }).join("") + neck + body + move(0, -118, head(o), o.nod ? "nod" : "") +
        arms.filter(function (a) { return !a.behind; }).map(function (a) { return arm(a, o); }).join(""), "breathe"));
  }
  var WAVE = { side: 1, to: [48, -112], bend: [46, -76], cls: "wave" };

  /* ---------- Objects ---------- */
  function heart(x, y, s, c, cls) { return g("translate(" + x + " " + y + ") scale(" + s + ")", g("", p("M0 12C-22-2-14-18 0-8 14-18 22-2 0 12Z", c || "#f08a9b"), cls || "rise")); }
  function spark(x, y, s, c) { return g("translate(" + x + " " + y + ") scale(" + s + ")", g("", p("M0-12Q2-2 12 0 2 2 0 12-2 2-12 0-2-2 0-12Z", c || "#ffe6a6"), "twinkle")); }
  function cloud(x, y, s, o) { return g("translate(" + x + " " + y + ") scale(" + s + ")", g("", p("M-70 20C-96 20-92-12-66-10-62-40-22-44-10-24 4-46 46-36 44-10 74-14 82 20 52 20Z", "#fff", 'opacity="' + (o || ".9") + '"'), "drift")); }
  function steam(x, y) { return move(x, y, line("M-12 0c-6-8 6-12 0-22M0-4c-6-8 6-12 0-22M12 0c-6-8 6-12 0-22", "#fff", 3), "steam"); }
  // A tiny happy face for foods and other friendly things
  function smile(x, y, s) { return g("translate(" + x + " " + y + ") scale(" + (s || 1) + ")", dot(-8, 0, 2.200, INK) + dot(8, 0, 2.200, INK) + line("M-3 3q3 3.500 6 0", INK, 1.800) + oval(-13, 4, 3, 1.800, "#f0786e", 'opacity=".6"') + oval(13, 4, 3, 1.800, "#f0786e", 'opacity=".6"')); }
  function bowl(x, y, s) { return g("translate(" + x + " " + y + ") scale(" + s + ")", steam(0, -20) + oval(0, -12, 34, 8, "#fff2d2", 'stroke="' + INK + '" stroke-width="2"') + dot(-12, -13, 4, "#e8714a") + dot(4, -14, 4, "#6fa35c") + dot(16, -12, 3.500, "#f6c768") + shape("M-36-12H36C36 12 18 20 0 20S-36 12-36-12Z", "#5c8fc0") + smile(0, 3)); }
  function apple(x, y, s) { return g("translate(" + x + " " + y + ") scale(" + s + ")", line("M0-16q0-8 5-11", "#6b4a2f", 3) + shape("M3-22q10-8 17-1-8 8-17 1Z", "#7bb661", 1.600) + shape("M0-15C-12-24-27-12-22 5-18 20-8 22 0 18 8 22 18 20 22 5 27-12 12-24 0-15Z", "#e2574c") + smile(0, 2)); }
  function glass(x, y, s) { return g("translate(" + x + " " + y + ") scale(" + s + ")", shape("M-13-24H13L10 16H-10Z", "#eaf7ff") + p("M-11-10Q-5-14 0-10T11-10L9 14H-9Z", "#7cc4ea") + smile(0, 0, .8)); }
  function bubble(x, y, w, h, inner, left) { return move(x, y, shape("M" + (-w / 2 + 14) + " " + -h / 2 + "H" + (w / 2 - 14) + "q14 0 14 14V" + (h / 2 - 14) + "q0 14-14 14H" + (left ? -w / 2 + 40 : w / 2 - 22) + "l" + (left ? -16 : 10) + " 16 " + (left ? "-2" : "-28") + "-16H" + (-w / 2 + 14) + "q-14 0-14-14V" + (-h / 2 + 14) + "q0-14 14-14Z", "#fff") + inner, "float"); }
  function dots(c) { return [-16, 0, 16].map(function (x, i) { return move(x, 0, dot(0, 0, 5, c || "#265478"), "type t" + i); }).join(""); }
  function robot(x, y, s) {
    return g("translate(" + x + " " + y + ") scale(" + s + ")", oval(0, 2, 34, 6, "#000", 'opacity=".18"') + g("", line("M0-128V-146", INK, 4) + ball(0, -150, 7, "#f6c768") + limb("M-30-52Q-50-44-46-24", "#dfe9f2", 9) +
      move(30, -52, limb("M0 0Q22-6 24-32", "#dfe9f2", 9), "wave") + shape("M-26-64H26Q34-64 32-50L26-8Q24 0 14 0H-14Q-24 0-26-8L-32-50Q-34-64-26-64Z", "#f4f8fc") + heart(0, -32, .8, "#f08a9b", "pulse") +
      box(-46, -130, 92, 66, 28, "#f4f8fc") + box(-36, -120, 72, 46, 20, "#20344f") + move(-15, -99, oval(0, 0, 5.500, 8, "#7fe0e6"), "blink") + move(15, -99, oval(0, 0, 5.500, 8, "#7fe0e6"), "blink") + line("M-6-88q6 6 12 0", "#7fe0e6", 3), "breathe"));
  }
  function tree(x, y, s, c) { return g("translate(" + x + " " + y + ") scale(" + s + ")", limb("M0 0V-50M0-32L16-50", "#7a5540", 9) + move(0, -44, shape("M-44 0C-64-4-60-34-40-36-38-64-2-70 6-52 30-64 54-42 42-24 60-8 46 10 26 4 12 14-20 14-44 0Z", c || "#f5a9b8") + p("M-30-30Q-20-48-4-44M10-34q12-8 22 0", "none", 'stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"'), "sway")); }
  function hospital(x, y, s) {
    var win = ""; [0, 1].forEach(function (r) { [-78, -44, 28, 62].forEach(function (c) { win += box(c, -112 + r * 38, 18, 24, 4, (r + c) % 3 ? "#ffe6a6" : "#bfe3f2"); }); });
    return g("translate(" + x + " " + y + ") scale(" + s + ")", box(-96, -130, 192, 130, 8, "#fdfaf5") + box(-30, -164, 60, 164, 8, "#ffffff") + p("M-7-152h14v11h11v14H7v11H-7v-11h-11v-14h11Z", "#3f9a6b") + win + box(-17, -44, 34, 44, 6, "#7cc4ea") + line("M0-44V0", INK, 2) + shape("M-32-46H32L26-58H-26Z", "#e2705f"));
  }
  function calendar(x, y, s, cls) {
    var c = ""; for (var i = 0; i < 12; i++) c += flat(-37 + (i % 4) * 20, -14 + Math.floor(i / 4) * 19, 14, 13, 3, i === 6 ? "#f6c768" : "#dbe6ee");
    return g("translate(" + x + " " + y + ") scale(" + s + ")", g("", box(-48, -50, 96, 98, 12, "#fff") + shape("M-48-38Q-48-50-36-50H36Q48-50 48-38V-26H-48Z", "#e2705f") + line("M-24-58v14M24-58v14", INK, 5) + c + line("M7 10l5 5 9-11", "#2c7a55", 4), cls || "float"));
  }
  function pin(x, y, s, c) { return g("translate(" + x + " " + y + ") scale(" + s + ")", g("", shape("M0 0C-10-18-24-28-24-46A24 24 0 0 1 24-46C24-28 10-18 0 0Z", c || "#e2574c") + ball(0, -46, 9, "#fff"), "float")); }
  function blocks(x, y) { return move(x, y, box(-34, -30, 30, 30, 5, "#e2705f") + box(0, -30, 30, 30, 5, "#7cc4ea") + box(-18, -60, 30, 30, 5, "#f6c768") + p("M-19-9l6-14 6 14Z", "#fff") + dot(15, -15, 7, "#fff") + flat(-10, -52, 14, 14, 2, "#fff")); }
  function table(x, y, w) { return move(x, y, limb("M" + (-w / 2 + 16) + " 0V44M" + (w / 2 - 16) + " 0V44", "#a8714a", 9) + box(-w / 2, -8, w, 16, 7, "#d9a06c")); }
  function lamp(x, y) { return move(x, y, line("M0 0V-96", INK, 5) + oval(0, 0, 20, 5, INK) + p("M-60 0L-20-92H20L60 0Z", "#ffe6a6", 'opacity=".16"') + shape("M-14-128H14L28-94H-28Z", "#f6c768")); }
  function clock(x, y, r, cls) { return move(x, y, ball(0, 0, r, "#fff") + line("M0 " + -r * .62 + "V0", INK, 3.500) + g("", line("M0 0L" + r * .5 + " " + r * .1, "#e2574c", 3), cls || "") + dot(0, 0, 3.500, INK)); }
  function trophy(x, y, s) { return g("translate(" + x + " " + y + ") scale(" + s + ")", line("M-17-52Q-36-54-32-38-28-26-12-24M17-52Q36-54 32-38 28-26 12-24", INK, 8) + line("M-17-52Q-36-54-32-38-28-26-12-24M17-52Q36-54 32-38 28-26 12-24", "#f0b240", 4) + box(-5, -22, 10, 14, 2, "#f0b240") + box(-18, -10, 36, 11, 3, "#8c4f76") + shape("M-21-60H21V-42Q20-18 0-18T-21-42Z", "#f6c768") + p("M0-52L3-45 10-44 5-39 6-32 0-35-6-32-5-39-10-44-3-45Z", "#fff")); }
  function flower(x, y, c) { return move(x, y, line("M0 0V-18", "#5b9a62", 3) + [0, 72, 144, 216, 288].map(function (a) { return g("translate(0 -20) rotate(" + a + ")", oval(0, -5, 3.500, 5, c || "#fff")); }).join("") + dot(0, -20, 3, "#f6c768"), "sway"); }
  function petals() { return [[190, 110], [230, 30], [280, 90], [350, 30], [450, 70], [560, 20], [610, 110]].map(function (a, i) { return move(a[0], a[1], p("M0 0C8-10 18-4 14 6 8 12 0 8 0 0Z", "#ffc9d6", 'opacity=".85"'), "fall f" + i % 4); }).join(""); }
  // The logo's nine rays, as a sunrise
  function rays(x, y, s) {
    var long = [150, 172, 160, 184, 192, 178, 188, 164, 152];
    return g("translate(" + x + " " + y + ") scale(" + s + ")", long.map(function (l, n) {
      var a = (170 - n * 20) * Math.PI / 180, c = Math.cos(a), d = -Math.sin(a);
      return line("M" + (86 * c).toFixed(1) + " " + (86 * d).toFixed(1) + "L" + (l * c).toFixed(1) + " " + (l * d).toFixed(1), ["#f0b240", "#e79a52", "#d98263", "#dc8590", "#cf86b2", "#ad90cf", "#8f9ddb", "#74aed6", "#62bdb8"][n], 21);
    }).join(""));
  }
  function moon(c) { return dot(390, 170, 150, "var(--glow)", 'opacity=".5"') + dot(390, 170, 112, "var(--glow)", 'opacity=".6"') + (c || ""); }
  function carBody() {
    return shape("M-96-78H34Q48-78 58-62L76-40Q92-38 94-24V-12H-104V-68Q-104-78-96-78Z", "#ffffff") + p("M-104-40H70L78-38Q92-36 94-24H-104Z", "#e2705f") + shape("M20-68H34Q42-66 48-56L58-42H20Z", "#bfe3f2") + p("M-66-68h13v10h10v13h-10v10h-13v-10h-10v-13h10Z", "#3f9aa3") +
      [-62, 52].map(function (x) { return ball(x, -10, 17, "#3b3f52") + dot(x, -10, 7, "#d5dbe4"); }).join("") + box(-22, -88, 24, 11, 5, "#f6c768") + move(-10, -82, dot(0, 0, 22, "#f6c768", 'opacity=".28"'), "glowing");
  }

  /* ---------- People used in more than one place ---------- */
  var MUM = { skin: 1, hair: "#5a3a2e", style: "long", front: "part", top: "#e2705f", iris: "#8a5a3c" }, DAD = { skin: 2, hair: "#2f2730", style: "cap", front: "swept", top: "#4d8f9b", iris: "#6b4a2f" };
  var KID = { skin: 1, hair: "#5a3a2e", style: "spiky", top: "#f6c768", legs: "#4a6fa5", iris: "#4f8a6a" }, GIRL = { skin: 2, hair: "#2f2730", style: "buns", top: "#a56bb0", wear: "dress", iris: "#8a5a3c" };
  var DOC = { skin: 3, hair: "#2b2230", style: "bun", front: "part", top: "#4d8f9b", wear: "coat", legs: "#3d4d7a", iris: "#6b4a2f" }, DOC2 = { skin: 0, hair: "#6f7b8a", front: "swept", top: "#5c437d", wear: "coat", glasses: true, legs: "#4a5568" };
  var TEEN = { skin: 0, hair: "#3c4a78", style: "bob", top: "#6fa3c9", legs: "#33405f", iris: "#6b78c4" }, WORKER = { skin: 2, hair: "#33283a", style: "cap", front: "swept", top: "#8fb3a5", glasses: true, legs: "#4a5568" };
  function who(base, o) { var r = {}, k; for (k in base) r[k] = base[k]; for (k in o) r[k] = o[k]; return person(r); }
  var CLIP = move(6, 4, box(-16, -20, 32, 40, 4, "#fff") + line("M-8-8H8M-8 0H8M-8 8H3", "#7a8aa0", 2.500) + box(-7, -24, 14, 7, 3, "#f6c768"));
  var TABLET = move(0, -14, box(-22, -16, 44, 32, 6, "#33405f") + flat(-18, -12, 36, 24, 3, "#bfe3f2") + heart(0, 0, .7, "#e2705f", "pulse"));

  var KIT = box(-34, -24, 68, 48, 9, "#3f9a6b") + line("M-12-24q0-12 12-12t12 12", INK, 4) + p("M-5-14H5v9h9V5H5v9H-5V5h-9v-10h9Z", "#fff");

  /* ---------- Page scenes: 640 by 360, with the ground at 320 ---------- */
  var F = 320;
  var SCENES = {
    home: function () { return rays(336, F, 1.500) + tree(104, F, 1.150) + tree(592, F, .95) + who(MUM, { x: 262, y: F, s: 1.120, eyes: "happy", wear: "dress", arms: [{ side: -1, to: [-32, -42] }, { side: 1, to: [44, -46], bend: [38, -66] }] }) +
      who(KID, { x: 336, y: F, s: .84, mouth: "open", arms: [{ side: -1, to: [-28, -44] }, { side: 1, to: [28, -44] }] }) + who(DAD, { x: 416, y: F, s: 1.180, arms: [{ side: -1, to: [-46, -44], bend: [-38, -64] }, WAVE] }) + flower(180, F, "#fff") + flower(500, F, "#ffc9d6") + flower(520, F + 4, "#fff") + petals(); },
    about: function () { return spark(620, 20, 1); },
    ages: function () {
      return moon() + g("translate(96 " + (F - 4) + ") scale(.62)", oval(0, 4, 46, 7, "#000", 'opacity=".18"') + shape("M-44 0C-50-34-24-48 0-48S50-34 44 0Z", "#ffd9e2") + move(0, -62, head({ skin: 1, hair: "#6b4a35", front: "grey", eyes: "sleep", mouth: "calm" }), "nod")) +
        who(GIRL, { x: 182, y: F, s: .6, mouth: "open" }) + who(KID, { x: 264, y: F, s: .8, arms: [{ side: -1, to: [-31, -40] }, WAVE] }) + who(TEEN, { x: 354, y: F, s: 1, phones: "#f6c768" }) + who(DAD, { x: 452, y: F, s: 1.140 }) +
        who({ skin: 1, hair: "#e4e6ee", style: "bun", front: "part", top: "#7a5a9a", wear: "dress", glasses: true }, { x: 556, y: F, s: 1.040, eyes: "happy", arms: [{ side: -1, to: [-31, -40] }, { side: 1, to: [36, -48], hold: line("M0 0V44", "#a8714a", 6) }] });
    },
    ask: function () { return moon() + robot(462, F, 1.250) + who(TEEN, { x: 278, y: F, s: 1.200, mouth: "open", arms: [{ side: -1, to: [-31, -40] }, { side: 1, to: [20, -84], bend: [44, -58] }] }) + bubble(196, 86, 96, 58, g("", line("M-9-9Q-8-19 1-18 11-16 8-7 1-2 1 4", "#265478", 6) + dot(1, 14, 3.800, "#265478")), false) + bubble(580, 116, 92, 50, dots(), true) + spark(390, 60, 1) + spark(610, 180, .8); },
    booking: function () { return moon() + calendar(536, 118, 1.350) + who(DOC, { x: 452, y: F, s: 1.250, arms: [{ side: 1, to: [31, -40] }, { side: -1, to: [-18, -56], bend: [-42, -48], hold: CLIP }] }) + who(KID, { x: 330, y: F, s: .84, mouth: "open", arms: [{ side: -1, to: [-31, -40] }, WAVE] }) + who(MUM, { x: 246, y: F, s: 1.140, eyes: "happy" }) + spark(200, 70, 1) + spark(610, 230, .8); },
    care: function () { return moon() + hospital(446, F, 1.500) + tree(610, F, .9, "#8fc58f") + pin(446, 74, .9) + who(DAD, { x: 214, y: F, s: 1.140, flip: true, arms: [{ side: -1, to: [-44, -46], bend: [-36, -64] }, { side: 1, to: [31, -40] }] }) + who(GIRL, { x: 290, y: F, s: .8, mouth: "open", arms: [{ side: -1, to: [-31, -44] }, WAVE] }) + pin(146, 150, .6, "#f6c768") + cloud(180, 70, .7, ".25"); },
    hospital: function () { return moon() + hospital(380, F, 1.550) + tree(600, F, .9, "#8fc58f") + who(DOC, { x: 262, y: F, s: 1.180, arms: [{ side: 1, to: [31, -40] }, { side: -1, to: [-18, -56], bend: [-42, -48], hold: CLIP }] }) + who(DOC2, { x: 508, y: F, s: 1.180, arms: [{ side: -1, to: [-31, -40] }, WAVE] }) + heart(180, 120, 1.200) + heart(582, 110, 1); },
    emergency: function () { return moon() + g("translate(330 " + F + ") scale(1.55)", carBody()) + who(DOC2, { x: 532, y: F, s: 1.180, mouth: "calm", arms: [{ side: 1, to: [31, -40] }, { side: -1, to: [-20, -90], bend: [-46, -60], hold: box(-5, -18, 11, 26, 4, "#33405f") }] }) + cloud(170, 90, .7, ".25") + spark(560, 90, 1); },
    food: function () { return moon() + clock(214, 90, 30, "tick2") + who(GIRL, { x: 318, y: F, s: 1.050, eyes: "happy", mouth: "open", arms: [{ side: -1, to: [-36, -58], bend: [-40, -62] }, { side: 1, to: [36, -58], bend: [40, -62] }] }) + who(DAD, { x: 492, y: F, s: 1.220, wear: "apron", arms: [{ side: 1, to: [31, -40] }, { side: -1, to: [-44, -58], bend: [-40, -60] }] }) + table(368, 280, 290) + bowl(322, 260, .9) + apple(420, 254, .85) + glass(252, 257, .95) + heart(400, 90, 1) + spark(570, 100, 1); },
    health: function () {
      return moon() + lamp(596, F) + box(196, 236, 336, 62, 26, "#8fa7d6") + box(212, 166, 304, 92, 30, "#a9bde4") + who(MUM, { x: 422, y: 318, s: 1.080, legs: "#4a5568", arms: [{ side: 1, to: [24, -44], bend: [42, -52] }, { side: -1, to: [-16, -46], bend: [-40, -48], hold: move(12, -4, box(-24, -16, 44, 32, 4, "#fff") + line("M-18-6h12M-18 2h12M2-4l12-1M2 4h12", "#7a8aa0", 2.500)) }] }) +
        who(KID, { x: 308, y: 318, s: .86, eyes: "happy", arms: [{ side: -1, to: [-10, -46], bend: [-36, -50] }, { side: 1, to: [10, -46], bend: [36, -50] }], mark: "" }) + g("translate(308 262) scale(.5)", ball(-17, -30, 9, "#c99466") + ball(17, -30, 9, "#c99466") + ball(0, -14, 24, "#c99466") + smile(0, -14)) + box(184, 214, 34, 92, 16, "#8fa7d6") + box(512, 214, 34, 92, 16, "#8fa7d6") + move(250, 88, line("M-60 0h30l12-24 18 46 14-34 8 12h34", "#ffd0dc", 5), "pulse") + heart(340, 74, 1.200);
    },
    parents: function () { return moon() + who(MUM, { x: 358, y: F, s: 1.320, eyes: "happy", wear: "dress", arms: [{ side: -1, to: [-31, -40] }] }) + who(KID, { x: 418, y: F, s: .98, eyes: "happy", arms: [{ side: 1, to: [31, -40] }, { side: -1, to: [-36, -62], bend: [-34, -64] }] }) + g("translate(358 " + F + ") scale(1.32)", arm({ side: 1, to: [58, -52], bend: [46, -78] }, MUM)) + who(DAD, { x: 252, y: F, s: 1.300, arms: [{ side: -1, to: [-31, -40] }, { side: 1, to: [44, -60], bend: [36, -66] }] }) + heart(330, 60, 1.700) + heart(452, 90, 1.200, "#ffc9d6") + heart(220, 74, 1, "#ffc9d6") + flower(520, F) + flower(548, F, "#ffc9d6") + flower(180, F, "#ffe6a6"); },
    achievements: function () {
      var UP = [{ side: -1, to: [-34, -140], bend: [-52, -82] }, { side: 1, to: [34, -140], bend: [52, -82] }];
      return moon() + box(330, 282, 120, 38, 6, "#f6c768") + flat(336, 288, 108, 6, 3, "#fff", 'opacity=".5"') + who(KID, { x: 390, y: 282, s: 1.050, eyes: "happy", mouth: "open", arms: UP }) + trophy(390, 126, 1.050) +
        who(MUM, { x: 508, y: F, s: 1.200, eyes: "happy", mouth: "open", arms: [{ side: 1, to: [31, -40] }, { side: -1, to: [-46, -108], bend: [-46, -76], cls: "flap" }] }) + who(DAD, { x: 262, y: F, s: 1.220, eyes: "happy", arms: [{ side: -1, to: [-31, -40] }, WAVE] }) + who(GIRL, { x: 166, y: F, s: .86, mouth: "open", arms: [{ side: -1, to: [-31, -40] }, WAVE] }) +
        spark(318, 74, 1.200) + spark(470, 60, 1.300) + spark(208, 96, .9) + spark(560, 120, .9) + heart(446, 116, 1) + heart(330, 128, .9, "#ffc9d6");
    },
    treatments: function () { return moon() + who({ skin: 1, hair: "#7a3f2a", style: "pony", front: "swept", top: "#4d8f9b", legs: "#3d4d7a" }, { x: 470, y: F, s: 1.220, mouth: "open", arms: [{ side: 1, to: [31, -40] }, { side: -1, to: [-42, -70], bend: [-40, -58], hold: move(-6, -14, box(-18, -20, 36, 40, 5, "#fff") + g("scale(.62)", apple(0, 0, 1))) }] }) + who(KID, { x: 300, y: F, s: .98, mouth: "open", arms: [{ side: -1, to: [-31, -40] }, { side: 1, to: [44, -74], bend: [42, -58] }] }) + blocks(212, F) + ball(560, F - 24, 24, "#f08a9b") + line("M540 290q20 10 40 0", "#fff", 3) + bubble(204, 90, 104, 56, g("scale(.55)", apple(0, 0, 1)), false) + spark(390, 60, 1); },
    future: function () { return moon() + g("translate(556 " + F + ")", limb("M0 0V-150", "#a8714a", 9) + shape("M-8-146H52L66-130 52-114H-8Z", "#f6c768") + shape("M8-104H-50L-64-88-50-72H8Z", "#7cc4ea") + line("M6-130H40M-40-88H-6", INK, 3)) + who(TEEN, { x: 356, y: F, s: 1.250, eyes: "happy", mouth: "open", cap: true, style: "bob", top: "#2b3560", wear: "dress", arms: [{ side: -1, to: [-31, -40] }, { side: 1, to: [46, -112], bend: [46, -76], cls: "wave", hold: g("rotate(30)", box(-16, -5, 32, 10, 5, "#fff6e4") + flat(-3, -5, 6, 10, 0, "#e2574c")) }] }) + who(WORKER, { x: 462, y: F, s: 1.200, arms: [{ side: -1, to: [-31, -40] }, { side: 1, to: [31, -36], hold: move(0, 12, box(-18, -10, 36, 26, 4, "#8a5a3c") + line("M-7-10q7-9 14 0", INK, 3)) }] }) + who(MUM, { x: 244, y: F, s: 1.160, eyes: "happy" }) + spark(300, 50, 1.200) + spark(430, 70, 1) + spark(190, 120, .8); },
    welcome: function () { return moon() + box(500, 128, 92, 192, 10, "#a8714a") + box(510, 138, 72, 182, 6, "#ffe6a6") + who(DAD, { x: 418, y: F, s: 1.250, arms: [{ side: -1, to: [-31, -40] }, { side: 1, to: [31, -40] }] }) + who(GIRL, { x: 318, y: F, s: .94, mouth: "open", arms: [{ side: -1, to: [-31, -40] }, WAVE] }) + who(TEEN, { x: 226, y: F, s: 1.140, eyes: "happy", phones: "#f6c768" }) + heart(360, 70, 1.300) + spark(250, 60, 1); }
  };
  var PAGE = { "index.html": "home", "about.html": "about", "ages.html": "ages", "ask.html": "ask", "history.html": "ask", "book.html": "booking", "bookings.html": "booking", "care.html": "care", "hospitals.html": "hospital", "myhospital.html": "hospital", "owner.html": "hospital",
    "emergency.html": "emergency", "food.html": "food", "health.html": "health", "parents.html": "parents", "achievements.html": "achievements", "treatments.html": "treatments", "future.html": "future", "account.html": "welcome", "login.html": "welcome", "signup.html": "welcome", "forgot.html": "welcome" };

  /* ---------- Small pictures inside the pages: 200 by 130 ---------- */
  function pose(parts, o) { return oval(100, 121, 74, 6, "#000", 'opacity=".12"') + parts.replace(/HEAD\(([^)]*)\)/g, function (m, a) { a = a.split(","); return g("translate(" + a[0] + " " + a[1] + ") rotate(" + (a[2] || 0) + ") scale(.62)", head(o)); }); }
  var YOGI = { skin: 1, hair: "#5a3a2e", style: "buns", eyes: "sleep" }, YT = "#4d8f9b", YL = "#5c437d", YS = SKIN[1];
  var PICS = {
    health: function () { return who(MUM, { x: 70, y: 188, s: .98, half: true, eyes: "happy", arms: [{ side: -1, to: [-31, -40] }, { side: 1, to: [44, -78], bend: [50, -56], hold: CLIP }] }) + move(150, 60, line("M-30 0h14l7-16 10 30 8-20 5 6h16", "#ffd0dc", 4), "pulse") + heart(150, 28, 1); },
    food: function () { return bowl(76, 92, 1.350) + apple(152, 94, 1.050) + spark(176, 40, .8, "#fff"); },
    parents: function () { return who(DAD, { x: 76, y: 192, s: .98, half: true, eyes: "happy" }) + who(KID, { x: 136, y: 188, s: .78, half: true, eyes: "happy" }) + heart(166, 34, 1.100) + heart(116, 24, .8, "#ffc9d6"); },
    ask: function () { return robot(74, 126, .8) + bubble(152, 42, 72, 44, dots(), true); },
    future: function () { return who(TEEN, { x: 100, y: 196, s: .98, half: true, eyes: "happy", cap: true, top: "#2b3560" }) + spark(34, 44, 1, "#fff") + spark(172, 60, .9, "#fff"); },
    firstaid: function () { return who(DOC, { x: 70, y: 196, s: .98, half: true }) + move(148, 92, KIT, "float"); },
    fruit: function () { return shape("M62 32C48 40 54 58 44 72 32 96 46 116 66 116S100 96 88 72C78 58 82 40 62 32Z", "#c9d96a") + line("M63 32q0-10 6-14", "#6b4a2f", 4) + smile(66, 86, 1.100) + ball(118, 98, 15, "#6b78c4") + ball(142, 104, 12, "#8a5fae") + ball(130, 76, 13, "#6b78c4") + g("translate(166 84) rotate(24)", shape("M-12-24H12Q10 18 0 36-10 18-12-24Z", "#ef8a45") + line("M-6-26l-8-14M0-26v-18M6-26l8-14", "#5b9a62", 5)); },
    grain: function () { return shape("M22 66C22 40 98 40 98 66 98 78 90 78 90 84V112H30V84C30 78 22 78 22 66Z", "#e0a765") + p("M32 66C32 50 88 50 88 66 88 74 81 76 81 82V104H39V82C39 76 32 74 32 66Z", "#fbe3bd") + smile(60, 82, 1.200) + bowl(146, 96, 1); },
    protein: function () { return shape("M60 34C36 34 26 74 30 92S50 116 62 116 90 110 92 92 84 34 60 34Z", "#fff8ec") + smile(61, 82, 1.200) + shape("M106 88C98 68 122 56 142 58S188 60 185 86 164 113 142 110 112 106 106 88Z", "#fff") + ball(144, 84, 16, "#f6b93f") + smile(144, 84, .8); },
    fish: function () { return move(100, 76, shape("M54 0L88-26Q80 0 88 26Z", "#5d8fb8") + shape("M-72 4C-48-38 24-42 60 0 24 42-48 40-72 4Z", "#7cb2d8") + p("M-60 10C-30 34 24 34 50 6 20 14-24 18-60 10Z", "#e3f1fa") + line("M-14-16q10 14 0 32M10-16q10 12 0 28M32-10q8 8 0 18", "#5d8fb8", 3) + smile(-40, 2, 1.200), "float") + dot(22, 38, 5, "#fff", 'opacity=".7"') + dot(34, 22, 3.500, "#fff", 'opacity=".7"'); },
    milk: function () { return shape("M40 46L52 26H84L96 46V116H40Z", "#fff") + p("M41 60H95V82H41Z", "#7cc4ea") + line("M40 46H96M52 26l6 20", INK, 2) + smile(68, 98, 1.200) + shape("M116 112V84L178 62Q186 74 182 84V112Z", "#f6c768") + dot(134, 98, 5, "#dba53c") + dot(168, 82, 4, "#dba53c") + smile(154, 98, 1); },
    iron: function () { return shape("M30 74C26 46 64 34 88 48S108 98 82 108 34 104 30 74Z", "#b5534a") + p("M42 74C40 56 64 50 80 58S94 90 78 96 44 94 42 74Z", "#d9786c") + smile(66, 76, 1.200) + ball(146, 86, 28, "#f29b45") + shape("M146 58q12-12 24-4-10 12-24 4Z", "#7bb661") + smile(146, 90, 1.200); },
    balloon: function () { return pose(limb("M100 104Q58 96 70 114M100 104Q142 96 130 114", YL, 14) + move(100, 88, shape("M-17-22Q-24 0-20 22H20Q24 0 17-22Z", YT), "belly") + limb("M84 72Q66 90 90 94M116 72Q134 90 110 94", YS, 8) + "HEAD(100,40)", YOGI); },
    cat: function () { return pose(limb("M66 78V114M136 82V112H156", YS, 9) + limb("M136 82V112", YL, 13) + limb("M64 76Q98 40 138 78", YT, 24) + "HEAD(42,72,-8)", YOGI); },
    dog: function () { return pose(limb("M108 44L70 82 44 114", YS, 9) + limb("M108 44L138 84 150 114", YL, 13) + limb("M106 46L76 76", YT, 22) + "HEAD(62,92,-150)", YOGI); },
    tree: function () { return pose(limb("M96 86V116", YL, 12) + limb("M104 86L122 98 102 106", YL, 11) + shape("M85 56Q80 76 86 92H114Q120 76 115 56Z", YT) + limb("M86 60Q62 34 94 8M114 60Q138 34 106 8", YS, 7) + "HEAD(100,34)", YOGI); },
    butterfly: function () { return pose(g("", limb("M92 102L52 98 94 114M108 102L148 98 106 114", YL, 13), "belly2") + shape("M83 64Q78 86 82 106H118Q122 86 117 64Z", YT) + limb("M84 72Q72 94 94 110M116 72Q128 94 106 110", YS, 8) + "HEAD(100,40)", { skin: 1, hair: "#5a3a2e", style: "buns", eyes: "happy" }); },
    child: function () { return pose(limb("M140 96Q150 114 116 114", YL, 17) + limb("M80 92Q50 108 22 114", YS, 8) + limb("M84 94Q118 62 142 92", YT, 25) + "HEAD(66,96,-20)", YOGI); },
    rest: function () { return pose(limb("M108 108H176", YL, 15) + limb("M66 104H108", YT, 26) + limb("M74 112H104", YS, 8) + move(92, 88, ball(-9, -14, 5, "#c99466") + ball(9, -14, 5, "#c99466") + ball(0, -4, 13, "#c99466") + smile(0, -4, .7), "belly3") + "HEAD(40,98,-90)", YOGI); },
    shoes: function () { return shape("M22 108V74H48Q54 88 78 92 88 96 86 108Z", "#e2574c") + line("M22 108H86", "#fff", 5) + line("M50 82l8-6M60 88l7-7", "#fff", 3) + line("M98 88h14m-6-7 7 7-7 7", INK, 3.500) + shape("M118 108V88L128 86 138 68H164L176 86 188 90V108Z", "#7cc4ea") + shape("M133 85L142 74H150V85ZM155 74H161L169 85H155Z", "#fff") + ball(136, 109, 9, "#3b3f52") + ball(172, 109, 9, "#3b3f52"); },
    ten: function () { return who(TEEN, { x: 58, y: 184, s: .9, half: true, mouth: "calm" }) + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) { return ball(116 + (i % 4) * 21, 40 + Math.floor(i / 4) * 24, 8.500, i < 6 ? "#f6c768" : "#fff"); }).join(""); },
    timer: function () { return clock(100, 72, 46, "tick2") + p("M100 72V34A38 38 0 0 1 136 84Z", "#e2574c", 'opacity=".55"') + box(90, 12, 20, 12, 4, "#e2574c") + line("M66 112l-8 10M134 112l8 10", INK, 5); },
    day: function () { return [30, 86, 142].map(function (x, i) { return box(x - 14, 36, 48, 62, 8, "#fff") + (i === 0 ? dot(x + 10, 62, 12, "#f6b93f") : i === 1 ? g("translate(" + (x + 10) + " 66) scale(.5)", apple(0, 0, 1)) : p("M" + (x + 14) + " 50A14 14 0 1 0 " + (x + 22) + " 72 12 12 0 0 1 " + (x + 14) + " 50Z", "#6b78c4")) + line("M" + (x - 2) + " 88h24", "#b9c6d3", 4); }).join(""); },
    quiet: function () { return who(KID, { x: 100, y: 196, s: .98, half: true, eyes: "sleep", phones: "#e2574c" }) + line("M22 56q8 10 0 20M34 60q5 6 0 12M178 56q-8 10 0 20M166 60q-5 6 0 12", INK, 3); },
    flap: function () { return who(GIRL, { x: 100, y: 190, s: .94, half: true, eyes: "happy", mouth: "open", arms: [{ side: -1, to: [-52, -92], bend: [-46, -60], cls: "flap" }, { side: 1, to: [52, -92], bend: [46, -60], cls: "flap2" }] }); },
    train: function () { return line("M14 114H186", INK, 4) + box(20, 62, 62, 42, 8, "#fff") + box(30, 70, 18, 16, 3, "#bfe3f2") + box(56, 70, 18, 16, 3, "#bfe3f2") + line("M82 96h12", INK, 5) + shape("M94 104V48H128V68H172Q184 68 184 82V104Z", "#fff") + box(102, 56, 18, 18, 3, "#bfe3f2") + box(150, 48, 14, 20, 3, "#f6c768") + smile(152, 86, 1.100) + [36, 66, 110, 138, 168].map(function (x) { return ball(x, 106, 9, "#f6c768"); }).join("") + move(158, 34, dot(0, 0, 8, "#fff") + dot(12, -8, 6, "#fff"), "steam"); },
    pain: function () { return who(KID, { x: 92, y: 196, s: .98, half: true, mouth: "calm", eyes: "sleep", arms: [{ side: -1, to: [-31, -40] }, { side: 1, to: [32, -100], bend: [50, -62] }] }) + line("M144 64l12-6M146 80h14M142 48l8-10", "#fff", 4); },
    calm: function () { return shape("M100 12L18 126H182Z", "#f6c768") + p("M100 38L52 124H148Z", "#5b4636") + who(KID, { x: 100, y: 142, s: .62, half: true, eyes: "sleep" }) + shape("M44 126Q56 88 100 88T156 126Z", "#7cc4ea") + spark(30, 40, .9, "#fff") + spark(172, 36, .8, "#fff"); },
    chatty: function () { return who(KID, { x: 84, y: 196, s: .98, half: true, mouth: "open", arms: [{ side: -1, to: [-31, -40] }, WAVE] }) + move(162, 40, ball(0, 0, 15, "#f29b45") + p("M-26 7C-8 16 20 2 27-8 14 14-14 22-26 7Z", "#f6c768"), "float") + spark(22, 34, .9, "#f0b240"); },
    tablet: function () { return who(TEEN, { x: 84, y: 196, s: .98, half: true, arms: [{ side: -1, to: [-24, -48], bend: [-44, -50] }, { side: 1, to: [24, -48], bend: [44, -50], hold: g("translate(-24 18)", TABLET) }] }) + bubble(162, 40, 58, 38, heart(0, 0, .8, "#e2705f", "pulse"), true); },
    office: function () { return who(WORKER, { x: 84, y: 196, s: .98, half: true, mouth: "calm" }) + move(158, 88, box(-28, -26, 56, 38, 5, "#33405f") + flat(-23, -21, 46, 28, 2, "#bfe3f2") + box(-34, 12, 68, 8, 4, "#8a98ab")) + clock(166, 30, 14); }
  };
  /* ---------- Pictures for the lists, cards and tables ---------- */
  function still(s) { return s.replace(/ class="[^"]*"/g, ""); }
  function at(x, y, s, inner) { return g("translate(" + x + " " + y + ") scale(" + s + ")", inner); }
  function drop(x, y, s) { return at(x, y, s, shape("M0-14C8-2 11 3 11 8A11 11 0 0 1-11 8C-11 3-8-2 0-14Z", "#7cc4ea")); }
  function pear(x, y, s) { return at(x, y, s, shape("M0-42C-14-34-8-16-18-2-30 22-16 42 4 42S38 22 26-2C16-16 20-34 0-42Z", "#c9d96a") + line("M1-42q0-10 6-14", "#6b4a2f", 4) + smile(4, 12, 1.100)); }
  function slice(x, y, s) { return at(x, y, s, shape("M-38-20C-38-46 38-46 38-20 38-8 30-8 30-2V26H-30V-2C-30-8-38-8-38-20Z", "#e0a765") + p("M-28-20C-28-36 28-36 28-20 28-12 21-10 21-4V18H-21V-4C-21-10-28-12-28-20Z", "#fbe3bd") + smile(0, -4, 1.200)); }
  function cheese(x, y, s) { return at(x, y, s, shape("M-34 22V-6L28-28Q36-16 32-6V22Z", "#f6c768") + dot(-16, 8, 5, "#dba53c") + dot(18, -8, 4, "#dba53c") + smile(4, 8, 1)); }
  function carrot(x, y, a, s) { return g("translate(" + x + " " + y + ") rotate(" + a + ") scale(" + s + ")", shape("M-12-24H12Q10 18 0 36-10 18-12-24Z", "#ef8a45") + line("M-6-26l-8-14M0-26v-18M6-26l8-14", "#5b9a62", 5) + line("M-8-10h7M9 2h-7", "#c9682b", 2)); }
  function star(x, y, s, c) { return at(x, y, s, shape("M0-20L6-7 20-5 10 5 13 19 0 12-13 19-10 5-20-5-6-7Z", c || "#f6c768")); }
  function phone(x, y, s, inner) { return at(x, y, s, box(-17, -32, 34, 64, 7, "#33405f") + flat(-13, -25, 26, 48, 3, "#dff1fa") + (inner || "")); }
  function sheet(x, y, s, c) { return at(x, y, s, box(-26, -34, 52, 68, 5, "#fff") + line("M-16-20H8M-16-8H16M-16 4H16", "#9fb0c2", 3.500) + line("M-16 20l9-6 8 5 14-10", c || "#e2705f", 3.500)); }
  function bottle(x, y, s, label) { return at(x, y, s, box(-22, -30, 44, 66, 9, "#f29b45") + box(-18, -44, 36, 16, 4, "#fff") + flat(-21, -12, 42, 32, 0, "#fff") + label); }
  function pill(x, y, a, c) { return g("translate(" + x + " " + y + ") rotate(" + a + ")", box(-15, -7, 30, 14, 7, "#fff") + p("M0-6H8A6 6 0 0 1 8 6H0Z", c) + line("M0-6V6", INK, 1.600)); }
  function bang() { return line("M0-9V4", "#c0392b", 6) + dot(0, 13, 3.600, "#c0392b"); }
  function bed(x, y, s, o) { return at(x, y, s, box(-92, -70, 12, 76, 5, "#a8714a") + box(80, -38, 12, 44, 5, "#a8714a") + box(-82, -28, 164, 26, 6, "#fff") + box(-78, -46, 52, 24, 11, "#eef3fb") + g("translate(-42 -50) rotate(-14) scale(.72)", head(o)) + shape("M-26-40Q10-62 82-34V-2H-26Q-34-22-26-40Z", "#8f9ddb") + star(8, -26, .5) + star(44, -20, .5)); }
  function cup(x, y, s) { return at(x, y, s, steam(0, -28) + line("M30-12q22 0 18 14t-24 14", INK, 9) + line("M30-12q22 0 18 14t-24 14", "#e2705f", 5) + shape("M-34-22H34Q34 26 14 28H-14Q-34 26-34-22Z", "#e2705f") + oval(0, -22, 34, 6, "#7a4a30", 'stroke="' + INK + '" stroke-width="2"') + smile(0, 2, 1.200) + oval(0, 32, 44, 5, "#fff", 'stroke="' + INK + '" stroke-width="2"')); }
  function baby(x, y, s) { return at(x, y, s, shape("M-44 0C-50-34-24-48 0-48S50-34 44 0Z", "#ffd9e2") + move(0, -62, head({ skin: 1, hair: "#6b4a35", front: "grey", eyes: "sleep", mouth: "calm" }))); }
  function house(x, y, s, c) { return at(x, y, s, box(-40, -52, 80, 52, 4, "#fffaf0") + shape("M-52-48L0-92 52-48Z", c || "#e2705f") + box(-10, -30, 20, 30, 3, "#8fa7d6") + box(-32, -38, 14, 14, 2, "#ffe6a6") + box(18, -38, 14, 14, 2, "#ffe6a6")); }
  function sofaHeart(x, y, s) { return heart(x, y, s, "#f08a9b", "pulse"); }
  // Someone lying on their side with a pillow under the head, as in the first aid steps
  function onSide(o) {
    return oval(104, 58, 150, 12, "#000", 'opacity=".12"') + box(-52, 26, 74, 30, 14, "#fff") +
      limb("M118 32L188 48 214 50", o.legs, 17) + limb("M118 30Q166-6 176 46", o.legs, 17) + shape("M206 58C206 44 226 42 232 50V58ZM168 58C168 46 188 44 194 52V58Z", "#f4f4f8") +
      limb("M34 30Q78 20 120 32", o.top, 44) + g("translate(-6 6) rotate(-78)", head(o)) + limb("M46 26Q62 58 34 54", o.top, 11) + ball(30, 53, 7, SKIN[o.skin]);
  }
  var ASLEEP = { skin: 1, hair: "#5a3a2e", style: "spiky", top: "#f6c768", legs: "#4a6fa5", eyes: "sleep", mouth: "calm" };
  var FRIEND = { skin: 3, hair: "#2b2230", style: "curly", front: "part", top: "#f0b240", iris: "#6b4a2f" }, AUNT = { skin: 1, hair: "#7a5a9a", style: "hijab", top: "#62bdb8", iris: "#6b4a2f" };
  function two(a, b, more) { return who(a, { x: 62, y: 190, s: .92, half: true, eyes: "happy" }) + who(b, { x: 138, y: 190, s: .92, half: true, mouth: "open" }) + (more || ""); }

  var MORE = {
    // Food
    water: function () { return glass(100, 78, 2.300) + drop(38, 62, 1.300) + drop(166, 44, 1) + drop(158, 92, 1.400); },
    porridge: function () { return bowl(78, 92, 1.600) + shape("M152 48C152 78 172 98 190 96 182 116 148 114 140 80 138 62 144 50 152 48Z", "#f8d45c") + line("M151 47l-2-8", "#6b4a2f", 5); },
    yogurt: function () { return line("M78 46L98 14", "#8a98ab", 6) + shape("M36 44H104L94 116H46Z", "#fff") + p("M40 66H100L96 94H44Z", "#f5a9b8") + oval(70, 44, 35, 7, "#fff6f0", 'stroke="' + INK + '" stroke-width="2"') + smile(70, 80, 1.200) + pear(150, 76, .95); },
    pasta: function () { return steam(100, 36) + shape("M34 60C40 36 76 34 100 36S162 36 166 60Z", "#f8d98a") + line("M50 56q8-16 20-4t22-6 20 6 22-6 20 8M64 44q14 10 26-2t26 2 22 0", "#d99a3e", 3) + dot(82, 46, 5, "#c0523f") + dot(118, 44, 5, "#c0523f") + dot(140, 54, 4, "#6fa35c") + shape("M26 60H174C174 96 142 114 100 114S26 96 26 60Z", "#e2705f") + smile(100, 84, 1.400); },
    sandwich: function () { return [[66, 0], [140, 6]].map(function (a) { return move(a[0], a[1], shape("M-34 104L0 34 34 104Z", "#e0a765") + shape("M-34 104L0 34 6 46-22 104Z", "#fbe3bd") + line("M-12 98L10 54", "#7bb661", 6) + line("M-2 98L16 66", "#e2574c", 5) + line("M8 98L22 78", "#f6c768", 5)); }).join("") + smile(140, 92, .9); },
    toast: function () { return slice(66, 74, 1.150) + oval(148, 84, 30, 8, "#e9cf9c", 'stroke="' + INK + '" stroke-width="2"') + shape("M118 84H178C178 104 164 112 148 112S118 104 118 84Z", "#62bdb8") + smile(148, 98, .9); },
    cheese: function () { return cheese(66, 74, 1.300) + [[134, 92, -8], [160, 66, 10]].map(function (a) { return g("translate(" + a[0] + " " + a[1] + ") rotate(" + a[2] + ")", box(-20, -20, 40, 40, 6, "#e9b872") + [-9, 9].map(function (x) { return dot(x, -9, 2.200, "#a8714a") + dot(x, 9, 2.200, "#a8714a"); }).join("")); }).join(""); },
    dinner: function () { return ball(100, 68, 54, "#fff") + dot(100, 68, 42, "#eef3f6") + shape("M70 62C64 44 84 34 98 42S108 66 96 74 74 76 70 62Z", "#c9824a") + line("M72 74L60 86", "#fff2d2", 8) + ["112,54", "124,60", "114,66", "126,72"].map(function (a) { a = a.split(","); return ball(+a[0], +a[1], 5.500, "#7bb661"); }).join("") + p("M80 90Q100 76 122 88 116 104 100 104T80 90Z", "#f6c768") + line("M26 30V106M18 30v18q8 8 16 0V30M174 106V30q-10 12 0 40", "#8a98ab", 5); },
    play: function () { return oval(100, 122, 80, 6, "#000", 'opacity=".1"') + who(KID, { x: 70, y: 122, s: .64, mouth: "open", arms: [{ side: -1, to: [-31, -40] }, WAVE] }) + move(148, 98, ball(0, 0, 21, "#f08a9b") + line("M-18-6q18 10 36 0M-14 12q14-8 28 0", "#fff", 3), "float"); },
    swim: function () { return g("translate(96 58) scale(.85)", head({ skin: 2, hair: "#e2574c", style: "cap", front: "part", eyes: "happy", mouth: "open" })) + limb("M124 82Q150 40 172 82", SKIN[2], 11) + p("M8 84q14-14 28 0t28 0 28 0 28 0 28 0 28 0 16 0V124H8Z", "#5fb3df") + line("M20 104q12-10 24 0t24 0M112 106q12-10 24 0t24 0", "#d8f0fb", 4); },
    soda: function () { return line("M74 34L88 6", "#e2574c", 6) + shape("M38 34H102L92 116H48Z", "#e2705f") + p("M41 56H99L95 88H45Z", "#fff") + box(34, 28, 72, 12, 5, "#fff") + dot(62, 72, 4, "#b9785c") + dot(78, 78, 5, "#b9785c") + dot(76, 64, 3, "#b9785c") + shape("M128 88L112 76V104ZM168 88L184 76V104Z", "#f6c768") + ball(148, 88, 21, "#cf86b2") + line("M138 76q14 8 4 24M152 70q12 14 0 34", "#fff", 4); },
    honey: function () { return box(34, 46, 64, 70, 16, "#f0b240") + box(40, 32, 52, 16, 5, "#fff6e4") + flat(36, 66, 60, 28, 0, "#fff6e4") + smile(66, 80, 1.200) + line("M150 34q2-12 12-16", "#6b4a2f", 4) + [[136, 48], [158, 46], [128, 68], [148, 68], [168, 66], [138, 88], [158, 88], [148, 106]].map(function (a) { return ball(a[0], a[1], 12, "#8a5fae"); }).join(""); },
    breadmilk: function () { return slice(60, 78, 1.100) + g("translate(94 -4)", shape("M20 46L32 26H64L76 46V118H20Z", "#fff") + p("M21 60H75V84H21Z", "#7cc4ea") + line("M20 46H76", INK, 2) + smile(48, 100, 1.100)); },
    taste: function () { return oval(74, 92, 60, 22, "#fff", 'stroke="' + INK + '" stroke-width="2"') + oval(74, 90, 44, 14, "#eef3f6") + ball(58, 80, 15, "#7bb661") + smile(58, 80, .8) + line("M116 74L182 22", "#8a98ab", 8) + oval(108, 80, 19, 12, "#aab6c6", 'stroke="' + INK + '" stroke-width="2" transform="rotate(-38 108 80)"') + spark(94, 38, 1, "#f0b240"); },
    shapes: function () { return slice(44, 82, .8) + move(110, 78, shape("M-24 24L0-24 24 24Z", "#fbe3bd") + smile(0, 10, .9)) + ball(166, 80, 25, "#fbe3bd") + smile(166, 82, 1) + line("M62 26h70m-8-8 8 8-8 8", "#a8714a", 4); },
    carrots: function () { return carrot(42, 66, 14, 1.300) + [[88, 92], [112, 98], [100, 74]].map(function (a) { return ball(a[0], a[1], 12, "#ef8a45") + dot(a[0], a[1], 5, "#f7b27c"); }).join("") + at(156, 92, 1, oval(0, -12, 32, 8, "#ef8a45", 'stroke="' + INK + '" stroke-width="2"') + shape("M-34-12H34C34 14 18 22 0 22S-34 14-34-12Z", "#62bdb8") + smile(0, 4)); },
    // Health diary
    tell: function () { return who(MUM, { x: 64, y: 192, s: .96, half: true, mouth: "open" }) + bubble(150, 44, 84, 56, line("M-28-10H20M-28 2H28M-28 14H6", "#8c4f76", 4), true); },
    pills: function () { return bottle(66, 72, 1.150, smile(0, 4, 1)) + pill(132, 60, -20, "#cf86b2") + pill(164, 82, 24, "#7cc4ea") + pill(128, 104, 6, "#f6c768"); },
    mic: function () { return box(78, 8, 44, 70, 22, "#e2705f") + line("M88 28H112M88 42H112", "#fff", 4) + line("M62 58Q62 96 100 96 138 96 138 58M100 96V116M76 118H124", INK, 5) + line("M40 36Q32 52 40 68M24 28Q10 52 24 76M160 36Q168 52 160 68M176 28Q190 52 176 76", "#8c4f76", 4); },
    film: function () { return shape("M124 60L168 38V104L124 82Z", "#7cc4ea") + box(30, 34, 98, 74, 14, "#2f5c7d") + shape("M66 52L98 71 66 90Z", "#fff") + dot(46, 50, 5, "#ff8a70"); },
    camera: function () { return box(78, 18, 44, 24, 6, "#f6c768") + box(40, 34, 120, 80, 16, "#8c4f76") + ball(100, 74, 28, "#fff") + ball(100, 74, 18, "#7cc4ea") + dot(93, 67, 5, "#fff") + dot(143, 50, 5, "#f6c768"); },
    album: function () { return g("translate(82 66) rotate(-10)", box(-44, -36, 88, 72, 6, "#fff") + flat(-36, -28, 72, 50, 3, "#fbd9c4")) + g("translate(116 68) rotate(7)", box(-46, -38, 92, 76, 6, "#fff") + flat(-38, -30, 76, 52, 3, "#cfe8f5") + dot(20, -16, 8, "#f6c768") + p("M-38 22V8L-16-10 4 10 16 0 38 16V22Z", "#7fb56c")); },
    diary: function () { return shape("M100 36Q66 18 24 28V104Q66 94 100 112 134 94 176 104V28Q134 18 100 36Z", "#fff") + line("M100 36V112", INK, 2.500) + line("M38 48Q62 42 84 50M38 64Q62 58 84 66M38 80Q62 74 84 82", "#c9a3ba", 4) + sofaHeart(136, 62, 1.500) + line("M118 92Q140 80 160 86", "#c9a3ba", 4) + g("translate(168 36) rotate(38)", box(-6, -30, 12, 48, 2, "#f6c768") + shape("M-6 18H6L0 30Z", "#fbe3bd") + flat(-6, -30, 12, 8, 2, "#f08a9b")); },
    report: function () { return who(DOC, { x: 58, y: 192, s: .96, half: true, eyes: "happy" }) + move(144, 66, sheet(0, 0, 1.350, "#e2705f"), "float"); },
    backup: function () { return box(26, 30, 92, 60, 7, "#33405f") + flat(33, 37, 78, 46, 3, "#bfe3f2") + heart(72, 60, 1.300, "#f08a9b", "pulse") + box(14, 90, 116, 12, 5, "#8a98ab") + phone(166, 72, 1.100, heart(0, 0, .7, "#f08a9b", "pulse")) + line("M124 60h18m-6-6 6 6-6 6", "#5b9a62", 4); },
    // Treatments
    speech: function () { return who(KID, { x: 62, y: 192, s: .96, half: true, mouth: "open" }) + bubble(150, 46, 76, 58, at(0, 0, .8, apple(0, 0, 1)), true); },
    ot: function () { return shape("M52 28L22 48 34 70 44 64V114H108V64L118 70 130 48 100 28Q76 44 52 28Z", "#7cc4ea") + line("M76 38V114", INK, 2) + [54, 74, 94].map(function (y) { return ball(84, y, 5, "#fff"); }).join("") + g("translate(164 70) rotate(24)", box(-8, -42, 16, 66, 2, "#f6c768") + shape("M-8 24H8L0 42Z", "#fbe3bd") + flat(-8, -42, 16, 11, 2, "#f08a9b")); },
    early: function () { return who(GIRL, { x: 58, y: 190, s: .92, half: true, eyes: "happy", mouth: "open" }) + at(150, 122, 1.150, blocks(4, 0)); },
    skills: function () { return [[20, 92, "#f6c768"], [58, 74, "#eda48a"], [96, 56, "#cf86b2"], [134, 38, "#8f9ddb"]].map(function (a) { return box(a[0], a[1], 40, 122 - a[1], 4, a[2]); }).join("") + line("M154 38V4", INK, 4) + shape("M156 4L184 12 156 22Z", "#e2574c") + star(40, 76, .8) + star(78, 58, .8) + star(116, 40, .8); },
    cbt: function () { return who(TEEN, { x: 60, y: 192, s: .96, half: true, mouth: "calm" }) + at(148, 46, .62, shape("M-70 20C-96 20-92-12-66-10-62-40-22-44-10-24 4-46 46-36 44-10 74-14 82 20 52 20Z", "#fff")) + heart(144, 42, 1.200, "#8f9ddb", "pulse") + ball(112, 72, 6, "#fff") + ball(104, 86, 4, "#fff"); },
    medal: function () { return g("", shape("M76 8L100 56 88 66 58 14Z", "#e2705f") + shape("M124 8L100 56 112 66 142 14Z", "#5d8fb8") + ball(100, 82, 34, "#f0b240") + ball(100, 82, 26, "#f6c768") + star(100, 83, .9, "#fff")) + star(34, 60, .8) + star(166, 60, .8) + star(44, 98, .5) + star(156, 98, .5); },
    group: function () { return two(TEEN, FRIEND, heart(100, 24, 1.200)); },
    mentor: function () { return two(DAD, AUNT, star(100, 26, 1)); },
    // Stickers for the sticker book, with the train from above. (cat, dog, tree, butterfly and balloon above are yoga poses.)
    kitty: function () { return move(100, 70, line("M34 36C62 36 60 4 46-2", INK, 13) + line("M34 36C62 36 60 4 46-2", "#f0a860", 9) + shape("M-30 50C-34 16-18 4 0 4S34 16 30 50Z", "#f0a860") + oval(0, 36, 14, 14, "#fff3e0") + shape("M-34-18L-34-54-12-40H12L34-54 34-18C34 4 18 14 0 14S-34 4-34-18Z", "#f0a860") + line("M-6-38V-29M6-38V-29M0-38V-27", "#c97a34", 3) + dot(-14, -15, 4, INK) + dot(14, -15, 4, INK) + shape("M-4-6H4L0-1Z", "#f08a9b") + line("M0-1q-5 7-10 2M0-1q5 7 10 2M-26-8L-44-12M-26-3L-44-1M26-8L44-12M26-3L44-1", INK, 2)); },
    puppy: function () { return move(100, 70, line("M32 34Q50 28 52 10", INK, 12) + line("M32 34Q50 28 52 10", "#d8a878", 8) + shape("M-30 50C-34 16-18 4 0 4S34 16 30 50Z", "#d8a878") + oval(0, 36, 14, 14, "#fff3e0") + shape("M-30-24C-30-46-14-52 0-52S30-46 30-24C30 2 18 14 0 14S-30 2-30-24Z", "#d8a878") + shape("M-24-46C-46-50-50-20-42-2-30 4-24-18-24-46ZM24-46C46-50 50-20 42-2 30 4 24-18 24-46Z", "#8a5a3c") + oval(0, -3, 15, 12, "#fff3e0") + dot(-12, -22, 4, INK) + dot(12, -22, 4, INK) + oval(0, -9, 6, 4, INK) + line("M0-5V0M0 0q-5 6-9 1M0 0q5 6 9 1", INK, 2.200)); },
    flutter: function () { return move(100, 68, shape("M-3-4C-18-52-62-50-60-20-58 2-26 8-3 4ZM3-4C18-52 62-50 60-20 58 2 26 8 3 4Z", "#c79ad8") + shape("M-3 4C-34 6-48 22-38 38-24 50-8 30-3 12ZM3 4C34 6 48 22 38 38 24 50 8 30 3 12Z", "#f6c768") + dot(-38, -22, 9, "#fff", 'opacity=".75"') + dot(38, -22, 9, "#fff", 'opacity=".75"') + dot(-26, 26, 6, "#e2705f") + dot(26, 26, 6, "#e2705f") + line("M-2-22Q-6-40-16-44M2-22Q6-40 16-44", INK, 2.600) + oval(0, 4, 5, 28, INK)); },
    balloons: function () { return move(100, 62, line("M-34 8Q-26 40 0 62M0-2V62M34 8Q26 40 0 62", INK, 2) + [[-34, -14, "#7cb2dc"], [34, -14, "#8fc58f"], [0, -26, "#e2705f"]].map(function (b) { return move(b[0], b[1], shape("M-5 28L0 22 5 28Z", b[2]) + shape("M0-28C28-28 24 8 0 24-24 8-28-28 0-28Z", b[2]) + oval(-8, -13, 4, 7, "#fff", 'opacity=".6"')); }).join("")); },
    plant: function () { return move(100, 70, line("M0 14V-34", "#5b9a62", 5) + shape("M0-6C-10-32-38-30-44-22-38-4-16 4 0-6ZM0-18C10-44 36-42 44-34 38-16 16-8 0-18Z", "#8fc58f") + shape("M0-30C-12-42-8-54 0-60 8-54 12-42 0-30Z", "#a9cf8b") + shape("M-26 18H26L19 50H-19Z", "#d98a5a") + box(-31, 10, 62, 12, 4, "#e79a52")); },
    computer: function () { return move(100, 66, box(-58, -50, 116, 76, 8, "#33405f") + flat(-50, -42, 100, 60, 4, "#dff1fa") + line("M-38-28H-14M-30-16H2M-30-4H-8M-38 8H-20", "#4d8f9b", 5) + star(26, -10, .9) + shape("M-10 26H10L14 42H-14Z", "#9fb0c2") + box(-30, 40, 60, 9, 4, "#d5dbe4")); },
    rocket: function () { return spark(44, 34, .8) + spark(160, 90, .7) + g("translate(100 62) rotate(18)", shape("M-8 28Q0 64 8 28Z", "#f6c768") + shape("M-14 6L-32 34-12 28ZM14 6L32 34 12 28Z", "#e2705f") + shape("M0-54C24-34 22 6 14 30H-14C-22 6-24-34 0-54Z", "#f4f8fc") + shape("M0-54C10-45 15-35 17-24H-17C-15-35-10-45 0-54Z", "#e2705f") + ball(0, -4, 9, "#7cc4ea")); },
    dino: function () { return move(100, 74, shape("M-24 4L-14-12-4 2ZM-4-10L-4-26-14-14ZM-44 22L-38 6-28 16Z", "#f0b240") + shape("M-72 40C-46 40-46 8-14 4-4 0-4-14-2-30 0-54 48-54 50-34 52-20 38-15 26-14 30 4 28 22 24 44H6V32H-14V44H-32V36C-48 46-66 48-72 40Z", "#8fc58f") + dot(24, -36, 3.600, INK) + dot(38, -27, 4, "#f0786e", 'opacity=".45"') + line("M36-22q6 0 10-5", INK, 2.400) + line("M26 0q9-1 12 5", INK, 3)); },
    whale: function () { return move(94, 76, line("M-26-36q-2-18-16-20M-26-36q2-18 16-20", "#7cc4ea", 5) + shape("M-64 0C-64 40 34 44 54 10 62 4 74-4 78-26 64-26 56-20 52-12 46-24 34-26 28-24 30-10 38-4 38 4 22 0 14-32-24-32-50-32-64-20-64 0Z", "#7cb2dc") + p("M-62 8C-54 36 14 38 38 20 10 26-30 24-62 8Z", "#fff", 'opacity=".7"') + dot(-40, -4, 3.600, INK) + line("M-54 8q8 6 16 1", INK, 2.400)); },
    planet: function () { return spark(36, 30, .8) + spark(168, 28, .7) + g("translate(100 66) rotate(-16)", line("M-66 0A66 17 0 0 1 66 0", INK, 11) + line("M-66 0A66 17 0 0 1 66 0", "#f6c768", 7) + ball(0, 0, 38, "#c79ad8") + p("M-34-14Q0-4 35-13L37-4Q0 6-37-4Z", "#a56bb0", 'opacity=".6"') + line("M-66 0A66 17 0 0 0 66 0", INK, 11) + line("M-66 0A66 17 0 0 0 66 0", "#f6c768", 7)); },
    owl: function () { return move(100, 70, limb("M-14 44V52M14 44V52", "#e79a52", 4) + shape("M-38-34L-34-58-14-44H14L34-58 38-34C48 10 34 46 0 46S-48 10-38-34Z", "#b98a63") + oval(0, 20, 20, 22, "#f3dcc0") + ball(-15, -22, 14, "#fff") + ball(15, -22, 14, "#fff") + dot(-13, -21, 6, INK) + dot(13, -21, 6, INK) + dot(-11, -23, 2, "#fff") + dot(15, -23, 2, "#fff") + shape("M-6-10H6L0 2Z", "#f0b240") + line("M-10 16q5 5 10 0q5 5 10 0M-6 28q3 4 6 0q3 4 6 0", "#b98a63", 2.500) + shape("M-40-4C-54 14-46 32-34 34-32 20-34 8-40-4ZM40-4C54 14 46 32 34 34 32 20 34 8 40-4Z", "#9a6d49")); },
    bus: function () { return move(100, 76, box(-72, -46, 144, 74, 14, "#f6c768") + flat(-71, 4, 142, 8, 0, "#e79a52") + [-58, -28, 2].map(function (x) { return box(x, -34, 24, 24, 5, "#bfe3f2"); }).join("") + box(36, -34, 26, 50, 5, "#bfe3f2") + ball(66, 10, 5, "#fff") + [-40, 38].map(function (x) { return ball(x, 30, 14, "#3b3f52") + dot(x, 30, 6, "#d5dbe4"); }).join("")); },
    rainbow: function () { return move(100, 104, ["#e2705f", "#f0b240", "#8fc58f", "#7cb2dc", "#a56bb0"].map(function (c, i) { var r = 76 - i * 11; return line("M-" + r + " 0A" + r + " " + r + " 0 0 1 " + r + " 0", c, 12); }).join("") + [-56, 56].map(function (x) { return move(x, 4, shape("M-30 10C-40 8-38-8-26-8-24-22-4-24 2-14 12-22 28-14 26-2 38 0 36 12 28 10Z", "#fff")); }).join("")); },
    turtle: function () { return move(92, 78, shape("M-40 14H-22V34H-40ZM18 14H36V34H18ZM-50 16L-66 26-46 26Z", "#a9cf8b") + shape("M36 14C46 20 50-8 62-14 80-20 88 6 74 14 64 20 56 30 36 26Z", "#a9cf8b") + shape("M-54 20C-54-48 46-48 46 20Z", "#5b9a62") + line("M-20 18L-26-10-4-28 18-10 12 18M-26-10L-46 0M18-10L38 0", "#a9cf8b", 3.500) + dot(68, -3, 3.300, INK) + line("M68 6q5 2 8-2", INK, 2.200)); },
    cupcake: function () { return move(100, 70, shape("M-32 6L-22 48H22L32 6Z", "#7cb2dc") + line("M-14 14L-10 44M0 14V44M14 14L10 44", "#fff", 3) + shape("M-42 10C-52-8-30-16-28-18-28-34-14-34-12-40-6-52 10-50 12-40 16-34 30-32 28-18 34-14 52-8 42 10Z", "#ffc9d6") + ball(0, -50, 8, "#e2574c") + [["-22 -4", "#f6c768"], ["-4 -16", "#7cc4ea"], ["14 -24", "#8fc58f"], ["24 -4", "#a56bb0"], ["4 0", "#e2705f"]].map(function (a) { return "<g transform=\"translate(" + a[0] + ") rotate(30)\">" + flat(-4, -1.5, 8, 3.500, 1.500, a[1]) + "</g>"; }).join("")); },
    snail: function () { return move(100, 74, line("M-52-14L-60-32M-44-14L-40-32", INK, 3) + dot(-60, -34, 4, INK) + dot(-40, -34, 4, INK) + shape("M-64 38C-70 20-64-16-48-16-32-16-36 14-22 22H40C58 22 66 32 72 40H-58Q-63 41-64 38Z", "#f3dcc0") + ball(12, -8, 35, "#e79a52") + line("M12-8C18-14 24-4 16 2 4 10-8-2-4-14 2-32 34-30 36-8 36 6 28 16 16 19", "#a8602c", 4) + line("M-58 6q6 5 11 0", INK, 2.300)); },
    bee: function () { return move(100, 72, oval(-8, -34, 15, 24, "#dff1fa", 'stroke="' + INK + '" stroke-width="2" transform="rotate(-18 -8 -34)"') + oval(18, -32, 13, 21, "#dff1fa", 'stroke="' + INK + '" stroke-width="2" transform="rotate(16 18 -32)"') + shape("M46 2L64 8 46 16Z", INK) + oval(0, 8, 50, 31, "#f6c768", 'stroke="' + INK + '" stroke-width="2"') + p("M-4-22.500Q-14 8-4 38.500L10 38Q0 8 10-22ZM24-19Q16 8 24 35L36 29Q30 8 36-13Z", INK) + line("M-34-14Q-40-30-50-30M-26-18Q-28-34-36-38", INK, 2.600) + dot(-30, 3, 3.600, INK) + line("M-38 14q6 5 12 0", INK, 2.300) + dot(-20, 13, 4.500, "#f0786e", 'opacity=".5"')); },
    coach: function () { return who(MUM, { x: 66, y: 190, s: .96, half: true, eyes: "happy" }) + who(KID, { x: 138, y: 172, s: .74, half: true, mouth: "open" }) + star(104, 28, .9); },
    checkup: function () { return heart(100, 76, 3.700, "#f08a9b", "pulse") + smile(100, 68, 1.600) + line("M40 14Q26 80 66 98T126 112", "#33405f", 5) + line("M34 14h12", INK, 7) + ball(138, 108, 13, "#dfe9f2") + ball(138, 108, 6, "#8a98ab"); },
    warning: function () { return bottle(70, 72, 1.150, bang()) + move(148, 74, shape("M0-40L42 34H-42Z", "#f6c768", 3) + line("M0-14V10", INK, 7) + dot(0, 23, 4.500, INK)); },
    baby: function () { return baby(100, 124, .98) + heart(172, 40, 1.100) + spark(28, 40, .9, "#f0b240"); },
    school: function () { return box(22, 60, 156, 58, 5, "#fff6e4") + shape("M66 60L100 28 134 60Z", "#e2705f") + box(70, 58, 60, 60, 3, "#fffdf6") + clock(100, 62, 12) + box(86, 86, 28, 32, 3, "#4d8f9b") + [34, 146].map(function (x) { return box(x, 74, 20, 20, 3, "#bfe3f2"); }).join("") + line("M100 28V6", INK, 3) + shape("M102 6L124 12 102 19Z", "#7bb661"); },
    card: function () { return g("translate(100 70) rotate(-5)", box(-74, -44, 148, 88, 12, "#62bdb8") + flat(-73, -26, 146, 14, 0, "#2f7f82") + box(-60, 0, 34, 28, 5, "#fff") + heart(-43, 14, .8, "#f08a9b", "pulse") + line("M-12 6H54M-12 22H30", "#fff", 5)); },
    umbrella: function () { return line("M100 40V104q0 12 12 12t12-12", INK, 6) + shape("M22 66C26 8 174 8 178 66 162 54 142 54 126 66 114 54 86 54 74 66 58 54 38 54 22 66Z", "#8f9ddb") + p("M74 66C74 40 86 22 100 22 114 22 126 40 126 66 114 54 86 54 74 66Z", "#f6c768") + heart(60, 94, 1.600, "#f08a9b", "pulse"); },
    house: function () { return house(92, 122, 1.200, "#8a5fae") + tree(170, 122, .55, "#8fc58f") + heart(92, 74, 0) + heart(26, 40, 1); },
    coins: function () { return [0, 1, 2, 3].map(function (i) { return oval(56, 110 - i * 13, 30, 9, "#f6c768", 'stroke="' + INK + '" stroke-width="2"'); }).join("") + at(142, 74, .95, calendar(0, 0, 1)); },
    // Find care
    phonecall: function () { return who(DAD, { x: 66, y: 192, s: .96, half: true, mouth: "open", arms: [{ side: -1, to: [-31, -40] }, { side: 1, to: [38, -98], bend: [52, -62], hold: box(-6, -20, 12, 28, 4, "#33405f") }] }) + bubble(158, 40, 66, 48, dots("#10505f"), true); },
    // Parents
    praise: function () { return bubble(88, 54, 124, 78, heart(0, 0, 2, "#f08a9b", "pulse"), true) + star(170, 90, 1.100); },
    tea: function () { return cup(94, 82, 1.250); },
    letter: function () { return box(28, 32, 118, 80, 8, "#fff") + line("M30 38L87 80 144 38", INK, 3) + heart(87, 78, 1.900, "#f08a9b", "pulse") + phone(168, 70, .95, dot(0, 0, 7, "#7bb661")); },
    starkid: function () { return who(KID, { x: 100, y: 200, s: .94, half: true, eyes: "happy", mouth: "open", arms: [{ side: -1, to: [-56, -104], bend: [-52, -66], cls: "flap" }, { side: 1, to: [56, -104], bend: [52, -66], cls: "flap2" }] }) + star(36, 66, 1.200) + star(164, 66, 1.200) + star(154, 24, .7) + star(46, 26, .7); },
    buddies: function () { return two(MUM, AUNT, heart(100, 26, 1.200)); },
    picnic: function () { return tree(152, 120, .8, "#8fc58f") + shape("M14 122L34 106H124L144 122Z", "#e2705f") + line("M44 114H114", "#fff", 4) + who(GIRL, { x: 50, y: 118, s: .52, mouth: "open" }) + who(KID, { x: 98, y: 118, s: .52, eyes: "happy" }); },
    // Ask
    toddler: function () { return who(GIRL, { x: 78, y: 124, s: .66, mouth: "open" }) + ball(144, 104, 19, "#f6c768") + line("M127 100q17 10 34 0", "#fff", 3); },
    grownup: function () { return two(WORKER, DOC2); },
    sleep: function () { return bed(104, 120, .92, { skin: 1, hair: "#5a3a2e", style: "spiky", eyes: "sleep", mouth: "calm" }) + p("M150 14A20 20 0 1 0 168 44 16 16 0 0 1 150 14Z", "#f6c768") + spark(100, 26, .9, "#f0b240") + spark(184, 24, .6, "#f0b240"); },
    seizure: function () { return at(54, 68, .56, onSide(ASLEEP)) + clock(158, 34, 19, "tick2"); },
    clinic: function () { return hospital(100, 124, .7); },
    choke: function () { return who(WORKER, { x: 100, y: 194, s: .98, half: true, mouth: "open", arms: [{ side: -1, to: [-9, -82], bend: [-48, -44] }, { side: 1, to: [9, -80], bend: [48, -44] }] }) + line("M34 44l-12-6M32 62H18M166 44l12-6M168 62h14", "#c0523f", 4); },
    allergy: function () { return g("translate(74 66) rotate(-32)", box(-52, -13, 88, 26, 10, "#fff") + flat(-22, -12, 38, 24, 0, "#f6c768") + box(-64, -10, 16, 20, 4, "#7cc4ea") + box(36, -9, 18, 18, 5, "#f08a3c")) + shape("M146 44C166 40 176 58 168 74 182 88 172 112 154 112S126 92 138 76C130 62 134 46 146 44Z", "#e0a765") + line("M144 56l8 6M154 54l6 8M142 92l10 6M156 88l8 8", "#a8714a", 2.500); },
    poison: function () { return bottle(62, 72, 1.150, bang()) + phone(142, 70, 1.350, line("M-6-10l5 10 8 6", "#10505f", 5)) + line("M174 44q10 10 0 22M184 34q18 20 0 42", INK, 3); },
    tap: function () { return shape("M24 24H92Q120 24 120 52V60H96V54Q96 46 88 46H24Z", "#b9c6d3") + box(48, 8, 32, 14, 5, "#8a98ab") + p("M99 60H117V122H99Z", "#7cc4ea", 'opacity=".85"') + limb("M186 104H128", SKIN[1], 24) + limb("M128 98H92M128 110H94", SKIN[1], 7) + drop(76, 104, .8) + drop(134, 74, .7); },
    nose: function () { return g("rotate(8 100 110)", who(KID, { x: 92, y: 194, s: .98, half: true, mouth: "calm", eyes: "sleep", arms: [{ side: -1, to: [-31, -40] }, { side: 1, to: [4, -102], bend: [54, -66], hold: move(-2, 8, shape("M-14-8L12-10 16 14 0 8-14 16Z", "#fff")) }] })); }
  };
  for (var k in MORE) PICS[k] = MORE[k];

  /* ---------- Large scenes for the empty side of a section: width, height, drawing ---------- */
  var BIG = {
    recovery: [440, 270, function () {
      return dot(230, 130, 122, "#f6dcd6") + oval(220, 236, 206, 26, "#e9b9ae") + clock(384, 62, 34, "tick2") + who(MUM, { x: 236, y: 262, s: 1.180, half: true, mouth: "calm", arms: [{ side: 1, to: [31, -40] }] }) + at(100, 176, 1.080, onSide(ASLEEP)) +
        limb("M212 180Q184 184 166 190", MUM.top, 12) + ball(164, 192, 8, SKIN[1]) + heart(70, 60, 1.300) + spark(120, 30, 1, "#f0b240");
    }],
    dayscene: [400, 640, function () {
      return flat(0, 0, 400, 640, 0, "#ffe9bd") + dot(306, 66, 62, "#ffd98a", 'opacity=".6"') + dot(306, 66, 40, "#f6b93f") + smile(306, 66, 2) + cloud(110, 50, .8) + who(GIRL, { x: 146, y: 214, s: .86, eyes: "happy", mouth: "open", arms: [{ side: -1, to: [-36, -58], bend: [-40, -62] }, { side: 1, to: [36, -58], bend: [40, -62] }] }) + table(196, 180, 260) + bowl(150, 162, .9) + glass(232, 157, .9) + apple(284, 156, .8) +
        p("M0 214Q100 192 200 210T400 204V440H0Z", "#bfe6f5") + cloud(300, 258, .7) + tree(318, 416, 1.350, "#7fbf7a") + p("M0 402Q120 384 220 404T400 398V460H0Z", "#8fcf86") + who(KID, { x: 104, y: 418, s: .84, mouth: "open", arms: [{ side: -1, to: [-31, -40] }, WAVE] }) + move(196, 396, ball(0, 0, 20, "#f08a9b") + line("M-17-5q17 10 34 0", "#fff", 3), "float") + flower(244, 420) + flower(30, 424, "#ffc9d6") +
        p("M0 446Q110 424 210 444T400 438V640H0Z", "#4c5590") + p("M318 476A34 34 0 1 0 350 526 27 27 0 0 1 318 476Z", "#ffe6a6") + spark(70, 486, 1.100) + spark(150, 474, .8) + spark(238, 500, 1) + p("M0 606H400V640H0Z", "#3b4377") + g("", bed(176, 612, 1.300, { skin: 2, hair: "#2f2730", style: "buns", eyes: "sleep", mouth: "calm" }), "breathe");
    }],
    topics: [420, 600, function () {
      function b(x, y, r, c, inner, cls) { return move(x, y, ball(0, 0, r, c) + inner, cls || "float"); }
      return dot(210, 330, 200, "#cfe3f1") + dot(210, 330, 150, "#dcebf5") + b(94, 92, 44, "#fff", at(0, 4, 1.300, apple(0, 0, 1))) + b(210, 58, 40, "#fff", p("M4-22A22 22 0 1 0 22 12 18 18 0 0 1 4-22Z", "#f0b240")) + b(326, 98, 46, "#fff", at(0, 24, .32, hospital(0, 0, 1))) + b(52, 214, 38, "#fff", heart(0, 0, 1.700, "#f08a9b", "pulse")) + b(368, 222, 38, "#fff", at(0, 0, 1.200, star(0, 0, 1))) + bubble(210, 192, 96, 66, line("M-9-10Q-8-20 1-19 11-17 8-8 1-3 1 4", "#265478", 6) + dot(1, 15, 4, "#265478")) +
        oval(210, 566, 196, 22, "#a9c9df") + robot(292, 562, 1.450) + who(KID, { x: 122, y: 564, s: 1.180, mouth: "open", arms: [{ side: -1, to: [-31, -40] }, WAVE] }) + at(206, 566, 1, box(-34, -14, 60, 14, 3, "#e2705f") + box(-28, -28, 58, 14, 3, "#f6c768") + box(-34, -42, 54, 14, 3, "#62bdb8"));
    }],
    teatime: [380, 440, function () {
      return dot(196, 220, 172, "#e6dcf4") + box(48, 40, 96, 84, 8, "#bfe3f5") + line("M96 40V124M48 82H144", "#fff", 5) + dot(120, 62, 12, "#f6c768") + lamp(332, 398) + oval(196, 402, 170, 20, "#c9b6e3") + box(92, 218, 200, 168, 44, "#8f76b5") + box(76, 296, 44, 100, 18, "#a48ccb") + box(264, 296, 44, 100, 18, "#a48ccb") +
        who(MUM, { x: 192, y: 398, s: 1.350, eyes: "happy", arms: [{ side: -1, to: [-8, -58], bend: [-40, -48] }, { side: 1, to: [14, -58], bend: [42, -48] }] }) + at(196, 318, .62, cup(0, 0, 1)) + who(GIRL, { x: 70, y: 420, s: .82, mouth: "open" }) + at(318, 424, .8, blocks(0, 0)) + heart(268, 90, 1.500) + heart(306, 140, 1, "#cf86b2");
    }],
    hug: [430, 360, function () { return g("translate(-170 0)", SCENES.parents()); }],
    map: [640, 134, function () {
      return at(0, 14, 1, p("M0 78Q80 58 170 74T350 66 520 72 640 60V120H0Z", "#cfe8d2") + line("M-10 104C90 112 120 70 220 86S360 116 440 92 560 84 660 96", "#8a98ab", 20) + p("M-10 104C90 112 120 70 220 86S360 116 440 92 560 84 660 96", "none", 'stroke="#fff" stroke-width="2.5" stroke-dasharray="12 10"') + house(70, 82, .62) + house(142, 70, .5, "#8a5fae") + tree(196, 74, .5, "#8fc58f") + tree(330, 78, .6, "#8fc58f") + tree(404, 78, .45) + hospital(520, 82, .46) + tree(604, 78, .55, "#8fc58f") + pin(70, 24, .5, "#f0b240") + pin(562, 44, .7) + move(272, 90, g("scale(.42)", carBody()), "nudge") + cloud(250, 24, .34, ".9") + cloud(430, 20, .3, ".9"));
    }]
  };

  /* ---------- Find care: a building for each kind of place, with the ages it sees in front ---------- */
  var ROOF = ["#e2705f", "#4d8f9b", "#8a5fae", "#d99a3e", "#5d8fb8"];
  function clinic(org, id, ages) {
    var c = ROOF[id.split("").reduce(function (n, x) { return n + x.charCodeAt(0); }, 0) % ROOF.length], b, spots = { 1: [132], 2: [112, 158], 3: [92, 134, 172] }[ages.length] || [];
    var windows = function (xs, y) { return xs.map(function (x) { return box(x, y, 11, 13, 2, "#bfe3f2"); }).join(""); };
    if (/child|kid|pediatric|great ormond|starship/i.test(org)) b = box(22, 46, 112, 76, 5, "#fffdf6") + box(56, 20, 44, 102, 5, c) + sofaHeart(78, 42, 1.100).replace("#f08a9b", "#fff") + windows([30, 44, 104, 118], 58) + windows([30, 44], 80) + box(68, 92, 20, 30, 3, "#fff6e4") + line("M24 46V16M130 46V26", INK, 2) + ball(24, 14, 9, "#f6c768") + ball(130, 22, 8, "#f08a9b");
    else if (/universit|college|school|stanford|ucla|institute|yale/i.test(org)) b = shape("M14 52L78 14 142 52Z", c) + box(20, 52, 116, 9, 2, "#fffdf6") + box(26, 61, 104, 55, 2, "#fff6e4") + [36, 56, 90, 110].map(function (x) { return box(x, 61, 10, 55, 3, "#ffffff"); }).join("") + box(70, 80, 16, 36, 2, "#7a5540") + box(16, 114, 124, 8, 2, "#e3dccb") + ball(78, 38, 7, "#fff");
    else if (/nonprofit|foundation|center$/i.test(org)) b = at(76, 122, 1.150, house(0, 0, 1, c)) + heart(76, 44, .8, "#fff");
    else b = box(20, 52, 116, 70, 5, "#fffdf6") + box(54, 18, 48, 104, 5, "#fff") + p("M74 28h8v8h8v8h-8v8h-8v-8h-8v-8h8Z", "#3f9a6b") + windows([28, 42, 106, 120], 64) + windows([28, 120], 88) + box(66, 92, 24, 30, 3, "#7cc4ea") + shape("M58 92H98L92 82H64Z", c);
    return '<svg class="pic place" viewBox="0 0 200 130" aria-hidden="true" focusable="false"><ellipse cx="100" cy="123" rx="94" ry="6" fill="#000" opacity=".1"/>' + still(b) + ages.map(function (a, i) { return '<use href="#pp-' + a + '" x="' + spots[i] + '" y="122"/>'; }).join("") + "</svg>";
  }
  function people() {
    if (document.getElementById("pp-child")) return;
    document.body.insertAdjacentHTML("beforeend", '<svg class="sr" aria-hidden="true" focusable="false"><defs>' + [["child", GIRL, .4], ["teen", TEEN, .5], ["adult", DAD, .56]].map(function (a) { return '<g id="pp-' + a[0] + '">' + still(who(a[1], { x: 0, y: 0, s: a[2] })) + "</g>"; }).join("") + "</defs></svg>");
  }

  /* ---------- The illustrated page behind the cards ---------- */
  // Things that float in the empty margins of wide windows, and a landscape above the footer
  var DECOR = {
    "health.html": [function () { return heart(0, 0, 3.200) + ""; }, function () { return at(-85, -60, .85, PICS.pills()); }, function () { return at(-80, -56, .8, PICS.diary()); }, function () { return clock(0, 0, 38); }, function () { return at(-85, -60, .85, PICS.checkup()); }],
    "food.html": [function () { return apple(0, 0, 2.200); }, function () { return carrot(0, 0, 20, 1.900); }, function () { return at(-85, -60, .85, PICS.water()); }, function () { return pear(0, 0, 1.300); }, function () { return at(-85, -60, .85, PICS.milk()); }, function () { return at(-85, -60, .85, PICS.fish()); }],
    "treatments.html": [function () { return at(0, 40, 1.500, blocks(0, 0)); }, function () { return bubble(0, 0, 110, 74, heart(0, 0, 1.600), false); }, function () { return at(-85, -60, .85, PICS.day()); }, function () { return star(0, 0, 2.200); }, function () { return at(-85, -60, .85, PICS.train()); }],
    "care.html": [function () { return pin(0, 50, 1.700); }, function () { return hospital(0, 60, .66); }, function () { return tree(0, 50, 1.300, "#8fc58f"); }, function () { return calendar(0, 0, 1); }, function () { return pin(0, 50, 1.700, "#f0b240"); }, function () { return house(0, 50, 1.200, "#8a5fae"); }],
    "parents.html": [function () { return heart(0, 0, 3); }, function () { return cup(0, 0, 1.100); }, function () { return star(0, 0, 2.200); }, function () { return tree(0, 50, 1.300); }, function () { return at(-82, -60, .85, PICS.letter()); }],
    "achievements.html": [function () { return star(0, 0, 2.200); }, function () { return trophy(0, 36, 1.300); }, function () { return heart(0, 0, 3); }, function () { return at(-70, -58, .7, PICS.medal()); }, function () { return at(-82, -60, .85, PICS.letter()); }],
    "ask.html": [function () { return bubble(0, 0, 110, 74, line("M-9-10Q-8-20 1-19 11-17 8-8 1-3 1 4", "#265478", 6) + dot(1, 15, 4, "#265478"), false); }, function () { return at(0, 0, 1.400, KIT); }, function () { return star(0, 0, 2.200); }, function () { return heart(0, 0, 3); }, function () { return at(-80, -56, .8, PICS.diary()); }]
  };
  var LAND = {
    "health.html": function () { return tree(210, 214, 1.300) + tree(1240, 210, 1.150) + flower(320, 226) + flower(344, 232, "#ffc9d6") + who(MUM, { x: 690, y: 236, s: .8, eyes: "happy" }) + who(KID, { x: 752, y: 236, s: .6, mouth: "open", arms: [{ side: -1, to: [-31, -40] }, WAVE] }) + heart(722, 70, 1); },
    "food.html": function () { return [190, 330, 1130, 1270].map(function (x, i) { return tree(x, 214 - i % 2 * 6, 1.200, "#7fbf7a") + [[-20, -78], [14, -92], [26, -60]].map(function (a) { return dot(x + a[0], 214 + a[1], 7, "#e2574c"); }).join(""); }).join("") + who(DAD, { x: 690, y: 236, s: .82, wear: "apron" }) + who(GIRL, { x: 756, y: 236, s: .62, mouth: "open" }) + at(830, 232, .9, apple(0, -18, 1) + apple(40, -18, .9)); },
    "treatments.html": function () { return tree(200, 212, 1.200) + tree(1260, 210, 1.200, "#8fc58f") + who(GIRL, { x: 650, y: 236, s: .66, mouth: "open", arms: [{ side: -1, to: [-31, -40] }, WAVE] }) + at(740, 236, 1, blocks(0, 0)) + who(KID, { x: 820, y: 236, s: .66, eyes: "happy" }) + flower(420, 230) + flower(1040, 228, "#ffc9d6"); },
    "care.html": function () { return hospital(720, 226, 1.050) + house(330, 220, 1) + house(1090, 220, 1, "#8a5fae") + tree(200, 216, 1.150, "#8fc58f") + tree(560, 222, .8) + tree(890, 222, .9, "#8fc58f") + tree(1240, 214, 1.150, "#8fc58f") + at(440, 236, .6, carBody()); },
    "parents.html": function () { return tree(210, 214, 1.350) + tree(1230, 212, 1.250) + who(MUM, { x: 640, y: 236, s: .8, eyes: "happy" }) + who(KID, { x: 704, y: 236, s: .6, mouth: "open" }) + who(AUNT, { x: 800, y: 236, s: .8, mouth: "open" }) + who(GIRL, { x: 862, y: 236, s: .58, eyes: "happy" }) + heart(752, 60, 1.200) + flower(400, 228) + flower(1060, 228, "#ffc9d6"); },
    "achievements.html": function () { return tree(200, 214, 1.300, "#8fc58f") + tree(1250, 212, 1.250) + tree(330, 220, .8) + shape("M560 238L590 214H850L880 238Z", "#e2705f") + line("M610 226H830", "#fff", 5) + who(DAD, { x: 630, y: 226, s: .74, eyes: "happy" }) + who(KID, { x: 690, y: 228, s: .58, mouth: "open", arms: [{ side: -1, to: [-31, -40] }, WAVE] }) + who(GIRL, { x: 750, y: 228, s: .58, eyes: "happy" }) + who(AUNT, { x: 812, y: 226, s: .74, mouth: "open" }) + heart(720, 70, 1.200) + flower(430, 230) + flower(1040, 228, "#ffc9d6"); },
    "ask.html": function () { return tree(210, 214, 1.250, "#8fc58f") + tree(1240, 212, 1.250) + robot(720, 236, .78) + who(TEEN, { x: 630, y: 236, s: .78, mouth: "open", arms: [{ side: -1, to: [-31, -40] }, WAVE] }) + flower(420, 230) + flower(1040, 228, "#ffc9d6"); }
  };
  function backdrop(page) {
    if (!DECOR[page]) return "";
    var strip = function (side, shift) {
      var d = DECOR[page], step = 330, out = "", i;
      for (i = 0; i < d.length; i++) out += move(100 + (i % 2 ? 14 : -14), 170 + i * step, still(d[(i + shift) % d.length]()));
      return '<svg class="margin ' + side + '" aria-hidden="true" focusable="false"><defs><pattern id="mg-' + side + '" width="200" height="' + d.length * step + '" patternUnits="userSpaceOnUse">' + out + '</pattern></defs><rect width="200" height="100%" fill="url(#mg-' + side + ')"/></svg>';
    };
    return '<div class="backdrop" aria-hidden="true">' + strip("left", 0) + strip("right", 2) + '<svg class="land" viewBox="0 0 1440 260" preserveAspectRatio="xMidYMax slice" focusable="false">' + cloud(420, 60, .9) + cloud(1010, 44, .7) +
      '<path class="far" d="M0 150C220 90 420 170 700 130S1180 90 1440 140V260H0Z"/><path class="near" d="M0 206C260 176 480 220 760 198S1200 176 1440 200V260H0Z"/>' + LAND[page]() + "</svg></div>";
  }

  function svg(cls, w, h, inner) { return '<svg class="' + cls + '" viewBox="0 0 ' + w + " " + h + '" aria-hidden="true" focusable="false">' + inner + "</svg>"; }

  // A night sky with one star for each milestone. The first n of its 24 stars are lit.
  var SPOTS = [[232, 92], [150, 70], [312, 64], [80, 118], [196, 148], [282, 138], [366, 116], [126, 164], [52, 52], [240, 36], [348, 178], [66, 200], [182, 214], [270, 204], [108, 34], [392, 52], [402, 222], [34, 154], [226, 262], [120, 250], [320, 246], [44, 262], [376, 286], [412, 164]];
  function night(n) {
    return svg("pic big", 440, 460, flat(0, 0, 440, 460, 0, "#2b3560") + oval(220, 440, 330, 130, "#39477c") + SPOTS.map(function (s, i) { return i < n ? dot(s[0], s[1], 24, "#f6c768", 'opacity=".16"') + star(s[0], s[1], .82) : p("M0-15L4.500-5 15-4 7.500 4 10 14 0 9-10 14-7.500 4-15-4-4.500-5Z", "none", 'transform="translate(' + s[0] + " " + s[1] + ')" stroke="#8d9ac9" stroke-width="1.800" stroke-dasharray="3 3" stroke-linejoin="round"'); }).join("") +
      p("M0 402Q110 352 220 368T440 360V460H0Z", "#6fa37a") + who(MUM, { x: 268, y: 436, s: .96, eyes: "happy", arms: [{ side: 1, to: [31, -40] }, { side: -1, to: [-31, -40] }] }) + who(KID, { x: 190, y: 438, s: .76, mouth: "open", arms: [{ side: 1, to: [31, -40] }, { side: -1, to: [-46, -112], bend: [-46, -76] }] }) + flower(70, 428) + flower(372, 420, "#ffc9d6"));
  }

  window.ART = {
    night: night,
    pic: function (name) { return PICS[name] ? svg("pic", 200, 130, PICS[name]()) : BIG[name] ? svg("pic big", BIG[name][0], BIG[name][1], BIG[name][2]()) : ""; },
    // The same picture without movement, for long lists
    icon: function (name) { return PICS[name] ? svg("pic", 200, 130, still(PICS[name]())) : ""; },
    clinic: function (org, id, ages) { people(); return clinic(org, id, ages); },
    backdrop: backdrop,
    // Everything behind a page's title: sky, ground and the scene
    scene: function (page) {
      var name = PAGE[page]; if (!name) return "";
      return '<svg class="sky" viewBox="0 0 1440 400" preserveAspectRatio="xMidYMin slice" aria-hidden="true">' + cloud(180, 70, 1.100, ".07") + cloud(640, 46, .8, ".07") + cloud(1090, 80, 1.300, ".13") + spark(930, 40, .8) + spark(1340, 50, .8) + "</svg>" +
        '<svg class="ground" viewBox="0 0 1440 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60C260 20 480 84 760 44S1220 6 1440 34V100H0Z"/></svg>' + svg("scene", 640, 360, SCENES[name]());
    },
    names: { scenes: Object.keys(SCENES), pics: Object.keys(PICS), big: Object.keys(BIG) }
  };
  document.querySelectorAll("[data-pic]").forEach(function (e) { e.innerHTML = ART.pic(e.getAttribute("data-pic")); });
  document.querySelectorAll("[data-icon]").forEach(function (e) { e.innerHTML = ART.icon(e.getAttribute("data-icon")); });
})();
