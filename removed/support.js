// Drew the Everyday help page. To restore it, paste this into js/app.js above "// Care finder".
  // Everyday help page
  var sup = document.getElementById("supportList");
  if (sup) {
    var who = document.getElementById("who");
    var draw = function () {
      var open = location.hash.slice(1);
      sup.innerHTML = SUPPORT.filter(function (s) { return !who.value || s.who.indexOf(who.value) > -1; }).map(function (s) {
        return '<details id="' + s.id + '"' + (s.id === open ? " open" : "") + "><summary>" + esc(s.title) + '</summary><div class="inside"><p>' + esc(s.looks) + "</p><h3>Try this</h3>" + list(s.tips) +
          "<p><strong>Who can help:</strong> " + esc(s.pros) + '.</p><p class="note"><strong>Get help when:</strong> ' + esc(s.seek) + "</p></div></details>";
      }).join("");
    };
    who.onchange = draw;
    draw();
    if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
  }

