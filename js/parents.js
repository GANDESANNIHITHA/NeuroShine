// Kind words on parents.html and achievements.html. A new one on every visit, and none comes back until all have been shown.
// On achievements.html people choose who the words are for, and the chat below them follows (js/chat.js).
(function () {
  "use strict";
  var WORDS = { parent: [
    "You don't have to do everything today. One small thing is enough.",
    "You know your child better than any report does.",
    "A hard day isn't a bad parent. It's a hard day.",
    "Resting is part of looking after your child.",
    "Your child doesn't need perfect. They need you.",
    "Asking for help is a skill, and you're allowed to use it.",
    "Slow progress is still progress. So is a week of staying the same.",
    "You've got through every hard day so far.",
    "Someone out there learned from a parent like you how to be patient.",
    "The form can wait an hour. Drink something warm first.",
    "It's fine to love your child and be tired at the same time.",
    "Notice one thing your child enjoyed today. Enjoy it with them.",
    "You're allowed to say no to one more appointment.",
    "Calm comes back. It doesn't have to be this minute."
  ],
  // Read aloud to the child. Plain and literal, and about trying or being themselves, never about looking less autistic.
  child: [
    "You tried something hard today. Trying is brave.",
    "I like how much you know about the things you love.",
    "You can take a break. The job will still be there.",
    "Mistakes are how people learn. I make them too.",
    "You don't have to talk right now. I'm happy to sit with you.",
    "You told me what you needed. That helps me a lot.",
    "I love you on loud days and on quiet days.",
    "You can move, rock or flap. It's your body.",
    "You did one part. One part counts.",
    "It's okay to feel cross. I'll stay near you.",
    "Your ideas are interesting. Tell me more when you want to.",
    "You waited, and waiting is hard. Thank you.",
    "New things can feel strange. We can go slowly.",
    "I'm glad you're my child."
  ] };
  var $ = function (id) { return document.getElementById(id); }, kind = $("kind"), who = "parent", KEY = "ss-words", today = {};
  // The next words in the list, once per visit. Switching between parent and child and back keeps the same ones.
  function next(list) {
    var seen = {}, n;
    try { seen = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* blocked or damaged: start anywhere */ }
    n = Number.isInteger(seen[list]) && seen[list] >= 0 ? (seen[list] + 1) % WORDS[list].length : Math.floor(Math.random() * WORDS[list].length);
    seen[list] = n;
    try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) { /* blocked */ }
    return WORDS[list][n];
  }
  function show() { kind.textContent = today[who] = today[who] || next(who); }
  show();
  kind.setAttribute("role", "status");
  addEventListener("pageshow", function (e) { if (e.persisted) { today = {}; show(); } }); // came back with the Back button
  var pick = $("boostFor");
  if (!pick) return;
  pick.onchange = function (e) {
    who = e.target.value === "child" ? "child" : "parent";
    $("kindFor").textContent = who === "child" ? "Say this to your child" : "For you";
    show();
    SS.chatMode(who);
  };
  var on = pick.querySelector(":checked"); // the browser may bring back the last choice
  if (on && on.value === "child") pick.onchange({ target: on });
})();
