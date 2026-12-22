/* YomaruStudio · Seoul Survival Grammar — chapter audio hub player
   one <audio> element · play/pause per track · 0.75× / 1.0× / 1.15× ·
   Play part / Play all queue · deep links (#intro, #ch01 … #top50) focus the card */

(function () {
  "use strict";

  var audio = new Audio();
  audio.preload = "none";

  var cards = Array.prototype.slice.call(document.querySelectorAll(".track"));
  var RATES = [0.75, 1, 1.15];
  var RATE_KEY = "ssg-rate";
  var state = { card: null, queue: null, qi: 0, rate: 1 };

  try {
    var saved = parseFloat(localStorage.getItem(RATE_KEY));
    if (RATES.indexOf(saved) >= 0) state.rate = saved;
  } catch (e) {}

  var nowEl = document.getElementById("nowplaying");

  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function setRate(r) {
    state.rate = r;
    audio.playbackRate = r;
    try { localStorage.setItem(RATE_KEY, String(r)); } catch (e) {}
    Array.prototype.forEach.call(document.querySelectorAll("[data-rate]"), function (b) {
      b.setAttribute("aria-pressed", String(parseFloat(b.getAttribute("data-rate")) === r));
    });
  }

  function setNow(text) { if (nowEl) nowEl.innerHTML = text; }

  function clearPlaying() {
    cards.forEach(function (c) { c.classList.remove("playing", "is-playing"); });
    cards.forEach(function (c) {
      var b = c.querySelector(".tplay");
      if (b) b.setAttribute("aria-pressed", "false");
    });
  }

  function markPlaying(card) {
    clearPlaying();
    card.classList.add("playing");
    var b = card.querySelector(".tplay");
    if (b) b.setAttribute("aria-pressed", "true");
    if (card.dataset.title) {
      setNow("<b>Now playing</b> · Track " + (card.dataset.track || "") + " — " + card.dataset.title);
    }
  }

  function resetButtons() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-playall], [data-playpart]"), function (b) {
      b.setAttribute("aria-pressed", "false");
      var lbl = b.querySelector("[data-label]");
      if (lbl) lbl.textContent = b.hasAttribute("data-playall") ? "Play all 22" : "Play part";
    });
  }

  function playCard(card, queue) {
    if (!card) return;
    state.card = card;
    state.queue = queue || null;
    state.qi = queue ? queue.indexOf(card) : 0;
    card.classList.remove("audio-error");
    audio.src = card.getAttribute("data-src");
    audio.playbackRate = state.rate;
    var p = audio.play();
    if (p && p.catch) {
      p.catch(function () {
        // autoplay blocked (phone QR landing) — leave the card highlighted for a tap
        if (state.card === card) {
          card.classList.remove("playing");
          var hint = card.querySelector(".hint-tap");
          if (hint) hint.textContent = "Tap ▶ to play";
        }
      });
    }
  }

  function stop() {
    audio.pause();
    try { audio.currentTime = 0; } catch (e) {}
    clearPlaying();
    resetButtons();
    state.queue = null;
    state.qi = 0;
    setNow("Nothing playing — pick a track below.");
  }

  function next() {
    if (!state.queue) { stop(); return; }
    state.qi += 1;
    if (state.qi >= state.queue.length) { stop(); return; }
    playCard(state.queue[state.qi], state.queue);
  }

  function prev() {
    if (!state.queue) { return; }
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    if (state.qi > 0) { state.qi -= 1; playCard(state.queue[state.qi], state.queue); }
  }

  function toggleCard(card) {
    if (state.card === card && !audio.paused) { audio.pause(); return; }
    if (state.card === card && audio.src && audio.currentTime > 0 && !audio.ended) {
      state.queue = null;
      var p = audio.play();
      if (p && p.catch) p.catch(function () {});
      return;
    }
    playCard(card, null);
  }

  function updateProgress() {
    var card = state.card;
    if (!card) return;
    var bar = card.querySelector(".prog i");
    var el = card.querySelector(".elapsed");
    var prog = card.querySelector(".prog");
    var d = audio.duration;
    var pct = (isFinite(d) && d > 0) ? (audio.currentTime / d) * 100 : 0;
    if (bar) bar.style.width = pct.toFixed(1) + "%";
    if (el) el.textContent = fmt(audio.currentTime) + " / " + fmt(d);
    if (prog) prog.setAttribute("aria-valuenow", String(Math.round(pct)));
  }

  audio.addEventListener("play", function () {
    if (state.card) markPlaying(state.card);
    if (state.card) {
      var hp = state.card.querySelector(".hint-tap");
      if (hp) hp.textContent = "Playing — tap to pause";
    }
    mediaSessionUpdate();
  });
  audio.addEventListener("pause", function () {
    if (audio.ended) return;
    clearPlaying();
    if (state.card) {
      var hp = state.card.querySelector(".hint-tap");
      if (hp) hp.textContent = "Paused — tap ▶ to continue";
    }
  });
  audio.addEventListener("timeupdate", updateProgress);
  audio.addEventListener("ended", next);
  audio.addEventListener("error", function () {
    if (!state.card) return;
    state.card.classList.add("audio-error");
    var hint = state.card.querySelector(".hint-tap");
    if (hint) hint.textContent = "Audio failed to load — check your connection.";
    clearPlaying();
  });

  document.addEventListener("click", function (e) {
    var rate = e.target.closest("[data-rate]");
    if (rate) { e.preventDefault(); setRate(parseFloat(rate.getAttribute("data-rate"))); return; }

    var all = e.target.closest("[data-playall]");
    if (all) {
      e.preventDefault();
      if (state.queue && !audio.paused) { stop(); return; }
      resetButtons();
      all.setAttribute("aria-pressed", "true");
      var l1 = all.querySelector("[data-label]"); if (l1) l1.textContent = "Stop";
      playCard(cards[0], cards);
      return;
    }

    var part = e.target.closest("[data-playpart]");
    if (part) {
      e.preventDefault();
      if (part.getAttribute("aria-pressed") === "true" && !audio.paused) { stop(); return; }
      var scope = document.getElementById(part.getAttribute("data-playpart"));
      var q = scope ? Array.prototype.slice.call(scope.querySelectorAll(".track")) : [];
      if (!q.length) return;
      resetButtons();
      part.setAttribute("aria-pressed", "true");
      var l2 = part.querySelector("[data-label]"); if (l2) l2.textContent = "Stop";
      playCard(q[0], q);
      return;
    }

    var play = e.target.closest(".tplay");
    if (play) {
      e.preventDefault();
      var card = play.closest(".track");
      if (!card) return;
      var wasQueue = state.queue;
      if (wasQueue) { resetButtons(); state.queue = null; }
      toggleCard(card);
      return;
    }

    var prog = e.target.closest(".prog");
    if (prog) {
      var c = prog.closest(".track");
      if (c && state.card === c && isFinite(audio.duration)) {
        var rect = prog.getBoundingClientRect();
        var pct = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
        audio.currentTime = pct * audio.duration;
      }
      return;
    }

    // tap anywhere else on the card body (not links/summary) toggles playback
    var t = e.target.closest(".track .thead");
    if (t && !e.target.closest("a, summary, details")) {
      var cc = t.closest(".track");
      if (cc) toggleCard(cc);
    }
  });

  // keyboard seek on the progress slider
  document.addEventListener("keydown", function (e) {
    var prog = e.target.closest && e.target.closest(".prog");
    if (!prog) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      var c = prog.closest(".track");
      if (c && state.card === c && isFinite(audio.duration)) {
        audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + (e.key === "ArrowRight" ? 5 : -5)));
        e.preventDefault();
      }
    }
  });

  // ---- lock-screen controls (mobile) ----
  function mediaSessionUpdate() {
    if (!("mediaSession" in navigator) || !state.card) return;
    try {
      if (window.MediaMetadata) {
        navigator.mediaSession.metadata = new window.MediaMetadata({
          title: state.card.dataset.title || "Seoul Survival Grammar",
          artist: "Seoul Survival Grammar · Dr. Wiscon",
          album: "YomaruStudio"
        });
      }
      navigator.mediaSession.setActionHandler("play", function () { audio.play(); });
      navigator.mediaSession.setActionHandler("pause", function () { audio.pause(); });
      navigator.mediaSession.setActionHandler("nexttrack", next);
      navigator.mediaSession.setActionHandler("previoustrack", prev);
    } catch (e) {}
  }

  // ---- deep links: #intro #ch01 … #ch16 #dlg1 … #dlg4 #top50 ----
  function focusHash() {
    var id = "";
    try { id = decodeURIComponent((location.hash || "").slice(1)); } catch (e) { id = (location.hash || "").slice(1); }
    if (!id) return;
    var el = document.getElementById(id);
    if (!el || !el.classList.contains("track")) return;
    cards.forEach(function (c) { c.classList.toggle("target", c === el); });
    if (el.scrollIntoView) {
      try { el.scrollIntoView({ behavior: "smooth", block: "start" }); }
      catch (e) { el.scrollIntoView(); }
    }
    var hint = el.querySelector(".hint-tap");
    if (hint) hint.textContent = "Tap ▶ to play — each line: natural, pause, slow";
    playCard(el, null);   // autoplay if the browser allows it; otherwise the card stays highlighted
  }

  window.addEventListener("hashchange", focusHash);

  setRate(state.rate);
  focusHash();
  // expose a tiny hook for QA
  window.__ssg = { audio: audio, state: state, setRate: setRate, playCard: playCard };
})();
