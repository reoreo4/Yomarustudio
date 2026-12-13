/* YomaruStudio · Seoul Survival Korean — audio player
   one <audio> element, delegated controls, play-all queue, 1.0x / 0.8x */

(function () {
  "use strict";

  var audio = new Audio();
  audio.preload = "metadata";

  var BASE = (document.body.getAttribute("data-audio-base") || "audio/").replace(/\/?$/, "/");
  var RATE_KEY = "ys-rate";
  var savedRate = 1;
  try { savedRate = parseFloat(localStorage.getItem(RATE_KEY) || "1"); } catch (err) {}
  var state = {
    rate: savedRate === 0.8 ? 0.8 : 1,
    row: null,
    queue: null,
    qi: 0,
    playAllBtn: null
  };

  function rowsPlaying() {
    return document.querySelectorAll(".playing");
  }

  function clearUI() {
    Array.prototype.forEach.call(rowsPlaying(), function (el) { el.classList.remove("playing"); });
    Array.prototype.forEach.call(document.querySelectorAll('.play[aria-pressed="true"]'), function (b) {
      b.setAttribute("aria-pressed", "false");
    });
  }

  function markRow(row) {
    clearUI();
    row.classList.add("playing");
    var btn = row.querySelector(".play");
    if (btn) btn.setAttribute("aria-pressed", "true");
  }

  function stop(silent) {
    state.row = null;
    state.queue = null;
    audio.pause();
    try { audio.currentTime = 0; } catch (e) {}
    if (!silent) clearUI();
    if (state.playAllBtn) {
      state.playAllBtn.setAttribute("aria-pressed", "false");
      var lbl = state.playAllBtn.querySelector("[data-label]");
      if (lbl) lbl.textContent = "Play All (Sequential)";
    }
  }

  function setRate(rate) {
    state.rate = rate;
    audio.playbackRate = rate;
    try { localStorage.setItem(RATE_KEY, String(rate)); } catch (e) {}
    Array.prototype.forEach.call(document.querySelectorAll("[data-rate]"), function (b) {
      b.setAttribute("aria-pressed", String(parseFloat(b.getAttribute("data-rate")) === rate));
    });
  }

  function playRow(row, queue) {
    var src = row.getAttribute("data-src");
    if (!src) return;
    if (state.row === row && !audio.paused) { stop(); return; }

    state.queue = queue || null;
    state.qi = queue ? queue.indexOf(row) : 0;
    state.row = row;
    markRow(row);
    audio.src = BASE + src;
    audio.playbackRate = state.rate;
    var p = audio.play();
    if (p && p.catch) {
      p.catch(function () {
        row.classList.remove("playing");
        row.classList.add("audio-error");
      });
    }
  }

  function next() {
    if (!state.queue) { stop(); return; }
    state.qi += 1;
    if (state.qi >= state.queue.length) { stop(); return; }
    var row = state.queue[state.qi];
    state.row = row;
    markRow(row);
    audio.src = BASE + row.getAttribute("data-src");
    audio.playbackRate = state.rate;
    audio.play();
  }

  audio.addEventListener("ended", function () { next(); });

  audio.addEventListener("error", function () {
    if (state.row) {
      state.row.classList.remove("playing");
      state.row.classList.add("audio-error");
    }
    if (!state.queue) stop(true);
  });

  document.addEventListener("click", function (e) {
    var allBtn = e.target.closest("[data-playall]");
    if (allBtn) {
      e.preventDefault();
      if (state.queue && !audio.paused) { stop(); return; }
      var scope = document.querySelector(allBtn.getAttribute("data-playall"));
      var queue = scope ? Array.prototype.slice.call(scope.querySelectorAll("[data-src]")) : [];
      if (!queue.length) return;
      state.playAllBtn = allBtn;
      allBtn.setAttribute("aria-pressed", "true");
      var lbl = allBtn.querySelector("[data-label]");
      if (lbl) lbl.textContent = "Stop";
      playRow(queue[0], queue);
      return;
    }

    var row = e.target.closest("[data-src]");
    if (!row) return;
    // ignore clicks on links, the dictation answer toggle, or a text selection
    if (e.target.closest("a, summary, details")) return;
    if (window.getSelection && String(window.getSelection()).length > 0) return;
    e.preventDefault();
    if (state.playAllBtn) {
      state.playAllBtn.setAttribute("aria-pressed", "false");
      var l = state.playAllBtn.querySelector("[data-label]");
      if (l) l.textContent = "Play All (Sequential)";
      state.playAllBtn = null;
    }
    playRow(row, null);
  });

  document.addEventListener("click", function (e) {
    var r = e.target.closest("[data-rate]");
    if (!r) return;
    e.preventDefault();
    setRate(parseFloat(r.getAttribute("data-rate")));
  });

  // set initial speed buttons
  setRate(state.rate);

  // keyboard: space toggles the highlighted track
  document.addEventListener("keydown", function (e) {
    if (e.code !== "Space" || e.target.matches("input, textarea, summary, button, a")) return;
    if (!state.row) return;
    e.preventDefault();
    if (audio.paused) { audio.play(); } else { stop(); }
  });
})();
