// The chat on ask.html, and the encouragement chat on parents.html and achievements.html (data-mode="parent" on its form), which is never saved to an account.
// The answers come from server/assistant.js.
// The conversation is kept in this browser tab. Signed-in people can also save it to their chat history (history.html).
(function () {
  "use strict";
  // "": questions on ask.html. "parent" and "child": encouragement (server/parent-support.js).
  var KINDS = {
    "": { ideas: ["What are the signs in a 2-year-old?", "How do adults get diagnosed?", "What helps with sleep?", "What do I do in a seizure?", "Hospitals in Kerala"], pics: ["toddler", "grownup", "sleep", "seizure", "clinic"], hello: "Type a question below, or try one of these." },
    parent: { ideas: ["I'm so tired today", "I feel alone with this", "I lost my temper", "I worry about the future", "Something good happened"], pics: ["sleep", "buddies", "calm", "future", "starkid"],
      hello: "This is for you, not just your child. Write anything, or start with one of these.", ask: "How are you doing?" },
    child: { ideas: ["Something new is scary", "They finished something hard", "Kind words before school", "They lost a game", "They don't want to start"], pics: ["checkup", "praise", "school", "calm", "timer"],
      hello: "Tell us what's happening, and get kind words to say to your child. Or start with one of these.", ask: "What is your child facing today?" }
  };
  var MODE, KEY, chat, esc = SS.esc, busy = null, pinned = true;
  function open(mode) {
    MODE = mode; KEY = mode ? "ss-chat-" + mode : "ss-chat"; chat = [];
    try { chat = (JSON.parse(sessionStorage.getItem(KEY)) || []).filter(function (m) { return m && typeof m.content === "string" && (m.role === "user" || m.role === "assistant"); }); } catch (e) { /* blocked or damaged: start fresh */ }
  }
  open(document.getElementById("chatForm").getAttribute("data-mode") || "");
  var ID = "ss-chat-id", me = null, chatId = 0;
  try { chatId = +sessionStorage.getItem(ID) || 0; } catch (e) { /* blocked */ }
  function setId(id) { chatId = id; try { if (id) sessionStorage.setItem(ID, id); else sessionStorage.removeItem(ID); } catch (e) { /* blocked */ } }
  // Saves the conversation to the signed-in person's account, if they want that.
  function store() {
    if (MODE || !me || !$("chatKeep").checked) return;
    var now = chat;
    SS.post("chats", { id: chatId, messages: chat.filter(function (m) { return !m.failed; }) }).then(function (d) {
      if (now === chat) setId(d.id);
      $("chatKept").textContent = "";
    }).catch(function () { $("chatKept").textContent = "We couldn't save this chat to your history."; });
  }
  function keep() { try { sessionStorage.setItem(KEY, JSON.stringify(chat.slice(-30))); } catch (e) { /* blocked: this page only */ } }

  // Turns the answer's simple marks into safe HTML. Everything is escaped first.
  function inline(t) {
    return esc(t).replace(/\[([^\[\]]+)\]\(([^()\s]+)\)/g, function (all, text, url) {
      if (/^[a-z]+\.html(&#35;|#)?[a-z]*$/.test(url)) return '<a href="' + url + '">' + text + "</a>";
      if (/^https:\/\/[^\s"<>]+$/.test(url)) return '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + text + '<span class="small"> (new tab)</span></a>';
      return text;
    }).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }
  function format(t) {
    var html = "", list = false;
    t.split("\n").forEach(function (l) {
      var item = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(l);
      if (!!item !== list) { html += item ? "<ul>" : "</ul>"; list = !!item; }
      if (item) html += "<li>" + inline(item[1]) + "</li>";
      else if (l.trim()) html += "<p>" + inline(l.replace(/^#+\s*/, "")) + "</p>";
    });
    return html + (list ? "</ul>" : "");
  }
  function bubble(m) {
    return '<div class="msg ' + (m.role === "user" ? "you" : "bot") + '"><p class="who">' + (m.role === "user" ? "You" : m.source === "ai" ? "AI assistant" : m.source === "site" ? "From our pages" : m.source === "limit" ? "Safety limit" : "Assistant") + "</p>" +
      (m.urgent ? '<p class="note urgent">' + esc(m.urgent).replace(/\b(800-222-1222|800-422-4453|911|988)\b/g, '<a href="tel:$1">$1</a>') + "</p>" : "") +
      (m.role === "user" ? "<p>" + esc(m.content).replace(/\n/g, "<br>") + "</p>" : m.content ? format(m.content) : m.failed ? "" : '<p class="small">Thinking…</p>') +
      (m.failed ? '<p class="error">' + esc(m.failed) + "</p>" : "") + "</div>";
  }

  var $ = function (id) { return document.getElementById(id); }, log = $("chatLog"), text = $("chatText"), send = $("chatSend");

  function draw() {
    var at = log.scrollTop;
    log.innerHTML = chat.length ? chat.map(bubble).join("") :
      '<p>' + KINDS[MODE].hello + '</p><div class="ideas">' +
      KINDS[MODE].ideas.map(function (i, n) { return '<button type="button" class="save" data-idea="' + esc(i) + '">' + ART.icon(KINDS[MODE].pics[n]) + "<span>" + esc(i) + "</span></button>"; }).join("") + "</div>";
    // Keep the newest question at the top, so its answer is read from the start. Stops once the reader scrolls.
    var asked = log.querySelectorAll(".you");
    log.scrollTop = pinned && asked.length ? asked[asked.length - 1].offsetTop : at;
    $("chatClear").hidden = !chat.length;
  }
  function working(on) { send.textContent = on ? "Stop" : "Send"; log.setAttribute("aria-busy", !!on); }

  function ask(q) {
    q = q.trim();
    if (!q || busy) return;
    chat.push({ role: "user", content: q });
    var past = chat.filter(function (m) { return m.content && !m.failed; }).slice(-8).map(function (m) { return { role: m.role, content: m.content }; });
    var m = { role: "assistant", content: "" }, stop = busy = new AbortController();
    chat.push(m);
    text.value = "";
    working(true);
    pinned = true;
    draw();
    $("chatSay").textContent = "Thinking.";
    var done = function () {
      if (busy !== stop) return; // cleared meanwhile
      busy = null;
      working(false);
      if (!m.content && !m.failed && !m.urgent) m.failed = "Stopped.";
      keep();
      if (m.content || m.urgent) store();
      draw();
      $("chatSay").textContent = (m.urgent || "") + " " + (m.failed || log.lastElementChild.innerText.replace(/^.*\n/, ""));
    };
    var take = function (line) {
      if (!line || busy !== stop) return;
      var o = JSON.parse(line);
      if (o.urgent) { m.urgent = o.urgent; $("chatSay").textContent = o.urgent; }
      if (o.reset) m.content = "";
      if (o.source) m.source = o.source;
      if (o.text) m.content += o.text;
      draw();
    };
    if (location.protocol === "file:") { m.failed = "The assistant needs the NeuroShine server. Start it with “node server/server.js”, then open http://localhost:5178."; done(); return; }
    fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: past, mode: MODE }), signal: stop.signal }).then(function (r) {
      if (!r.ok) return r.json().then(function (d) { m.failed = d.error; });
      var reader = r.body.getReader(), dec = new TextDecoder(), rest = "";
      return reader.read().then(function next(p) {
        var parts = (rest + dec.decode(p.value || new Uint8Array(), { stream: !p.done })).split("\n");
        rest = parts.pop();
        parts.forEach(take);
        return p.done ? null : reader.read().then(next);
      });
    }).catch(function () {
      if (!stop.signal.aborted) m.failed = "We couldn't finish that answer. Check your connection and try again. In danger? Call 911, or call or text 988.";
    }).then(done);
  }

  ["wheel", "touchmove", "keydown", "pointerdown"].forEach(function (n) { log.addEventListener(n, function () { pinned = false; }, { passive: true }); });
  $("chatClear").onclick = function () {
    if (busy) { busy.abort(); busy = null; working(false); }
    chat = [];
    setId(0);
    keep();
    draw();
    $("chatSay").textContent = "New chat started.";
    text.focus();
  };
  $("chatForm").onsubmit = function (e) {
    e.preventDefault();
    if (busy) busy.abort(); else ask(text.value);
  };
  text.onkeydown = function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!busy) ask(text.value); } };
  log.onclick = function (e) {
    var b = e.target.closest("[data-idea]");
    if (b) { ask(b.getAttribute("data-idea")); text.focus(); }
  };
  draw();
  SS.chatMode = function (mode) { // each keeps its own conversation
    if (mode === MODE) return;
    if (busy) { busy.abort(); busy = null; working(false); }
    open(mode);
    text.placeholder = KINDS[mode].ask;
    document.querySelector('label[for="chatText"]').textContent = KINDS[mode].ask;
    pinned = true;
    draw();
  };

  // Chat history, for signed-in people
  if (MODE) return;
  var opt = $("chatKeep");
  try { opt.checked = localStorage.getItem("ss-keep-chats") !== "no"; } catch (e) { /* blocked: on */ }
  opt.onchange = function () { try { localStorage.setItem("ss-keep-chats", opt.checked ? "yes" : "no"); } catch (e) { /* blocked: this page only */ } };
  function openSaved() {
    var want = +SS.hash().chat;
    if (!me || !want || busy) return;
    history.replaceState(null, "", "ask.html");
    SS.get("chat?id=" + want).then(function (d) {
      if (busy) return;
      chat = d.messages;
      setId(d.id);
      keep();
      pinned = true;
      draw();
      log.focus();
    }).catch(function (e) { $("chatKept").textContent = e.message; });
  }
  SS.me.then(function (u) {
    me = u;
    $("chatSave").hidden = !u;
    $("chatGuest").hidden = !!u;
    openSaved();
  });
  addEventListener("hashchange", openSaved);
})();
