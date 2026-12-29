// Voice notes, pictures and videos for the health diary.
// The files stay in this browser (IndexedDB) and are never sent to the site. Keep it that way: see README.md.
(function () {
  "use strict";
  var KINDS = { voice: "Voice note", photo: "Picture", video: "Video" };
  var MOST = 10, BIGGEST = 200 * 1024 * 1024, LONGEST = { voice: 600, video: 180 }; // files in one entry, bytes, seconds
  var MAGIC = "NEUROSHINE-DIARY-1\n";

  function baseType(t) { t = String(t || "").split(";")[0].trim().toLowerCase(); return /^(image\/(jpeg|png|webp)|(audio|video)\/[\w.+-]+)$/.test(t) ? t : ""; }

  // A saved copy: the diary as JSON, then the files one after another. Without files, a copy is plain JSON.
  function pack(diary, files) {
    var head = new Blob([JSON.stringify({ diary: diary, files: files.map(function (f) { return { id: f.id, type: f.blob.type, size: f.blob.size }; }) })]);
    return new Blob([MAGIC, ("00000000000" + head.size).slice(-12) + "\n", head].concat(files.map(function (f) { return f.blob; })), { type: "application/octet-stream" });
  }
  function unpack(file) {
    var from = MAGIC.length + 13;
    return file.slice(0, from).text().then(function (t) {
      if (t.indexOf(MAGIC) !== 0) return file.text().then(function (j) { return { diary: JSON.parse(j), files: [] }; });
      var body = from + (+t.slice(MAGIC.length) || 0);
      return file.slice(from, body).text().then(function (j) {
        var d = JSON.parse(j), pos = body;
        return { diary: d.diary, files: d.files.map(function (f) {
          var size = +f.size, type = baseType(f.type);
          if (!(size > 0) || pos + size > file.size) throw new Error("This copy is cut short");
          var blob = file.slice(pos, pos + size, type);
          pos += size;
          return { id: String(f.id), blob: blob, ok: !!type };
        }).filter(function (f) { return f.ok; }) };
      });
    });
  }
  if (typeof module !== "undefined") { module.exports = { pack: pack, unpack: unpack }; return; }

  // ---------- Storage ----------
  var opened = null, urls = Object.create(null);
  function db() {
    return opened || (opened = new Promise(function (ok, no) {
      var r = indexedDB.open("ss-health-files", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("files"); };
      r.onsuccess = function () { r.result.onclose = function () { opened = null; }; ok(r.result); };
      r.onerror = function () { no(r.error); };
    }).catch(function (e) { opened = null; throw e; }));
  }
  function run(mode, work) {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var t = d.transaction("files", mode), r = work(t.objectStore("files"));
        t.oncomplete = function () { ok(r && r.result); };
        t.onerror = t.onabort = function () { no(t.error); };
      });
    });
  }
  function forget(id) { if (urls[id]) URL.revokeObjectURL(urls[id]); delete urls[id]; }
  function keep(files) { return files.length ? run("readwrite", function (s) { files.forEach(function (f) { s.put({ blob: f.blob, made: Date.now() }, f.id); }); }) : Promise.resolve(); }
  function get(id) { return run("readonly", function (s) { return s.get(id); }).then(function (v) { return v ? v.blob : null; }); }
  function drop(ids) { ids.forEach(forget); return ids.length ? run("readwrite", function (s) { ids.forEach(function (id) { s.delete(id); }); }).catch(function () { /* the next visit tries again */ }) : Promise.resolve(); }
  function clear() { Object.keys(urls).forEach(forget); drafts = []; drawDrafts(); return run("readwrite", function (s) { s.clear(); }); }
  // Erases files that no entry uses. The minute's grace is for another tab that is saving right now.
  function sweep(used) {
    run("readwrite", function (s) {
      s.openCursor().onsuccess = function (e) {
        var c = e.target.result;
        if (!c) return;
        if (used.indexOf(c.key) < 0 && Date.now() - c.value.made > 60000) c.delete();
        c.continue();
      };
    }).catch(function () { /* nothing stored */ });
  }

  // ---------- Showing files ----------
  var $ = function (id) { return document.getElementById(id); };
  function clock(s) { s = Math.round(s); return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + s % 60; }
  function html(f, about, action) {
    var name = KINDS[f.kind] + (f.secs ? ", " + clock(f.secs) : ""), label = ' aria-label="' + KINDS[f.kind] + ", " + about + '"';
    return '<figure class="clip ' + f.kind + '" data-clip="' + f.id + '"><figcaption>' + name + "</figcaption>" +
      (f.kind === "photo" ? '<img alt="Picture, ' + about + '">' : f.kind === "video" ? "<video controls playsinline preload=\"metadata\"" + label + "></video>" : '<audio controls preload="metadata"' + label + "></audio>") +
      '<p class="lost" hidden></p><div class="acts"><a class="getclip" download hidden>Save the file</a>' + action + "</div></figure>";
  }
  function show(root) {
    root.querySelectorAll("[data-clip]").forEach(function (box) {
      var id = box.getAttribute("data-clip"), media = box.querySelector("img,video,audio"), link = box.querySelector(".getclip");
      function set(type) {
        media.src = link.href = urls[id];
        link.hidden = false;
        var end = { "image/jpeg": "jpg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "video/quicktime": "mov" }[type] || type.split("/")[1].replace(/^x-/, "");
        link.download = box.className.replace("clip ", "") + "-" + id.slice(0, 8) + "." + end;
      }
      function lost(t) { var p = box.querySelector(".lost"); p.textContent = t; p.hidden = false; media.hidden = true; }
      media.onerror = function () { lost("This browser can't play this file. Save it to open it in another app."); };
      // Some browsers record without writing the length. Jumping to the end makes them work it out.
      media.onloadedmetadata = function () { if (media.duration === Infinity) { media.ontimeupdate = function () { media.ontimeupdate = null; media.currentTime = 0; }; media.currentTime = 1e7; } };
      get(id).catch(function () { return null; }).then(function (blob) {
        var draft = drafts.filter(function (f) { return f.id === id; })[0];
        blob = blob || (draft && draft.blob);
        if (!blob) return lost("This file isn't in this browser any more.");
        if (!urls[id]) urls[id] = URL.createObjectURL(blob);
        set(blob.type);
      });
    });
  }

  // ---------- Recording ----------
  var drafts = [], stream = null, rec = null, chunks = [], began = 0, ticking = null, mode = "", facing = "environment", turn = 0, adding = 0, from = null, before = function () {};
  var view = $("camView"), panel = $("recorder"), go = $("recGo");
  function say(t) { $("clipMsg").textContent = t; }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function full() { if (drafts.length < MOST) return false; say("One entry can hold " + MOST + " files. Save this entry, then add another."); return true; }
  function add(kind, blob, secs) {
    var f = { id: newId(), kind: kind, secs: Math.round(secs || 0), blob: blob };
    drafts.push(f);
    drawDrafts();
  }
  function drawDrafts() {
    $("drafts").innerHTML = drafts.map(function (f) { return html(f, "not saved yet", '<button type="button" class="linkbtn" data-dropdraft="' + f.id + '">Remove</button>'); }).join("");
    show($("drafts"));
  }
  $("drafts").onclick = function (e) {
    var b = e.target.closest("[data-dropdraft]"), id = b && b.getAttribute("data-dropdraft");
    if (!b) return;
    drafts = drafts.filter(function (f) { return f.id !== id; });
    forget(id);
    drawDrafts();
    say("Removed.");
    $("recVoice").focus();
  };
  function close() {
    turn++;
    clearInterval(ticking);
    if (stream) stream.getTracks().forEach(function (t) { t.onended = null; t.stop(); });
    stream = rec = null;
    view.srcObject = null;
    panel.hidden = true;
    panel.classList.remove("on");
  }
  function why(e) {
    var what = mode === "voice" ? "microphone" : "camera", n = e && e.name;
    return n === "NotAllowedError" || n === "SecurityError" ? "The " + what + " is blocked. Allow it in your browser's settings for this site, or choose a file from this device." :
      n === "NotFoundError" || n === "OverconstrainedError" ? "We couldn't find a " + what + " here. You can choose a file from this device instead." :
      n === "NotReadableError" ? "Another app is using the " + what + ". Close it, then try again." : "Recording isn't working right now. You can choose a file from this device instead.";
  }
  function open(m, button) {
    if (rec) return;
    close();
    if (full()) return;
    before();
    mode = m;
    from = button || from;
    var md = navigator.mediaDevices, mine = turn, cam = m !== "voice" && { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } };
    if (!md || !md.getUserMedia || (m !== "photo" && !window.MediaRecorder)) { say("This browser can't record here. You can choose a file from this device instead."); return; }
    say("If your browser asks, choose Allow.");
    md.getUserMedia({ audio: m !== "photo", video: cam }).catch(function (e) {
      if (m === "video" && e.name === "NotFoundError") return md.getUserMedia({ video: cam }); // a camera without a microphone
      throw e;
    }).then(function (s) {
      if (mine !== turn) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = s;
      s.getTracks().forEach(function (t) { t.onended = function () { if (rec) stop(); else { close(); say("The " + (m === "voice" ? "microphone" : "camera") + " was turned off."); } }; });
      var v = s.getVideoTracks()[0];
      panel.hidden = false;
      view.hidden = !v;
      $("recFlip").hidden = !v || !(v.getSettings && v.getSettings().facingMode);
      $("recClose").hidden = false;
      $("recTime").textContent = "";
      go.textContent = m === "photo" ? "Take the picture" : m === "video" ? "Start recording" : "Stop";
      if (v) { view.srcObject = s; view.play().catch(function () { /* the picture still shows */ }); }
      say(m === "photo" ? "The camera is on." : m === "video" ? "The camera is on. It isn't recording yet." : "");
      if (m === "voice") begin();
      go.focus({ preventScroll: true });
      panel.scrollIntoView({ block: "nearest" });
    }).catch(function (e) { if (mine === turn) { close(); say(why(e)); } });
  }
  function begin() {
    var types = mode === "video" ? ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"] : ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/webm", "audio/mp4"], kind = mode;
    var type = types.filter(function (t) { return MediaRecorder.isTypeSupported(t); })[0];
    chunks = [];
    try {
      rec = new MediaRecorder(stream, Object.assign(type ? { mimeType: type } : {}, kind === "video" ? { videoBitsPerSecond: 1500000, audioBitsPerSecond: 64000 } : { audioBitsPerSecond: 64000 }));
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      rec.onerror = function () { stop(); };
      rec.onstop = function () {
        var secs = (Date.now() - began) / 1000, blob = new Blob(chunks, { type: baseType(rec && rec.mimeType) || baseType(type) || (kind === "video" ? "video/webm" : "audio/webm") }), cut = secs >= LONGEST[kind];
        close();
        if (!blob.size) { say("Nothing was recorded. Please try again."); return; }
        add(kind, blob, Math.min(secs, LONGEST[kind]));
        say((cut ? "It stopped at " + LONGEST[kind] / 60 + " minutes, the longest we can record. " : "") + (kind === "video" ? "Video" : "Voice note") + " added. Choose Save to keep it with this entry.");
        if (from) from.focus({ preventScroll: true });
      };
      rec.start(1000);
    } catch (e) { close(); say(why(e)); return; }
    began = Date.now();
    panel.classList.add("on");
    $("recClose").hidden = $("recFlip").hidden = true;
    go.textContent = "Stop";
    say("Recording.");
    ticking = setInterval(tick, 250);
    tick();
  }
  function tick() { var s = (Date.now() - began) / 1000; $("recTime").textContent = "Recording " + clock(Math.floor(s)); if (rec && s >= LONGEST[mode]) stop(); }
  function stop() { if (rec && rec.state !== "inactive") rec.stop(); }
  function jpeg(source, w, h) {
    var scale = Math.min(1, 1600 / Math.max(w, h)), c = document.createElement("canvas");
    c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    c.getContext("2d").drawImage(source, 0, 0, c.width, c.height);
    return new Promise(function (ok, no) { c.toBlob(function (b) { if (b) ok(b); else no(new Error("no picture")); }, "image/jpeg", .88); });
  }
  go.onclick = function () {
    if (rec) return stop();
    if (mode === "video") return begin();
    if (!view.videoWidth || full()) return;
    var mine = turn;
    adding++;
    jpeg(view, view.videoWidth, view.videoHeight).then(function (b) { add("photo", b); if (mine === turn) say("Picture added. Take another, or close the camera."); }, function () { say("That didn't work. Please try again."); }).then(function () { adding--; });
  };
  $("recVoice").onclick = function () { open("voice", this); };
  $("recVideo").onclick = function () { open("video", this); };
  $("takePhoto").onclick = function () { open("photo", this); };
  $("recFlip").onclick = function () { facing = facing === "user" ? "environment" : "user"; open(mode); };
  $("recClose").onclick = function () { close(); say(""); if (from) from.focus(); };

  // Files that are already on the device. Pictures are redrawn smaller, which also removes the place they were taken.
  $("pickFiles").onclick = function () { $("clipFile").click(); };
  $("clipFile").onchange = function () {
    var box = this, wrong = [], added = 0, room = MOST - drafts.length, files = Array.from(box.files), extra = files.length > room;
    if (!files.length) return;
    say("Adding…");
    adding++;
    files.slice(0, room).reduce(function (wait, file) {
      return wait.then(function () {
        var type = baseType(file.type), kind = /^image\//.test(file.type) ? "photo" : /^video\//.test(type) ? "video" : /^audio\//.test(type) ? "voice" : "";
        if (!kind) throw new Error();
        if (kind !== "photo") { if (!file.size || file.size > BIGGEST) throw new Error(); add(kind, new Blob([file], { type: type })); added++; return; }
        return createImageBitmap(file).then(function (b) { return jpeg(b, b.width, b.height); }).then(function (b) { add("photo", b); added++; });
      }).catch(function () { wrong.push(file.name); });
    }, Promise.resolve()).then(function () {
      adding--;
      box.value = "";
      say((added ? added + (added === 1 ? " file" : " files") + " added. Choose Save to keep " + (added === 1 ? "it" : "them") + " with this entry." : "") + (wrong.length ? " We couldn't add " + wrong.join(", ") + ". Use pictures, sound or video under 200 MB." : "") + (extra ? " One entry can hold " + MOST + " files, so some were left out." : ""));
    });
  };
  addEventListener("pagehide", function () { stop(); if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); });
  addEventListener("beforeunload", function (e) { if (rec || drafts.length) { e.preventDefault(); e.returnValue = ""; } });

  window.CLIPS = {
    pack: pack, unpack: unpack, keep: keep, get: get, drop: drop, clear: clear, sweep: sweep, html: html, show: show,
    drafts: function () { return drafts; },
    done: function () { close(); drafts = []; drawDrafts(); say(""); },
    busy: function () { return !!rec; },
    adding: function () { return adding > 0; },
    before: function (fn) { before = fn; }
  };
})();
