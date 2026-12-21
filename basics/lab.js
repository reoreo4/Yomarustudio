/* ══════════════════════════════════════════════════════════
   Seoul Survival Hangul — Sound & Reading Basics
   자모·받침·3중 대립·연음 연습실 (책 QR 동반 웹앱)

   · 소리: work/hangul-builder/audio 스프라이트를 묶음별 base64 js 로 옮겨
     Blob URL 로 재생합니다 (서버 byte-range 없이도 구간 이동이 정확).
   · 조음 단면: artic.js (정중 시상면) 그대로.
   · 조합기: 「요마루 한글 학습 웹앱」의 조합기 로직을 기초용으로 옮겼습니다.
   ══════════════════════════════════════════════════════════ */

(function () {
  "use strict";

  const B = window.HB_B;
  if (!B) { console.error("data.js missing"); return; }

  const SPRITE = (window.HB_SPRITE || { syl: {} }).syl;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.prototype.slice.call(r.querySelectorAll(s));
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const CHO = {}, JUNG = {}, JONG = {};
  B.cho.forEach((c) => { CHO[c.g] = c; });
  B.jung.forEach((v) => { JUNG[v.g] = v; });
  B.jong.forEach((j) => { JONG[j.g] = j; });

  const VERTICAL = new Set(["ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅣ"]);
  const ZONE_LABEL = { 1: "Lips", 2: "Ridge", 3: "Hard palate", 4: "Soft palate", 5: "Throat" };

  function hex(ch) { return ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

  /* ═══════════════ 1. 소리 ═══════════════ */

  const groupUrl = {};
  const groupLoading = {};
  const player = new Audio();
  player.preload = "auto";
  let clipTimer = null;
  let clipStopTimer = null;
  let seqToken = 0;
  let quizAutoTimer = null;
  let quizNextTimer = null;
  let slowOn = false;
  const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA=";

  function loadGroup(name) {
    if (groupUrl[name]) return Promise.resolve(groupUrl[name]);
    if (groupLoading[name]) return groupLoading[name];
    groupLoading[name] = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "audio/s-" + name + ".js";
      s.async = true;
      s.onload = () => {
        const b64 = (window.HB_SYL || {})[name];
        if (!b64) { reject(new Error("no audio " + name)); return; }
        try {
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          groupUrl[name] = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
          resolve(groupUrl[name]);
        } catch (e) { reject(e); }
      };
      s.onerror = () => reject(new Error("load failed " + name));
      document.head.appendChild(s);
    });
    return groupLoading[name];
  }

  function entryFor(ch) {
    const e = SPRITE[hex(ch)];
    return e ? { group: e[0], start: e[1], dur: e[2] } : null;
  }

  function speakTTS(text) {
    if (!("speechSynthesis" in window)) { toast("This device cannot play this sound."); return; }
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "ko-KR";
      u.rate = slowOn ? 0.8 : 0.95;
      const ko = (speechSynthesis.getVoices() || []).filter((v) => /ko[-_]KR/i.test(v.lang))[0];
      if (ko) u.voice = ko;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch (e) { toast("This device cannot play this sound."); }
  }

  function clearQuizTimers() {
    clearTimeout(quizAutoTimer);
    clearTimeout(quizNextTimer);
    quizAutoTimer = null; quizNextTimer = null;
  }

  function stopSound() {
    seqToken++;
    clearTimeout(clipTimer);
    clearTimeout(clipStopTimer);
    clipTimer = null; clipStopTimer = null;
    try { player.pause(); } catch (e) { }
    if (window.speechSynthesis) speechSynthesis.cancel();
  }

  /* 한 구간만 재생하고 그 구간이 끝나면 반드시 멈춥니다 — 다음 음절로 흘러가지 않습니다 */
  function playOne(ch, cb, my) {
    if (my !== seqToken) return;
    const e = entryFor(ch);
    if (!e) {
      speakTTS(ch);
      clipTimer = setTimeout(() => { if (my === seqToken) cb(); }, 620);
      return;
    }
    loadGroup(e.group).then((url) => {
      if (my !== seqToken) return;
      if (player.__url !== url) { player.__url = url; player.src = url; }
      const rate = slowOn ? 0.72 : 1;
      const go = () => {
        if (my !== seqToken) return;
        if (player.muted) player.muted = false;
        try { player.playbackRate = rate; } catch (err) { }
        if ("preservesPitch" in player) player.preservesPitch = true;
        try { player.currentTime = e.start; } catch (err) { }
        const p = player.play();
        if (p && p.catch) p.catch(() => { if (my === seqToken) speechSafe(ch); });
        clearTimeout(clipStopTimer);
        clipStopTimer = setTimeout(() => {
          if (my !== seqToken) return;
          try { player.pause(); } catch (err) { }
        }, Math.max(120, (e.dur * 1000) / rate + 60));
      };
      if (player.readyState >= 1) go();
      else player.addEventListener("loadedmetadata", go, { once: true });
      clearTimeout(clipTimer);
      clipTimer = setTimeout(() => { if (my === seqToken) cb(); }, Math.max(230, (e.dur * 1000) / rate + 20));
    }).catch(() => {
      if (my !== seqToken) return;
      speechSafe(ch);
      clipTimer = setTimeout(() => { if (my === seqToken) cb(); }, 620);
    });
  }

  function speechSafe(ch) {
    if (window.speechSynthesis) speakTTS(ch);
  }

  /* 글자(음절)를 이어서 재생 — 연음 단어는 실제로 나는 소리끼리 붙여 읽습니다 */
  function playText(text, opts) {
    opts = opts || {};
    /* 학습자가 직접 누른 소리는 대기 중인 퀴즈 자동 재생보다 우선합니다 */
    if (!opts.auto) { clearTimeout(quizAutoTimer); quizAutoTimer = null; }
    stopSound();
    const my = seqToken;
    const chars = Array.from(text || "");
    const groups = [];
    chars.forEach((ch) => {
      const e = entryFor(ch);
      if (e && !groupUrl[e.group] && groups.indexOf(e.group) < 0) groups.push(e.group);
    });
    const start = () => {
      if (my !== seqToken) return;
      let i = 0;
      const step = () => {
        if (my !== seqToken) return;
        if (i >= chars.length) { if (opts.onEnd) opts.onEnd(); return; }
        clearTimeout(clipStopTimer);
        playOne(chars[i++], step, my);
      };
      step();
    };
    if (!groups.length) { start(); return; }
    Promise.all(groups.map((g) => loadGroup(g).catch(() => null))).then(start);
  }

  /* 한 묶음씩 미리 받아 둡니다 — 첫 탭에서 바로 소리가 나도록 */
  const wanted = [];
  let loading = false;
  function prefetch(text, max) {
    let left = typeof max === "number" ? max : 3;
    Array.from(text || "").forEach((ch) => {
      if (left <= 0) return;
      const e = entryFor(ch);
      if (e && !groupUrl[e.group] && wanted.indexOf(e.group) < 0) { wanted.push(e.group); left--; }
    });
    if (wanted.length && !loading) pump();
  }
  function pump() {
    const g = wanted.shift();
    if (!g) { loading = false; return; }
    loading = true;
    loadGroup(g).then(() => { setTimeout(pump, 60); }, () => { setTimeout(pump, 60); });
  }

  /* 첫 손짓에서 재생기를 한 번 열어 둡니다 (iPhone) */
  let warmed = false;
  document.addEventListener("pointerdown", function () {
    if (warmed) return;
    warmed = true;
    try {
      player.muted = true;
      player.src = SILENT;
      const p = player.play();
      if (p && p.then) p.then(() => { player.pause(); player.muted = false; player.__url = null; }).catch(() => { player.muted = false; player.__url = null; });
    } catch (e) { player.muted = false; }
  }, { once: true, capture: true });

  /* ═══════════════ 2. 소리 카드 · 조음 ═══════════════ */

  const cardEls = {
    glyph: $("#cardGlyph"), rom: $("#cardRom"), ipa: $("#cardIpa"), play: $("#cardPlay"),
    cap: $("#cardCap"), zrow: $("#zrow"), meta: $("#cardMeta"),
    test: $("#test"), testName: $("#testName"), testText: $("#testText"), tip: $("#cardTip"),
    mouth: $("#mouth")
  };

  let cardType = "none";
  let cardGlyphNow = null;
  let cardKind = "cho";
  let cardSound = null;

  function zonesHTML(active) {
    const list = (window.HBArtic && HBArtic.zones) || [];
    return list.map((z) =>
      '<span class="zchip' + (z.z === active ? " is-on" : "") + '"><b>' + z.n + "</b>" + esc(ZONE_LABEL[z.z] || z.label) + "</span>"
    ).join("");
  }

  function metaHTML(rows) {
    return rows.map((r) => "<div><dt>" + esc(r[0]) + "</dt><dd>" + r[1] + "</dd></div>").join("");
  }

  function setCard(cfg) {
    cardGlyphNow = cfg.glyph || null;
    cardKind = cfg.kind || "cho";
    cardSound = cfg.sound || null;
    cardType = cfg.glyph ? (cfg.type || "jamo") : "none";
    cardEls.glyph.textContent = cfg.glyph || "·";
    cardEls.glyph.classList.toggle("is-empty", !cfg.glyph);
    cardEls.rom.textContent = cfg.rom || "Tap a letter";
    cardEls.ipa.textContent = cfg.ipa || "";
    cardEls.play.hidden = !cfg.glyph;
    cardEls.cap.textContent = cfg.caption || "";
    cardEls.zrow.innerHTML = zonesHTML(cfg.zone || 0);
    cardEls.meta.innerHTML = metaHTML(cfg.rows || []);
    if (cfg.test) {
      cardEls.test.hidden = false;
      cardEls.testName.textContent = cfg.test.name;
      cardEls.testText.textContent = cfg.test.text;
    } else cardEls.test.hidden = true;
    if (cfg.tip) { cardEls.tip.hidden = false; cardEls.tip.textContent = cfg.tip; } else cardEls.tip.hidden = true;
    document.getElementById("card").classList.toggle("is-idle", !cfg.glyph);
    if (cfg.noArtic) return;                 /* 부르는 쪽이 조음 움직임을 따로 시작합니다 */
    if (cfg.glyph) startArtic(cfg);
    else if (window.HBArtic) HBArtic.show(null);
  }

  function startArtic(cfg) {
    if (!window.HBArtic) return;
    const glyph = cfg.articGlyph || cfg.glyph;
    const kind = cfg.articKind || cfg.kind || "cho";
    HBArtic.start(glyph, {
      kind: kind,
      slow: slowOn,
      onCaption: (t) => { if (t) cardEls.cap.textContent = t; },
      onSound: cfg.sound || null,
      onEnd: () => {
        HBArtic.settleTo(glyph, { kind: kind });
        cardEls.cap.textContent = cfg.endCaption || "This is the position the sound is made in · press Replay motion";
      }
    });
  }

  function showJamo(kind, item, opts) {
    if (!item) return;
    opts = opts || {};
    clearTimeout(quizAutoTimer); quizAutoTimer = null;   /* 직접 고른 소리가 퀴즈 자동 재생보다 먼저입니다 */
    const baseSound = kind === "jung" ? B.vowelSound[item.g] : kind === "jong" ? B.jongSound[item.rep || item.g] : B.choSound[item.g];
    /* opts.say 가 있으면 그 글자(예: 국)를 들려주고, 카드의 설명은 그 자모 것을 그대로 씁니다 */
    const sound = opts.say || baseSound;
    const artGlyph = kind === "jong" ? (item.rep || item.g) : item.g;
    const zone = HBArtic.zoneOf(artGlyph, kind);
    let rows, rom, ipa, tip, test, caption;

    if (kind === "jung") {
      rom = item.rom;
      ipa = item.ipa;
      rows = [
        ["Tongue", item.height + " · " + item.back.toLowerCase()],
        ["Lips", item.round],
        ["Sound", opts.say ? opts.say : (sound || "") + " (like " + item.like + ")"]
      ];
      tip = item.tip;
      test = { name: item.test, text: item.tactile };
      caption = "Tongue and lip shape for this vowel";
    } else if (kind === "jong") {
      rom = item.rep === item.g ? "final " + item.rep : "final " + item.g + " → " + item.rep;
      ipa = item.ipa;
      rows = [
        ["Final sound", '<span class="ipa">' + item.ipa + "</span> · representative " + item.rep],
        ["Example", item.word + (item.said !== item.word ? " → [" + item.said + "]" : "") + (item.en ? " · " + item.en : "")],
        ["Hear", opts.say || sound || ""]
      ];
      tip = item.tip;
      test = { name: "STOP TEST", text: "Say it and then hold — the air must stop without a puff. If a puff comes out, you released it." };
      caption = "Where the air stops for this final sound";
    } else {
      rom = item.rom === "—" ? "silent start" : item.rom;
      ipa = item.ipa;
      rows = [
        ["Place", item.place + " <span style='color:var(--muted-2)'>" + item.placeKo + "</span>"],
        ["Manner", item.manner],
        ["Air", item.air],
        ["Sound", opts.say ? opts.say : (sound || "") + " (like " + item.like + ")"]
      ];
      tip = item.tip;
      test = { name: item.test, text: item.tactile };
      caption = "Tongue and lips during this consonant";
    }

    setCard({
      type: "jamo", kind: kind, glyph: item.g, articGlyph: artGlyph, articKind: kind,
      rom: rom, ipa: ipa, rows: rows, zone: zone, tip: tip, test: test, caption: caption,
      noArtic: true,
      sound: () => playText(sound || item.g),
      endCaption: opts.endCaption || "This is the position the sound is made in · press Replay motion"
    });

    /* 소리는 조음 움직임이 조음점에 닿는 순간에 함께 납니다 */
    startArtic({
      glyph: item.g, articGlyph: artGlyph, articKind: kind,
      sound: () => playText(sound || item.g),
      endCaption: opts.endCaption || "This is the position the sound is made in · press Replay motion"
    });
    prefetch(sound);
  }

  function showSyllable(chr) {
    if (!st.cho || !st.jung) return;
    clearTimeout(quizAutoTimer); quizAutoTimer = null;
    const cho = st.cho, jung = st.jung, jong = st.jong;
    const rom = cho.rom + jung.rom + (jong ? jong.rom : "");
    const rows = [
      ["First sound", cho.g + " · " + cho.place],
      ["Vowel", jung.g + " · " + jung.height + " " + jung.back.toLowerCase()],
      ["Hear", chr]
    ];
    if (jong) {
      rows.splice(2, 0, ["Final sound", jong.g + (jong.rep && jong.rep !== jong.g
        ? " · " + jong.rep + " → [" + spokenForm(chr) + "]"
        : " · " + jong.ipa)]);
    }
    setCard({
      type: "syll", kind: "cho", glyph: chr, articGlyph: cho.g, articKind: "cho",
      rom: rom, ipa: ipaOf(),
      rows: rows,
      zone: HBArtic.zoneOf(cho.g, "cho"),
      tip: jong && jong.tier === "double" ? jong.tip : cho.tip,
      test: { name: cho.test, text: cho.tactile },
      caption: cho.g + " → " + jung.g + " : the first sound opens into the vowel",
      noArtic: true,
      sound: () => playText(chr),
      endCaption: "First sound, then the vowel — press Replay motion"
    });
    if (window.HBArtic) {
      HBArtic.sequence([cho.g, jung.g], {
        kinds: ["cho", "jung"], slow: slowOn,
        onCaption: (t) => { if (t) cardEls.cap.textContent = t; },
        onSound: () => playText(chr),
        onEnd: () => {
          HBArtic.settleTo(cho.g, { kind: "cho" });
          cardEls.cap.textContent = "First sound, then the vowel — press Replay motion";
        }
      });
    }
    prefetch(chr);
  }

  function showIdle() {
    cardType = "none"; cardGlyphNow = null; cardSound = null;
    setCard({ glyph: null, rows: [], caption: "Tap a letter to see how the mouth makes it." });
  }

  $("#cardPlay").addEventListener("click", () => {
    if (cardSound) cardSound();
  });
  $("#replay").addEventListener("click", () => {
    if (cardType === "syll" && st.cho && st.jung) { showSyllable(composeChar()); return; }
    if (cardType === "jamo" && cardGlyphNow) {
      const kind = cardKind;
      const item = kind === "jung" ? JUNG[cardGlyphNow] : kind === "jong" ? JONG[cardGlyphNow] : CHO[cardGlyphNow];
      if (item) showJamo(kind, item);
    }
  });
  $("#slow").addEventListener("click", () => {
    slowOn = !slowOn;
    $("#slow").setAttribute("aria-pressed", slowOn ? "true" : "false");
    if (cardType === "syll" && st.cho && st.jung) showSyllable(composeChar());
    else if (cardType === "jamo" && cardGlyphNow) {
      const kind = cardKind;
      const item = kind === "jung" ? JUNG[cardGlyphNow] : kind === "jong" ? JONG[cardGlyphNow] : CHO[cardGlyphNow];
      if (item) showJamo(kind, item);
    }
  });

  /* ═══════════════ 3. 알림 ═══════════════ */

  let toastTimer = null;
  function toast(msg) {
    let el = document.getElementById("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast"; el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-on"), 2400);
  }

  /* ═══════════════ 4. 화면 갈래 ═══════════════ */

  const sheet = $("#sheet");
  const practice = $("#practice");
  const railScroll = $("#railScroll");
  let view = "lessons";
  let cur = 1;
  let fromChapter = false;

  function syncSeg() {
    $$(".seg__b").forEach((b) => {
      const on = b.dataset.view === view;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
  }

  function buildRail() {
    const items = ['<button class="chip chip--all" type="button" data-ch="0"><b>ALL</b></button>'];
    B.chapters.forEach((c) => {
      items.push('<button class="chip" type="button" data-ch="' + c.n + '"><b>' + (c.n < 10 ? "0" : "") + c.n + "</b>" + esc(c.short) + "</button>");
    });
    railScroll.innerHTML = items.join("");
    $$(".chip", railScroll).forEach((b) => {
      b.addEventListener("click", () => {
        const n = Number(b.dataset.ch);
        if (view !== "lessons") { view = "lessons"; syncSeg(); }
        renderChapter(n);
        try { localStorage.setItem("hb.basics.ch", String(n)); } catch (e) { }
      });
    });
  }

  function markRail(n) {
    $$(".chip", railScroll).forEach((b) => {
      const on = Number(b.dataset.ch) === n;
      b.classList.toggle("is-on", on);
      if (on && b.scrollIntoView) {
        try { b.scrollIntoView({ block: "nearest", inline: "center", behavior: REDUCED ? "auto" : "smooth" }); } catch (e) { }
      }
    });
  }

  $$(".seg__b").forEach((b) => {
    b.addEventListener("click", () => setView(b.dataset.view));
  });

  function setView(v) {
    view = v === "builder" ? "builder" : "lessons";
    stopSound();
    clearQuizTimers();
    if (window.HBArtic) HBArtic.stop();
    syncSeg();
    if (view === "builder") { renderBuilder(); markRail(-1); }
    else renderChapter(cur);
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  /* ═══════════════ 5. 챕터 그리기 ═══════════════ */

  function tileHTML(t) {
    const rare = (t.item && t.item.rare) ? ' tile--rare' : "";
    const label = t.kind === "jong" ? (t.item.tier === "double" ? "→" + t.item.rep : t.item.ipa) : (t.item.rom || "—");
    return '<button class="tile' + rare + '" type="button" data-kind="' + t.kind + '" data-g="' + t.g + '">' +
      (t.item && t.item.rare ? '<span class="tile__rare">rare</span>' : "") +
      '<span class="tile__g">' + t.g + "</span><span class=\"tile__r\">" + esc(label) + "</span></button>";
  }

  function bindTiles(root) {
    $$(".tile", root).forEach((b) => {
      b.addEventListener("click", () => {
        const kind = b.dataset.kind, g = b.dataset.g;
        const item = kind === "jung" ? JUNG[g] : kind === "jong" ? JONG[g] : CHO[g];
        if (!item) return;
        $$(".tile", root).forEach((x) => x.classList.remove("is-on"));
        b.classList.add("is-on");
        showJamo(kind, item);
        if (window.innerWidth < 900) scrollCardIntoView();
      });
    });
  }

  function scrollCardIntoView() {
    const card = $("#card");
    const r = card.getBoundingClientRect();
    if (r.top >= 0 && r.top < window.innerHeight - 200) return;
    const top = window.scrollY + r.top - 108;
    window.scrollTo({ top: Math.max(0, top), behavior: REDUCED ? "auto" : "smooth" });
  }

  function chapterByNo(n) {
    return (B.chapters.filter((c) => c.n === n)[0]) || B.chapters[0];
  }

  function chapterGlyphs(ch) {
    let s = "";
    (ch.tiles || []).forEach((t) => {
      const item = t.t === "jung" ? JUNG[t.g] : t.t === "jong" ? JONG[t.g] : CHO[t.g];
      if (!item) return;
      s += t.t === "jung" ? (B.vowelSound[t.g] || "") : t.t === "jong" ? (B.jongSound[item.rep] || "") : (B.choSound[t.g] || "");
    });
    const pr = ch.practice || {};
    (pr.items || []).forEach((it) => { s += it.ko || ""; });
    if (pr.type === "pairs") B.pairs.forEach((p) => p.items.forEach((i) => { s += i.ko; }));
    if (pr.type === "words") B.words.forEach((w) => { s += w.said; });
    if (pr.type === "doubles") B.jong.filter((j) => j.tier === "double").forEach((j) => { s += j.said + j.word; });
    if (pr.type === "codas") B.jong.filter((j) => j.tier === "single").forEach((j) => { s += j.said + j.word + (j.more || []).map((m) => m[0]).join(""); });
    return s;
  }

  function renderChapter(n) {
    cur = n;
    if (view !== "lessons") { view = "lessons"; syncSeg(); }
    stopSound();
    clearQuizTimers();
    if (window.HBArtic) HBArtic.stop();
    markRail(n);

    if (n === 0) { renderAll(); return; }

    const ch = chapterByNo(n);
    const tiles = (ch.tiles || []).map((t) => ({
      kind: t.t, g: t.g,
      item: t.t === "jung" ? JUNG[t.g] : t.t === "jong" ? JONG[t.g] : CHO[t.g]
    })).filter((t) => t.item);

    sheet.innerHTML =
      '<header class="ch">' +
      '<div class="ch__row"><span class="ch__num mono">Chapter ' + (ch.n < 10 ? "0" + ch.n : ch.n) + "</span>" +
      '<span class="ch__tag">' + esc(ch.tag) + "</span></div>" +
      '<h2 class="ch__en">' + esc(ch.en) + "</h2>" +
      '<p class="ch__ko">' + esc(ch.ko) + "</p>" +
      '<p class="ch__goal">' + esc(ch.goal) + "</p>" +
      "</header>" +
      (tiles.length ? '<div class="tiles tiles--wide" id="tiles">' + tiles.map(tileHTML).join("") + "</div>" : "") +
      (ch.note ? '<p class="note">' + esc(ch.note) + "</p>" : "");

    bindTiles(sheet);

    renderPractice(ch);
    prefetch(chapterGlyphs(ch), 3);
    if (cardType === "none") showIdle();
  }

  /* ── 전체 보기 ── */

  function renderAll() {
    const sec = (label, kind, list, sub) =>
      '<div class="sect"><div class="sect__head"><span class="sect__label">' + label + "</span><span class=\"sect__rule\"></span>" +
      (sub ? '<span class="sect__label" style="color:var(--muted-2)">' + sub + "</span>" : "") + "</div>" +
      '<div class="tiles" id="t-' + kind + '">' + list.map((item) =>
        '<button class="tile' + (item.rare ? " tile--rare" : "") + '" type="button" data-kind="' + kind + '" data-g="' + item.g + '">' +
        '<span class="tile__g">' + item.g + '</span><span class="tile__r">' +
        esc(kind === "jong" ? (item.tier === "double" ? "→" + item.rep : item.ipa) : item.rom) + "</span></button>").join("") + "</div></div>";

    sheet.innerHTML =
      '<header class="ch">' +
      '<div class="ch__row"><span class="ch__num mono">All letters</span><span class="ch__tag">19 · 21 · 18</span></div>' +
      '<h2 class="ch__en">Every letter in the book</h2>' +
      '<p class="ch__ko">자음 19 · 모음 21 · 받침 18</p>' +
      '<p class="ch__goal">Tap any letter to hear it and watch the mouth. Use this page as the wall chart of the book — ' +
      "the chapters on the bar above are the order the book teaches them.</p>" +
      '<div class="ch__tools"><button class="btn btn--line btn--sm" type="button" data-go="builder">Open the builder</button></div>' +
      "</header>" +
      sec("Consonants", "cho", B.cho, "19") +
      sec("Vowels", "jung", B.jung, "21") +
      sec("Final sounds", "jong", B.jong, "7 + 11") +
      '<p class="note">White tiles are the seven final sounds the book teaches first. The dashed ones are the eleven double finals — ' +
      "only one of the two letters is ever said.</p>";

    bindTiles(sheet);
    $$('[data-go="builder"]', sheet).forEach((b) => b.addEventListener("click", () => setView("builder")));
    prefetch("악안알암압앙앋", 1);
    practice.innerHTML = "";
    if (cardType === "none") showIdle();
  }

  /* ── 모음 사각도 ── */

  function vowelMapHTML(ch) {
    const on = {};
    (ch.tiles || []).forEach((t) => { if (t.t === "jung") on[t.g] = true; });
    const dots = B.jung.map((v) => {
      const active = on[v.g];
      if (!active) return '<circle class="vmap__d" cx="' + v.vx + '" cy="' + v.vy + '" r="2"/>';
      const right = v.vx < 150;
      const lx = right ? v.vx + 6 : v.vx - 6;
      return '<circle class="vmap__d is-on" cx="' + v.vx + '" cy="' + v.vy + '" r="3.4"/>' +
        '<text class="vmap__t is-on" x="' + lx + '" y="' + (v.vy + 3.4) + '" text-anchor="' + (right ? "start" : "end") + '">' + v.g + "</text>";
    }).join("");
    return '<div class="vmap"><svg viewBox="0 0 210 146" role="img" aria-label="Vowel map — where the tongue sits">' +
      '<path class="vmap__q" d="M30 22 L186 22 L186 86 L100 132 Z"/>' +
      '<text class="vmap__ax" x="30" y="14">Front</text>' +
      '<text class="vmap__ax" x="186" y="14" text-anchor="end">Back</text>' +
      dots + "</svg>" +
      '<p class="vmap__note">Tongue high at the top · low at the bottom · front at the left</p></div>';
  }

  /* ═══════════════ 6. 연습 ═══════════════ */

  function renderPractice(ch) {
    const pr = ch.practice || {};
    const label = pr.label || "";
    let html = "";

    if (pr.type === "row") {
      html = '<div class="sect"><div class="sect__head"><span class="sect__label">' + esc(label) + '</span><span class="sect__rule"></span></div>' +
        '<div class="row" id="row">' + pr.items.map((it) =>
          '<button class="syl" type="button" data-say="' + esc(it.ko) + '" data-show="' + esc(it.ko) + '">' +
          '<span class="syl__k">' + it.ko + "</span>" +
          '<span class="syl__r">' + esc(it.rom) + "</span>" +
          (it.en ? '<span class="syl__e">' + esc(it.en) + "</span>" : "") + "</button>").join("") + "</div></div>";
    } else if (pr.type === "pairs") {
      html = pairsHTML(label);
    } else if (pr.type === "layout") {
      html = '<div class="sect"><div class="sect__head"><span class="sect__label">' + esc(label) + '</span><span class="sect__rule"></span></div>' +
        '<div class="layouts">' + pr.items.map((it) =>
          '<button class="lay" type="button" data-say="' + esc(it.ko) + '" data-show="' + esc(it.ko) + '">' +
          '<span class="lay__k">' + it.ko + "</span>" +
          '<span class="lay__r">' + esc(it.rom) + (it.en ? " · " + esc(it.en) : "") + "</span>" +
          '<span class="lay__part">' + esc(it.part) + "</span></button>").join("") + "</div>" +
        '<div class="ch__tools"><button class="btn btn--accent btn--sm" type="button" data-go="builder">Build your own block</button></div></div>';
    } else if (pr.type === "codas") {
      html = '<div class="sect"><div class="sect__head"><span class="sect__label">' + esc(label) + '</span><span class="sect__rule"></span></div>' +
        B.jong.filter((j) => j.tier === "single").map((j) =>
          '<div class="coda">' +
          '<div class="coda__g">' + j.g + "</div>" +
          '<div class="coda__body"><p class="coda__t">' + j.word + " <span>[" + j.said + "] · " + esc(j.en) + " · " + esc(j.ipa) + "</span></p>" +
          '<p class="coda__tip">' + esc(j.tip) + "</p>" +
          ((j.more || []).length ? '<div class="coda__ex">' +
            (j.more || []).map((m) => '<button class="chipw" type="button" data-say="' + esc(m[0]) + '" data-letter="jong:' + esc(j.g) + '">' + m[0] + "<small>" + esc(m[1]) + "</small></button>").join("") +
            "</div>" : "") +
          "</div>" +
          '<button class="coda__play" type="button" aria-label="play" data-say="' + esc(j.said) + '" data-letter="jong:' + esc(j.g) + '"><svg viewBox="0 0 24 24"><path d="M7 4.5 19.5 12 7 19.5z"/></svg></button>' +
          "</div>").join("") + "</div>";
    } else if (pr.type === "doubles") {
      html = '<div class="sect"><div class="sect__head"><span class="sect__label">' + esc(label) + '</span><span class="sect__rule"></span></div>' +
        '<div class="dbl">' + B.jong.filter((j) => j.tier === "double").map((j) =>
          '<button class="dblc" type="button" data-say="' + esc(j.said) + '" data-letter="jong:' + esc(j.g) + '">' +
          '<span class="dblc__top"><span class="dblc__g">' + j.g + '</span><span class="dblc__arrow">→</span>' +
          '<span class="dblc__rep">' + j.rep + '</span><span class="dblc__ipa">' + esc(j.ipa) + "</span></span>" +
          '<span class="dblc__w">' + j.word + " <em>" + esc(j.en) + "</em></span>" +
          '<span class="dblc__said">[' + j.said + "]</span>" +
          '<span class="dblc__tip">' + esc(j.tip) + "</span></button>").join("") + "</div></div>";
    } else if (pr.type === "words") {
      html = '<div class="sect"><div class="sect__head"><span class="sect__label">' + esc(label) + '</span><span class="sect__rule"></span>' +
        '<span class="sect__label" style="color:var(--muted-2)">30 words</span></div>' +
        '<div class="wlist">' + B.words.map((w, i) =>
          '<button class="word" type="button" data-say="' + esc(w.said) + '" data-word="' + esc(w.ko) + '">' +
          '<span class="word__n mono">' + String(i + 1).padStart(2, "0") + "</span>" +
          '<span class="word__ko">' + w.ko + "</span>" +
          '<span class="word__arrow">→</span>' +
          '<span class="word__said">' + w.said + "</span>" +
          '<span class="word__en">' + esc(w.en) + "<em>" + esc(w.rule) + "</em></span>" +
          '<span class="word__play"><svg viewBox="0 0 24 24"><path d="M7 4.5 19.5 12 7 19.5z"/></svg></span>' +
          "</button>").join("") + "</div></div>";
    }

    practice.innerHTML = (ch.map ? vowelMapHTML(ch) : "") + html;

    /* 재생 단추들 — 소리와 함께 소리 카드가 그 자모로 바뀝니다 */
    $$("[data-say]", practice).forEach((b) => {
      b.addEventListener("click", () => {
        const say = b.dataset.say;
        const spec = b.dataset.letter;
        if (spec) {
          const parts = spec.split(":");
          const g = parts[1], kind = parts[0];
          const item = kind === "jung" ? JUNG[g] : kind === "jong" ? JONG[g] : CHO[g];
          if (item) showJamo(kind, item, { say: say });
          else playText(say);
        } else if (b.dataset.word) {
          showWord(b.dataset.word);
        } else {
          playText(say);
        }
        prefetch(say);
        $$("[data-say]", practice).forEach((x) => x.classList.remove("is-on"));
        if (b.classList.contains("syl")) b.classList.add("is-on");
        if (window.innerWidth < 900 && !b.dataset.word) scrollCardIntoView();
      });
    });
    $$('[data-go="builder"]', practice).forEach((b) => b.addEventListener("click", () => setView("builder")));

    if (pr.type === "pairs") bindPairs();
  }

  /* 연음 단어: 받침이 다음 음절 첫소리로 넘어간 그 자음을 단면에 보여 줍니다 */
  function splitSyl(ch) {
    const c = ch.charCodeAt(0) - 0xAC00;
    if (c < 0 || c > 11171) return null;
    return { cho: Math.floor(c / 588), jung: Math.floor((c % 588) / 28), jong: c % 28 };
  }

  function showWord(ko) {
    const w = B.words.filter((x) => x.ko === ko)[0];
    if (!w) return;
    clearTimeout(quizAutoTimer); quizAutoTimer = null;
    const said = Array.from(w.said);
    const src = Array.from(w.ko);

    /* 받침이 있는 마지막 글자와, 그 소리를 받는 다음 글자를 찾습니다 */
    let idx = -1;
    for (let i = src.length - 1; i >= 0; i--) {
      const sp = splitSyl(src[i]);
      if (sp && sp.jong) { idx = i; break; }
    }
    const sp = idx >= 0 ? splitSyl(src[idx]) : null;
    const coda = sp ? B.jongList[sp.jong] : null;
    const target = idx >= 0 ? src[idx + 1] : null;
    const targetSaid = idx >= 0 ? said[idx + 1] : null;
    const tSyl = targetSaid ? splitSyl(targetSaid) : null;
    const movedCho = tSyl ? B.choList[tSyl.cho] : null;

    let glyph, kind;
    if (movedCho && movedCho !== "ㅇ") { glyph = movedCho; kind = "cho"; }
    else if (coda) { glyph = coda; kind = "jong"; }
    else { playText(w.said); return; }

    const item = kind === "cho" ? CHO[glyph] : JONG[glyph];
    if (!item) { playText(w.said); return; }
    const baseSound = kind === "cho" ? B.choSound[glyph] : B.jongSound[item.rep || glyph];

    setCard({
      type: "jamo", kind: kind, glyph: glyph,
      articGlyph: kind === "jong" ? (item.rep || glyph) : glyph, articKind: kind,
      rom: w.rom, ipa: w.said,
      rows: [
        ["Written", w.ko],
        ["Said", w.said + " · " + w.en],
        ["Rule", w.rule],
        ["Hear", w.said]
      ],
      zone: HBArtic.zoneOf(kind === "jong" ? (item.rep || glyph) : glyph, kind),
      tip: item.tip,
      test: { name: item.test, text: item.tactile },
      caption: w.ko + " → " + w.said + " · " + w.rule,
      noArtic: true,
      sound: () => playText(w.said)
    });
    startArtic({
      glyph: glyph, articGlyph: kind === "jong" ? (item.rep || glyph) : glyph, articKind: kind,
      sound: () => playText(w.said),
      endCaption: w.ko + " → " + w.said + " · press Replay motion"
    });
    prefetch(w.said);
  }

  /* ── 3중 대립 ── */

  const AIR_LEVEL = { Plain: 1, Aspirated: 3, Tense: 0 };

  function airMeter(air) {
    const n = AIR_LEVEL[air];
    let s = '<span class="air">';
    for (let i = 0; i < 3; i++) s += "<i" + (i < n ? ' class="on"' : "") + "></i>";
    return s + "</span>";
  }

  function pairsHTML(label) {
    let html = '<div class="sect"><div class="sect__head"><span class="sect__label">' + esc(label || "Compare side by side") + '</span><span class="sect__rule"></span></div>';
    B.pairs.forEach((p) => {
      html += '<div class="set" data-set="' + p.id + '">' +
        '<div class="set__head"><span class="set__place">' + esc(p.place) + '</span><span class="set__tie">' + esc(p.tie) + "</span></div>" +
        '<div class="pairrow' + (p.items.length === 2 ? " pairrow--2" : "") + '">' +
        p.items.map((it) =>
          '<button class="pair" type="button" data-say="' + esc(it.ko) + '" data-letter="cho:' + esc(it.cons) + '">' +
          '<span class="pair__k">' + it.ko + "</span>" +
          '<span class="pair__air">' + esc(it.air) + "</span>" +
          airMeter(it.air) + "</button>").join("") +
        "</div>" +
        '<div class="set__foot"><button class="btn btn--line btn--sm" type="button" data-compare="' + p.id + '">▶▶ Compare</button>' +
        '<span class="set__test">' + esc(p.test) + "</span></div></div>";
    });
    html += "</div>";
    html += '<div class="quiz" id="quiz">' +
      '<div class="quiz__head"><span class="quiz__label">Blind listening</span><span class="quiz__score" id="quizScore">—</span></div>' +
      '<p class="quiz__q">Which one did you hear?</p>' +
      '<div class="quiz__stage"><button class="quiz__play" type="button" id="quizPlay" aria-label="Play again">' +
      '<svg viewBox="0 0 24 24"><path d="M7 4.5 19.5 12 7 19.5z"/></svg></button>' +
      '<p class="quiz__hint" id="quizHint">Listen first, then choose. The three letters look different but only the air is.</p></div>' +
      '<div class="quiz__opts" id="quizOpts"></div>' +
      '<p class="quiz__msg" id="quizMsg"></p>' +
      "</div>";
    return html;
  }

  const quiz = { set: null, item: null, streak: 0, best: 0, locked: false };

  try { quiz.best = Number(localStorage.getItem("hb.basics.best") || 0) || 0; } catch (e) { }

  function bindPairs() {
    $$("[data-compare]", practice).forEach((b) => {
      b.addEventListener("click", () => {
        const p = B.pairs.filter((x) => x.id === b.dataset.compare)[0];
        if (!p) return;
        playText(p.items.map((i) => i.ko).join(""));
        prefetch(p.items.map((i) => i.ko).join(""));
      });
    });
    $("#quizPlay").addEventListener("click", () => playQuizItem());
    quizNew();
  }

  function quizNew() {
    quiz.locked = false;
    const p = B.pairs[Math.floor(Math.random() * B.pairs.length)];
    const it = p.items[Math.floor(Math.random() * p.items.length)];
    quiz.set = p; quiz.item = it;
    const opts = $("#quizOpts");
    opts.className = "quiz__opts" + (p.items.length === 2 ? " quiz__opts--2" : "");
    opts.innerHTML = p.items.map((o) =>
      '<button class="opt" type="button" data-ko="' + esc(o.ko) + '">' + o.ko + "</button>").join("");
    $$(".opt", opts).forEach((b) => b.addEventListener("click", () => answerQuiz(b)));
    $("#quizMsg").innerHTML = "";
    $("#quizScore").textContent = "streak " + quiz.streak + (quiz.best ? " · best " + quiz.best : "");
    $("#quizHint").textContent = p.items.length === 2
      ? "Only two letters here — listen for how long the hiss lasts."
      : "Three letters from one place in the mouth. Listen to the air.";
    clearTimeout(quizAutoTimer);
    quizAutoTimer = setTimeout(() => {
      quizAutoTimer = null;
      if (view !== "lessons" || !document.getElementById("quizPlay")) return;
      playQuizItem();
    }, 320);
  }

  function playQuizItem() {
    if (!quiz.item) return;
    playText(quiz.item.ko, { auto: true });
    prefetch(quiz.item.ko);
  }

  function answerQuiz(btn) {
    if (quiz.locked) return;
    quiz.locked = true;
    const picked = btn.dataset.ko;
    const right = quiz.item.ko;
    $$(".opt", $("#quizOpts")).forEach((b) => {
      b.disabled = true;
      if (b.dataset.ko === right) b.classList.add("is-right");
      else if (b === btn) b.classList.add("is-wrong");
      else b.classList.add("is-faded");
    });
    /* 정답을 확인한 뒤 그 글자의 조음 자세를 보여 줍니다 */
    const cItem = CHO[quiz.item.cons];
    if (cItem) showJamo("cho", cItem, { say: quiz.item.ko });

    if (picked === right) {
      quiz.streak++;
      if (quiz.streak > quiz.best) {
        quiz.best = quiz.streak;
        try { localStorage.setItem("hb.basics.best", String(quiz.best)); } catch (e) { }
      }
      $("#quizMsg").innerHTML = "<b>" + right + "</b> — correct. " + esc(quiz.item.air) + " · " + esc(quiz.set.place.toLowerCase()) + ".";
    } else {
      quiz.streak = 0;
      $("#quizMsg").innerHTML = "It was <b>" + right + "</b> (" + esc(quiz.item.air) + "), not " + picked + ". Listen once more.";
    }
    $("#quizScore").textContent = "streak " + quiz.streak + " · best " + quiz.best;
    clearTimeout(quizNextTimer);
    quizNextTimer = setTimeout(() => {
      quizNextTimer = null;
      if (view === "lessons" && document.getElementById("quizOpts")) quizNew();
    }, 1900);
  }

  /* ═══════════════ 7. 조합기 ═══════════════ */

  const st = { cho: null, jung: null, jong: null, tab: "cho" };
  let seq = 0;
  let board = null, glyphEl = null, flashEl = null, ghostEl = null, speakBtn = null,
    formulaMath = null, formulaIpa = null, formulaRom = null, formulaNote = null,
    stageHint = null, trayEl = null, trayNote = null, clearBtn = null;
  const blockEls = {};
  let filterCh = null;   /* 조합기에서 강조할 과 (null = 전체) */

  function renderBuilder() {
    filterCh = (cur > 0 && fromChapter) ? cur : null;
    fromChapter = false;

    sheet.innerHTML =
      '<section class="stage">' +
      '<div class="sect__head"><span class="sect__label">Syllable builder</span><span class="sect__rule"></span>' +
      '<button class="btn btn--line btn--sm" type="button" id="clearBtn" title="Clear everything">↺ Clear all</button></div>' +
      '<div class="board" id="board">' +
      '<i class="reg reg--tl"></i><i class="reg reg--tr"></i><i class="reg reg--bl"></i><i class="reg reg--br"></i>' +
      '<div class="board__ghost" id="ghost"><span class="ghost__slot">consonant</span><span class="ghost__plus">+</span><span class="ghost__slot">vowel</span></div>' +
      '<div class="block" id="blockCho" data-kind="cho"><span class="block__glyph"></span></div>' +
      '<div class="block" id="blockJung" data-kind="jung"><span class="block__glyph"></span></div>' +
      '<div class="block" id="blockJong" data-kind="jong"><span class="block__glyph"></span></div>' +
      '<div class="glyph" id="resultGlyph"></div>' +
      '<div class="flash" id="flash"></div>' +
      '<button class="board__speak" id="speakBtn" type="button" aria-label="Hear this syllable" hidden>' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.2L12 5.2v13.6L7.2 14.5H4z"/><path class="wave" d="M15.4 8.6a4.8 4.8 0 0 1 0 6.8"/><path class="wave" d="M18 6a8.4 8.4 0 0 1 0 12"/></svg></button>' +
      "</div>" +
      '<div class="formula"><div class="formula__math" id="formulaMath"></div>' +
      '<div class="formula__meta"><span id="formulaIpa"></span><span id="formulaRom"></span></div>' +
      '<p class="formula__note" id="formulaNote" hidden></p></div>' +
      '<p class="stage__hint" id="stageHint">Pick a consonant</p>' +
      "</section>";

    practice.innerHTML =
      '<div class="trayhost">' +
      '<div class="tabs" role="tablist" aria-label="Letters">' +
      '<button class="tab is-on" type="button" data-tab="cho" role="tab">Consonants<em>19</em></button>' +
      '<button class="tab" type="button" data-tab="jung" role="tab">Vowels<em>21</em></button>' +
      '<button class="tab" type="button" data-tab="jong" role="tab">Final sounds<em>19</em></button>' +
      "</div>" +
      '<div class="tray" id="tray"></div>' +
      '<p class="tray__note" id="trayNote" hidden></p>' +
      "</div>";

    board = $("#board"); glyphEl = $("#resultGlyph"); flashEl = $("#flash"); ghostEl = $("#ghost");
    speakBtn = $("#speakBtn"); formulaMath = $("#formulaMath"); formulaIpa = $("#formulaIpa");
    formulaRom = $("#formulaRom"); formulaNote = $("#formulaNote"); stageHint = $("#stageHint");
    trayEl = $("#tray"); trayNote = $("#trayNote"); clearBtn = $("#clearBtn");
    blockEls.cho = $("#blockCho"); blockEls.jung = $("#blockJung"); blockEls.jong = $("#blockJong");

    buildTray();
    syncTray();
    resetCardState();
    paint();
    if (st.cho) render(null, null, { instant: true });

    $$(".tab", practice).forEach((t) => {
      t.addEventListener("click", () => { st.tab = t.dataset.tab; buildTray(); syncTray(); });
    });
    clearBtn.addEventListener("click", clearAll);
    speakBtn.addEventListener("click", (e) => { e.stopPropagation(); const c = composeChar(); if (c) { playText(c); showSyllable(c); } });
    board.addEventListener("click", (e) => {
      if (!st.jung || e.target.closest("#speakBtn")) return;
      const c = composeChar();
      if (!c) return;
      showSyllable(c);
    });
    prefetch("악안알암압앙앋", 1);
    if (cardType === "none") showIdle();
  }

  function onKey(e) {
    if (view !== "builder") return;
    if (e.key !== "Delete" && e.key !== "Backspace") return;
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (!(st.cho || st.jung || st.jong)) return;
    e.preventDefault();
    clearAll();
  }

  function inChapter(kind, glyph) {
    if (!filterCh) return true;
    const ch = chapterByNo(filterCh);
    if (!ch || !ch.tiles) return true;
    return ch.tiles.some((t) => t.t === kind && t.g === glyph);
  }

  function jamoBtn(kind, item, glyph, rom, on) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "jamo" + (on ? " is-on" : "") + (kind !== "jong" || !item.g ? "" : "") + (inChapter(kind, item.g || "") ? "" : " is-dim");
    b.dataset.kind = kind;
    b.dataset.glyph = item.g || "";
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.innerHTML = '<span class="jamo__glyph">' + glyph + '</span><span class="jamo__rom">' + esc(rom) + "</span>";
    b.addEventListener("click", () => select(kind, item, b));
    return b;
  }

  function buildTray() {
    trayEl.innerHTML = "";
    trayNote.hidden = st.tab !== "jong";
    if (st.tab === "cho") {
      B.cho.forEach((c) => trayEl.appendChild(jamoBtn("cho", c, c.g, c.rom || "–", st.cho && st.cho.g === c.g)));
    } else if (st.tab === "jung") {
      B.jung.forEach((v) => trayEl.appendChild(jamoBtn("jung", v, v.g, v.rom, st.jung && st.jung.g === v.g)));
    } else {
      const none = { g: null, rom: "none", name: "no final" };
      const head = document.createElement("div");
      head.className = "jgroup__head";
      const lab = document.createElement("p");
      lab.className = "jgroup__label";
      lab.innerHTML = "Single <em>7</em> <span>one letter</span>";
      head.appendChild(lab);
      const nb = jamoBtn("jong", none, "none", "—", !st.jong);
      nb.classList.add("jamo--none");
      head.appendChild(nb);
      trayEl.appendChild(head);
      trayEl.appendChild(jongGrid(B.jong.filter((j) => j.tier === "single"), 7));
      const lab2 = document.createElement("p");
      lab2.className = "jgroup__label jgroup__label--gap";
      lab2.innerHTML = "Double <em>11</em> <span>two letters · only one is said</span>";
      trayEl.appendChild(lab2);
      trayEl.appendChild(jongGrid(B.jong.filter((j) => j.tier === "double"), 6));
      trayNote.innerHTML = "<b>Double finals</b> are two consonants in one final position. Only one of them is said — " +
        "ㅄ gives <b>값 → [갑]</b>, ㄺ gives <b>닭 → [닥]</b>.";
    }
    if (filterCh) {
      const chip = document.createElement("div");
      chip.style.cssText = "grid-column:1/-1;display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:11.5px;color:var(--muted)";
      chip.innerHTML = "<span>Highlighted for Chapter " + filterCh + "</span>";
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn btn--line btn--sm"; b.textContent = "Show all";
      b.addEventListener("click", () => { filterCh = null; buildTray(); syncTray(); });
      chip.appendChild(b);
      trayEl.insertBefore(chip, trayEl.firstChild);
    }
  }

  function jongGrid(items, cols) {
    const row = document.createElement("div");
    row.className = "jgroup__grid";
    row.style.gridTemplateColumns = "repeat(" + cols + ", minmax(0, 1fr))";
    items.forEach((j) => {
      const on = st.jong && st.jong.g === j.g;
      const btn = jamoBtn("jong", j, j.g, j.tier === "double" ? "→" + j.rep : j.ipa, on);
      row.appendChild(btn);
    });
    return row;
  }

  function syncTray() {
    Array.prototype.forEach.call(trayEl.querySelectorAll(".jamo"), (b) => {
      const g = b.dataset.glyph;
      const kind = b.dataset.kind;
      const on = kind === "jong" ? (st.jong ? g === st.jong.g : g === "") : kind === "cho" ? (st.cho && g === st.cho.g) : (st.jung && g === st.jung.g);
      b.classList.toggle("is-on", !!on);
      b.classList.toggle("is-dim", !!g && !inChapter(kind, g));
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    Array.prototype.forEach.call(practice.querySelectorAll(".tab"), (t) => {
      const on = t.dataset.tab === st.tab;
      t.classList.toggle("is-on", on);
      t.setAttribute("role", "tab");
    });
  }

  /* ── 조합 ── */

  function composeChar() {
    if (!st.cho || !st.jung) return "";
    const l = B.choList.indexOf(st.cho.g);
    const v = B.jungList.indexOf(st.jung.g);
    const t = st.jong ? B.jongList.indexOf(st.jong.g) : 0;
    if (l < 0 || v < 0 || t < 0) return st.cho.g + st.jung.g + (st.jong ? st.jong.g : "");
    return String.fromCharCode(0xAC00 + (l * 21 + v) * 28 + t);
  }

  const CODA_REP = {
    1: 1, 2: 1, 3: 1, 4: 4, 5: 4, 6: 4, 7: 7, 8: 8, 9: 1, 10: 16, 11: 8, 12: 8,
    13: 8, 14: 17, 15: 8, 16: 16, 17: 17, 18: 17, 19: 7, 20: 7, 21: 21, 22: 7,
    23: 7, 24: 1, 25: 7, 26: 17, 27: 7
  };

  function spokenForm(ch) {
    if (!ch) return ch;
    const code = ch.charCodeAt(0);
    if (code < 0xac00 || code > 0xd7a3) return ch;
    const t = (code - 0xac00) % 28;
    const rep = CODA_REP[t];
    if (!t || !rep || rep === t) return ch;
    return String.fromCharCode(code - t + rep);
  }

  function ipaOf() {
    if (!st.cho) return st.jung ? st.jung.ipa : "";
    if (!st.jung) return "";
    const head = st.cho.ipa.replace(/[\[\]]/g, "");
    const mid = st.jung.ipa.replace(/[\[\]]/g, "");
    const tail = st.jong ? st.jong.ipa.replace(/[\[\]]/g, "") : "";
    return "[" + (head === "∅" ? "" : head) + mid + tail + "]";
  }

  function romOf() {
    if (!st.cho) return st.jung ? st.jung.rom : "";
    if (!st.jung) return "";
    return st.cho.rom + st.jung.rom + (st.jong ? st.jong.rom : "");
  }

  function boardSize() { return (board && board.clientWidth) || 320; }

  function partAt(S, cx, cy, fontPx) {
    const w = fontPx * 1.6, h = fontPx * 1.6;
    return { left: cx * S - w / 2, top: cy * S - h / 2, width: w, height: h, font: Math.round(fontPx) };
  }

  function soloBox(S) { return partAt(S, 0.5, 0.5, S * 0.52); }

  function geometry() {
    const S = boardSize();
    const vertical = st.jung ? VERTICAL.has(st.jung.g) : true;
    const hasJong = !!st.jong;
    const glyph = Math.round(S * (hasJong ? 0.56 : 0.58));
    let cho, jung, jong;
    if (vertical) {
      if (hasJong) {
        cho = partAt(S, 0.35, 0.345, S * 0.34);
        jung = partAt(S, 0.68, 0.385, S * 0.52);
        jong = partAt(S, 0.5, 0.645, S * 0.28);
      } else {
        cho = partAt(S, 0.35, 0.42, S * 0.38);
        jung = partAt(S, 0.68, 0.49, S * 0.58);
      }
    } else {
      if (hasJong) {
        cho = partAt(S, 0.5, 0.30, S * 0.36);
        jung = partAt(S, 0.5, 0.52, S * 0.38);
        jong = partAt(S, 0.5, 0.72, S * 0.28);
      } else {
        cho = partAt(S, 0.5, 0.33, S * 0.42);
        jung = partAt(S, 0.5, 0.62, S * 0.44);
      }
    }
    return { S, vertical, hasJong, glyph, cho, jung, jong: jong || partAt(S, 0.5, 0.82, S * 0.2) };
  }

  function setBox(el, b, glyphText) {
    el.style.left = b.left + "px";
    el.style.top = b.top + "px";
    el.style.width = b.width + "px";
    el.style.height = b.height + "px";
    el.style.fontSize = b.font + "px";
    el.querySelector(".block__glyph").textContent = glyphText;
  }

  function subRect(r, kind) {
    if (kind === "cho") return { left: r.left + r.width * 0.10, top: r.top + r.height * 0.12, width: r.width * 0.36, height: r.height * 0.34 };
    if (kind === "jung") return { left: r.left + r.width * 0.52, top: r.top + r.height * 0.10, width: r.width * 0.30, height: r.height * 0.70 };
    return { left: r.left + r.width * 0.24, top: r.top + r.height * 0.74, width: r.width * 0.52, height: r.height * 0.18 };
  }

  function snapshot() {
    const out = {};
    ["cho", "jung", "jong"].forEach((k) => {
      const el = blockEls[k];
      if (el.classList.contains("is-live")) out[k] = el.getBoundingClientRect();
    });
    if (glyphEl.classList.contains("is-on")) out.glyph = glyphEl.getBoundingClientRect();
    return out;
  }

  const EASE = "cubic-bezier(.20,.86,.16,1)";

  function fly(el, from, opts) {
    opts = opts || {};
    if (!from) {
      if (!REDUCED) {
        el.animate([{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }],
          { duration: 240, delay: opts.delay || 0, easing: "ease-out", fill: "backwards" });
      }
      return;
    }
    const to = el.getBoundingClientRect();
    const dx = (from.left + from.width / 2) - (to.left + to.width / 2);
    const dy = (from.top + from.height / 2) - (to.top + to.height / 2);
    const s = Math.min(from.width / to.width, from.height / to.height);
    if (REDUCED) return;
    el.animate([{ transform: "translate(" + dx + "px," + dy + "px) scale(" + s + ")" }, { transform: "none" }],
      { duration: opts.duration || 500, delay: opts.delay || 0, easing: EASE, fill: "backwards" });
  }

  function hideGlyph(ms) {
    glyphEl.style.transitionDuration = (ms || 0) + "ms";
    glyphEl.classList.remove("is-on");
    window.setTimeout(() => { if (!glyphEl.classList.contains("is-on")) glyphEl.textContent = ""; }, (ms || 0) + 60);
    if (speakBtn) speakBtn.hidden = true;
  }

  function flash() {
    if (REDUCED) return;
    flashEl.classList.remove("is-go");
    void flashEl.offsetWidth;
    flashEl.classList.add("is-go");
  }

  function render(kind, sourceEl, opts) {
    const instant = !!(opts && opts.instant);
    const mySeq = ++seq;
    const before = snapshot();
    const srcRect = sourceEl ? sourceEl.getBoundingClientRect() : null;
    const geo = geometry();
    blockEls.jong.classList.remove("is-live");

    if (!st.cho) {
      hideGlyph(0);
      board.classList.add("is-solo");
      blockEls.cho.classList.remove("is-live");
      if (st.jung) {
        ghostEl.classList.add("is-off");
        setBox(blockEls.jung, soloBox(geo.S), st.jung.g);
        blockEls.jung.classList.add("is-live");
        if (!instant) fly(blockEls.jung, srcRect || before.jung, { duration: 400 });
      } else {
        blockEls.jung.classList.remove("is-live");
        ghostEl.classList.remove("is-off");
      }
      paint();
      return;
    }

    ghostEl.classList.add("is-off");
    board.classList.toggle("is-solo", !st.jung);

    if (!st.jung) {
      hideGlyph(0);
      setBox(blockEls.cho, soloBox(geo.S), st.cho.g);
      blockEls.cho.classList.add("is-live");
      blockEls.jung.classList.remove("is-live");
      if (!instant) fly(blockEls.cho, (kind === "cho" && srcRect) || before.cho, { duration: 400 });
      paint();
      return;
    }

    const chr = composeChar();
    if (instant) {
      setBox(blockEls.cho, geo.cho, st.cho.g);
      setBox(blockEls.jung, geo.jung, st.jung.g);
      if (st.jong) setBox(blockEls.jong, geo.jong, st.jong.g);
      settle(chr, geo, { quiet: true });
      paint();
      return;
    }
    hideGlyph(150);
    setBox(blockEls.cho, geo.cho, st.cho.g);
    setBox(blockEls.jung, geo.jung, st.jung.g);
    blockEls.cho.classList.add("is-live");
    blockEls.jung.classList.add("is-live");
    const fromCho = (kind === "cho" && srcRect) || before.cho || (before.glyph && subRect(before.glyph, "cho"));
    const fromJung = (kind === "jung" && srcRect) || before.jung || (before.glyph && subRect(before.glyph, "jung"));
    fly(blockEls.cho, fromCho, { duration: 500 });
    fly(blockEls.jung, fromJung, { duration: 500, delay: 40 });

    let wait = 540;
    if (st.jong) {
      setBox(blockEls.jong, geo.jong, st.jong.g);
      blockEls.jong.classList.add("is-live");
      fly(blockEls.jong, (kind === "jong" && srcRect) || before.jong, { duration: 440, delay: 220 });
      wait = 700;
    }
    window.setTimeout(() => {
      if (seq !== mySeq) return;
      if (kind === "jong") {
        const said = st.jong && (st.jong.rep || st.jong.g) !== st.jong.g ? spokenForm(chr) : chr;
        settle(chr, geo, { quiet: true });
        showJamo("jong", st.jong, { say: said });
      }
      else settle(chr, geo);
    }, wait);
    paint();
  }

  function settle(chr, geo, opts) {
    opts = opts || {};
    glyphEl.style.fontSize = (geo.glyph || geometry().glyph) + "px";
    glyphEl.textContent = chr;
    glyphEl.style.transitionDuration = "0ms";
    glyphEl.classList.add("is-on");
    if (!REDUCED) {
      glyphEl.animate([{ opacity: 0, transform: "scale(1.03)" }, { opacity: 1, transform: "none" }],
        { duration: 230, easing: "cubic-bezier(.2,.9,.2,1)" });
    }
    blockEls.cho.classList.remove("is-live");
    blockEls.jung.classList.remove("is-live");
    blockEls.jong.classList.remove("is-live");
    flash();
    speakBtn.hidden = false;
    if (!opts.quiet) showSyllable(chr);
  }

  function showSyllableStill(chr) {
    if (!st.cho || !st.jung) return;
    const cho = st.cho, jung = st.jung, jong = st.jong;
    setCard({
      type: "syll", kind: "cho", glyph: chr, articGlyph: cho.g, articKind: "cho",
      rom: cho.rom + jung.rom + (jong ? jong.rom : ""), ipa: ipaOf(),
      rows: [
        ["First sound", cho.g + " · " + cho.place],
        ["Vowel", jung.g + " · " + jung.height + " " + jung.back.toLowerCase()],
        jong ? ["Final sound", jong.g + " · " + jong.ipa] : ["Final sound", "none"],
        ["Hear", chr]
      ],
      zone: HBArtic.zoneOf(cho.g, "cho"),
      tip: jong && jong.tier === "double" ? jong.tip : cho.tip,
      test: { name: cho.test, text: cho.tactile },
      caption: "This is the block you made · press the sound button in the square to hear it again",
      noArtic: true,
      sound: () => playText(chr)
    });
    if (window.HBArtic) HBArtic.show(cho.g, { kind: "cho" });
  }

  function paint() {
    renderFormula();
    renderHint();
  }

  function renderFormula() {
    let html = "";
    if (!st.cho) {
      if (st.jung) {
        const solo = B.vowelSound[st.jung.g];
        html = "<span>" + st.jung.g + "</span>" + (solo ? '<span class="op">=</span><span class="syl">' + solo + "</span>" : "");
      } else {
        html = '<span class="empty">Pick a consonant to start</span>';
      }
    } else {
      html = "<span>" + st.cho.g + "</span>";
      html += st.jung ? '<span class="op">+</span><span>' + st.jung.g + "</span>" : '<span class="op">+</span><span class="empty">vowel?</span>';
      if (st.jong) html += '<span class="op">+</span><span>' + st.jong.g + "</span>";
      if (st.jung) html += '<span class="op">=</span><span class="syl">' + composeChar() + "</span>";
    }
    formulaMath.innerHTML = html;
    formulaIpa.textContent = st.jung ? ipaOf() : "";
    formulaRom.textContent = st.jung ? romOf() : "";
    const note = codaNote();
    formulaNote.hidden = !note;
    formulaNote.innerHTML = note;
    if (clearBtn) clearBtn.disabled = !(st.cho || st.jung || st.jong);
    if (clearBtn) clearBtn.style.opacity = (st.cho || st.jung || st.jong) ? "1" : ".45";
  }

  function codaNote() {
    const j = st.jong;
    if (!j || !j.g) return "";
    const rep = j.rep || j.g;
    if (rep === j.g) return "";
    const chr = st.cho && st.jung ? composeChar() : "";
    return "Double final <b>" + j.g + "</b> · only <b>[ " + rep + " ]</b> is said" +
      (chr ? " — <b>" + chr + "</b> → [ " + spokenForm(chr) + " ]" : "");
  }

  function renderHint() {
    if (!st.cho && st.jung) stageHint.textContent = "A vowel on its own — add a consonant to make a block";
    else if (!st.cho) stageHint.textContent = "Pick a consonant";
    else if (!st.jung) stageHint.textContent = "Now pick a vowel";
    else if (st.jong) stageHint.textContent = "The final sound sits at the bottom of the block"; else if (VERTICAL.has(st.jung.g)) stageHint.textContent = "A vertical vowel stands to the right";
    else stageHint.textContent = "A horizontal vowel sits below";
  }

  /* ── 고르기 ── */

  function select(kind, item, btn) {
    if (kind === "cho") {
      if (st.cho && st.cho.g === item.g) {
        st.cho = null; st.jung = null; st.jong = null;
        render(null, btn, { instant: true });
        resetCardState();
        HBArtic.stop();
        return;
      }
      st.cho = item;
      render("cho", btn);
      showJamo("cho", item);
      return;
    }
    if (kind === "jung") {
      if (st.jung && st.jung.g === item.g) {
        st.jung = null; st.jong = null;
        render(null, btn, { instant: true });
        if (st.cho) showJamo("cho", st.cho); else { resetCardState(); HBArtic.stop(); }
        return;
      }
      st.jung = item;
      const formed = !!st.cho;
      render("jung", btn);
      if (!formed) showJamo("jung", item);
      return;
    }
    if (kind === "jong") {
      if (!st.cho || !st.jung) { toast("Add a consonant and a vowel first, then a final sound."); return; }
      if (item.g && st.jong && st.jong.g === item.g) {
        st.jong = null;
        render(null, btn, { instant: true });
        showSyllableStill(composeChar());
        return;
      }
      st.jong = item.g ? item : null;
      render("jong", btn);
    }
  }

  function clearAll() {
    const had = !!(st.cho || st.jung || st.jong);
    st.cho = null; st.jung = null; st.jong = null;
    render(null, null, { instant: true });
    resetCardState();
    if (window.HBArtic) HBArtic.stop();
    if (had) toast("Cleared — pick a consonant to start again.");
  }

  function resetCardState() { showIdle(); }

  /* ═══════════════ 8. 시작 ═══════════════ */

  function readDeepLink() {
    try {
      const q = new URLSearchParams(location.search);
      const h = new URLSearchParams((location.hash || "").replace(/^#/, ""));
      const raw = q.get("ch") || h.get("ch");
      if (raw == null) return null;
      const n = Number(raw);
      if (n === 0) return 0;
      if (n >= 1 && n <= B.chapters.length) return n;
    } catch (e) { }
    return null;
  }

  function boot() {
    HBArtic.mount(cardEls.mouth);
    document.addEventListener("keydown", onKey);
    buildRail();

    let start = readDeepLink();
    if (start == null) {
      let saved = null;
      try { saved = localStorage.getItem("hb.basics.ch"); } catch (e) { saved = null; }
      start = saved == null || saved === "" ? 1 : Number(saved);
    }
    if (!(start >= 0 && start <= B.chapters.length)) start = 1;
    if (readDeepLink() == null) {
      try { localStorage.setItem("hb.basics.ch", String(start)); } catch (e) { }
    }

    showIdle();
    renderChapter(start);
    if (readDeepLink() != null) markRail(start);
  }

  /* 조합기에서 과 강조: 챕터의 'Build your own block' 으로 들어올 때만 */
  document.addEventListener("click", function (e) {
    const b = e.target.closest && e.target.closest('[data-go="builder"]');
    if (b) fromChapter = true;
  }, true);

  /* 검수·유지보수용 연결점 (화면에는 드러나지 않습니다) */
  window.HBBasics = {
    play: playText,
    chapter: function () { return cur; },
    view: function () { return view; },
    player: player,
    size: function () { return Object.keys(SPRITE).length; }
  };

  boot();
})();
