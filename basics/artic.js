/* artic.js — 조음 기관 단면 애니메이션
   자모마다 혀 모양·입술 모양·연구개·성대·기류가 다르게 움직이고,
   소리와 같은 순간에 막이 터지고 공기가 흐른다.

   app.js 는 HBArtic.mount(#diagram) 로 한 번 붙이고,
   HBArtic.show(자모) / HBArtic.start(자모, {kind}) 로 움직인다.

   그림은 정중 시상면(머리를 옆에서 반으로 자른 단면)이다.
   · 코안(비강) — 위턱뼈와 경구개로 입안과 갈라진 공기 길
   · 입안 — 위턱(경구개·윗잇몸·윗니·윗입술)과 아래턱(아랫니·아랫입술·턱뼈)
   · 혀 — 혀뿌리에서 혀끝까지 여섯 점으로 휘어지고, 아랫면은 턱을 따라 돈다
   · 여린입천장(연구개) + 목젖 — 비음에서 내려와 코 길을 연다
   · 인두벽 · 후두(성대) — 목청에서 올라온 공기가 지나는 길 */

(function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ═══════════════ 1. 해부 기준점 ═══════════════
     viewBox 0 0 344 200 · 얼굴이 오른쪽을 보는 옆 단면 */

  const A = {
    hinge: [157, 59],     // 여린입천장(연구개)이 경구개 끝에 매달린 자리
    pivot: [98, 132],     // 턱 관절(턱뼈머리)
    ridge: [250, 71],     // 치조(윗잇몸) — 혀끝이 닿는 자리
    lips: [283, 83],      // 두 입술이 만나는 자리
    glottis: [142, 163]   // 목청(성대 사이)
  };
  const JAW_DEG = 8.5;    // jaw 1.0 일 때 턱 회전각
  const APERTURE = 26;    // jaw 1.0 일 때 입 벌어짐

  /* 혀 윗면을 재는 가로 위치 (혀뿌리 → 혀끝) */
  const TX = [146, 172, 198, 222, 240, 256];

  /* 혀 아랫면 — 턱을 따라 함께 움직인다 */
  const UNDER = [[232, 128], [204, 136], [176, 141], [154, 142], [144, 136]];

  /* 혀 높이의 기본값 (아무 힘도 주지 않은 상태) */
  function baseY(x) { return 116 - (x - 146) * 0.12; }

  /* 혀 모양 6점 — 자리마다 손으로 잡은 값 (뿌리 · 뒤 · 중간 · 앞 · 날 · 끝) */
  const SURFACE = {
    rest:     [[146, 115], [172, 109], [198, 102], [222, 96], [240, 93], [256, 94]],
    bilabial: [[148, 115], [174, 110], [200, 104], [224, 99], [242, 96], [256, 96]],
    alveolar: [[146, 115], [172, 109], [200, 101], [222, 86], [240, 74], [250, 70]],
    fric:     [[146, 115], [174, 109], [202, 99], [226, 84], [244, 74], [258, 94]],
    palatal:  [[144, 113], [168, 104], [190, 88], [210, 68], [234, 78], [256, 93]],
    velar:    [[140, 109], [152, 70], [180, 86], [212, 97], [240, 94], [256, 92]],
    glottal:  [[146, 115], [176, 110], [204, 103], [230, 97], [248, 93], [258, 93]]
  };

  /* 입 안에 공기가 고이는 자리 */
  const CHAMBER = {
    bilabial: [238, 92], alveolar: [228, 88], fric: [240, 84],
    palatal: [220, 82], velar: [186, 88], glottal: [180, 96]
  };

  /* 조음 위치 — 카드 범례와 단면 위 숫자가 같다 */
  const ZONES = [
    { z: 1, label: "Lips", n: "①", x: 283, y: 83 },
    { z: 2, label: "Ridge", n: "②", x: 250, y: 71 },
    { z: 3, label: "Hard palate", n: "③", x: 208, y: 64 },
    { z: 4, label: "Soft palate", n: "④", x: 152, y: 68 },
    { z: 5, label: "Throat", n: "⑤", x: 142, y: 163 }
  ];

  /* ═══════════════ 2. 자모별 조음 설정 ═══════════════ */

  const PLACE_INFO = {
    bilabial: {
      zone: 1, contact: [283, 85],
      approach: "The two lips come together",
      close: "The lips close and block the air",
      hold: "Air builds up behind the lips",
      burst: "The lips part and the air escapes"
    },
    alveolar: {
      zone: 2, contact: [250, 72],
      approach: "The tongue tip rises to the ridge",
      close: "The tongue tip touches the ridge and blocks the air",
      hold: "Air builds up behind the tongue",
      burst: "The tongue tip drops and the air bursts out"
    },
    fric: {
      zone: 2, contact: [247, 76],
      approach: "The tongue tip moves close to the ridge",
      close: "It never touches — a narrow gap stays open",
      hold: "Air passes through the gap",
      burst: "Air hisses through the narrow gap"
    },
    palatal: {
      zone: 3, contact: [210, 68],
      approach: "The front of the tongue rises to the hard palate",
      close: "The front of the tongue presses the hard palate",
      hold: "Air builds up at the contact",
      burst: "The tongue releases into a short friction"
    },
    velar: {
      zone: 4, contact: [152, 70],
      approach: "The back of the tongue rises to the soft palate",
      close: "The back of the tongue touches the soft palate",
      hold: "Air builds up at the back of the mouth",
      burst: "The back of the tongue drops and the air bursts"
    },
    glottal: {
      zone: 5, contact: [142, 163],
      approach: "The throat opens wide",
      close: "Air passes through the open throat",
      hold: "Air rubs in the throat",
      burst: "Air rubs in the throat"
    }
  };

  /* manner: stop 파열 · nasal 비음 · fricative 마찰 · affricate 파찰
             liquid 유음 · glottal 성문 · null 초성 ㅇ */
  const PH = {
    "ㅂ": { place: "bilabial", manner: "stop", asp: 0.22 },
    "ㅍ": { place: "bilabial", manner: "stop", asp: 1 },
    "ㅃ": { place: "bilabial", manner: "stop", asp: 0.06, tense: 1 },
    "ㅁ": { place: "bilabial", manner: "nasal" },
    "ㄷ": { place: "alveolar", manner: "stop", asp: 0.2 },
    "ㅌ": { place: "alveolar", manner: "stop", asp: 1 },
    "ㄸ": { place: "alveolar", manner: "stop", asp: 0.06, tense: 1 },
    "ㄴ": { place: "alveolar", manner: "nasal" },
    "ㄹ": { place: "alveolar", manner: "liquid" },
    "ㅅ": { place: "fric", manner: "fricative", asp: 0.5 },
    "ㅆ": { place: "fric", manner: "fricative", asp: 0.66, tense: 1 },
    "ㅈ": { place: "palatal", manner: "affricate", asp: 0.22 },
    "ㅊ": { place: "palatal", manner: "affricate", asp: 1 },
    "ㅉ": { place: "palatal", manner: "affricate", asp: 0.06, tense: 1 },
    "ㄱ": { place: "velar", manner: "stop", asp: 0.22 },
    "ㅋ": { place: "velar", manner: "stop", asp: 1 },
    "ㄲ": { place: "velar", manner: "stop", asp: 0.06, tense: 1 },
    "ㅇ": { place: "velar", manner: "null" },
    "ㅎ": { place: "glottal", manner: "glottal" }
  };

  /* 모음 — 혀 높이 hi(0 낮음~1 높음) · 혀 앞뒤 bk(0 전설~1 후설) ·
     턱 jaw · 입술 둥글기 round · 입술 펴기 spread */
  const VOWEL = {
    "ㅏ": { hi: 0.05, bk: 0.45, jaw: 0.92 },
    "ㅐ": { hi: 0.38, bk: 0.08, jaw: 0.5 },
    "ㅑ": { hi: 0.05, bk: 0.45, jaw: 0.86, glide: "y" },
    "ㅓ": { hi: 0.52, bk: 0.88, jaw: 0.48 },
    "ㅔ": { hi: 0.56, bk: 0.06, jaw: 0.42 },
    "ㅕ": { hi: 0.52, bk: 0.88, jaw: 0.48, glide: "y" },
    "ㅗ": { hi: 0.68, bk: 0.96, jaw: 0.26, round: 1 },
    "ㅘ": { hi: 0.05, bk: 0.52, jaw: 0.88, glide: "w" },
    "ㅙ": { hi: 0.36, bk: 0.14, jaw: 0.5, glide: "w" },
    "ㅚ": { hi: 0.62, bk: 0.18, jaw: 0.26, round: 1, glide: "w" },
    "ㅛ": { hi: 0.68, bk: 0.96, jaw: 0.26, round: 1, glide: "y" },
    "ㅜ": { hi: 0.93, bk: 0.96, jaw: 0.14, round: 1 },
    "ㅝ": { hi: 0.5, bk: 0.86, jaw: 0.46, glide: "w" },
    "ㅞ": { hi: 0.5, bk: 0.12, jaw: 0.44, glide: "w" },
    "ㅟ": { hi: 0.9, bk: 0.08, jaw: 0.14, round: 1, glide: "w" },
    "ㅠ": { hi: 0.93, bk: 0.96, jaw: 0.14, round: 1, glide: "y" },
    "ㅡ": { hi: 0.88, bk: 0.5, jaw: 0.18, spread: 0.7 },
    "ㅢ": { hi: 0.84, bk: 0.46, jaw: 0.24, spread: 0.4, glide: "eu" },
    "ㅣ": { hi: 0.96, bk: 0.02, jaw: 0.13, spread: 0.9 }
  };

  const GLIDE = {
    y: { hi: 0.94, bk: 0.04, jaw: 0.18, spread: 0.7 },
    w: { hi: 0.9, bk: 0.96, jaw: 0.15, round: 1 },
    eu: { hi: 0.86, bk: 0.5, jaw: 0.22, spread: 0.6 }
  };

  /* ═══════════════ 3. 자세(pose) ═══════════════ */

  function num(v, d) { return typeof v === "number" ? v : d; }

  function vowelSurface(hi, bk) {
    const px = 218 - 62 * bk;
    const amp = -8 + 40 * hi;
    const w = 30 + 20 * bk;
    return TX.map(function (x) {
      const d = x - px;
      return [x, baseY(x) - amp * Math.exp(-(d * d) / (2 * w * w))];
    });
  }

  function mixSurf(a, b, t) {
    return a.map(function (p, i) {
      return [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t];
    });
  }

  function makePose(s) {
    s = s || {};
    let surf;
    if (s.tongue) surf = s.tongue;
    else if (s.place) surf = SURFACE[s.place] || SURFACE.rest;
    else surf = vowelSurface(num(s.hi, 0.4), num(s.bk, 0.5));
    return {
      tongue: surf.map(function (p) { return [p[0], p[1]]; }),
      place: s.place || null,
      jaw: num(s.jaw, 0.3),
      lipClose: num(s.lipClose, 0),
      round: num(s.round, 0),
      spread: num(s.spread, 0),
      velum: num(s.velum, 0.08),
      glot: num(s.glot, 1),
      voice: num(s.voice, 1),
      tense: num(s.tense, 0),
      press: num(s.press, 0),
      nasal: num(s.nasal, 0),
      oral: num(s.oral, 0),
      contact: s.contact || A.lips,
      contactAmt: num(s.contactAmt, 0),
      zone: num(s.zone, 0)
    };
  }

  function lerpPose(a, b, t) {
    const o = {};
    for (const k in a) {
      const va = a[k], vb = b[k];
      if (typeof va === "number") o[k] = va + (vb - va) * t;
      else if (k === "contact") o[k] = [va[0] + (vb[0] - va[0]) * t, va[1] + (vb[1] - va[1]) * t];
      else if (Object.prototype.toString.call(va) === "[object Array]") {
        o[k] = va.map(function (p, i) {
          return [p[0] + (vb[i][0] - p[0]) * t, p[1] + (vb[i][1] - p[1]) * t];
        });
      } else o[k] = t < 0.5 ? va : vb;
    }
    return o;
  }

  function restPose(contact, zone) {
    return makePose({ place: "rest", jaw: 0.28, velum: 0.08, glot: 1, voice: 1, contact: contact, zone: zone || 0 });
  }

  /* ═══════════════ 4. 자세 → 시간표(움직임) ═══════════════ */

  function consTimeline(glyph, kind) {
    const p = PH[glyph];
    if (!p) return [];
    const isCoda = kind === "jong";
    const place = (glyph === "ㅇ" && isCoda) ? "velar" : p.place;
    let manner = p.manner;
    if (glyph === "ㅇ") manner = isCoda ? "nasal" : "null";

    const info = PLACE_INFO[place];
    const surf = SURFACE[place];
    const contact = info.contact;
    const zone = info.zone;
    const tense = p.tense || 0;
    const asp = num(p.asp, 0.2);
    const rest = restPose(contact, zone);
    const lipClose = place === "bilabial" ? 1 : 0;

    const approach = makePose({
      tongue: mixSurf(SURFACE.rest, surf, 0.55), jaw: lipClose ? 0.2 : 0.18,
      lipClose: lipClose * 0.45, velum: 0.08, glot: 1, voice: 0,
      contact: contact, contactAmt: 0.15, zone: zone
    });

    const closed = makePose({
      tongue: surf, jaw: lipClose ? 0.05 : 0.09, lipClose: lipClose, velum: 0.08,
      glot: tense ? 0.12 : 1, voice: 0, tense: tense, contact: contact, contactAmt: 1, zone: zone
    });

    const pressed = makePose({
      tongue: surf, jaw: lipClose ? 0.04 : 0.07, lipClose: lipClose, velum: 0.06,
      glot: tense ? 0.06 : 1, voice: 0, tense: tense, press: 1,
      contact: contact, contactAmt: 1, zone: zone
    });

    const burst = makePose({
      tongue: mixSurf(surf, SURFACE.rest, 0.1), jaw: lipClose ? 0.14 : 0.16,
      lipClose: lipClose ? 0.15 : 0, velum: 0.08, glot: 0.9, voice: 0,
      tense: tense * 0.7, press: 0.2, oral: asp,
      contact: contact, contactAmt: 0.25, zone: zone
    });

    const after = makePose({
      tongue: mixSurf(surf, SURFACE.rest, 0.38), jaw: 0.27, velum: 0.08,
      glot: 1, voice: 0, oral: asp * 0.5, contact: contact, contactAmt: 0, zone: zone
    });

    const segs = [];
    const holdDur = tense ? 280 : 180;

    if (manner === "stop") {
      segs.push({ to: approach, dur: 180, cap: info.approach });
      segs.push({ to: closed, dur: 110, cap: info.close });
      segs.push({ to: pressed, dur: holdDur, cap: tense ? "The contact and the throat tighten" : info.hold });
      if (isCoda) {
        segs.push({ to: pressed, dur: 460, cap: "As a final sound it stops without releasing" });
        segs.push({ to: rest, dur: 190, cap: "" });
      } else {
        segs.push({
          to: burst, dur: 90, snd: true, burst: true,
          cap: asp > 0.6 ? info.burst + ", with a strong push of air" : (tense ? "Short and hard, with almost no air" : info.burst)
        });
        segs.push({
          to: after, dur: 170, air: "oral",
          cap: asp > 0.6 ? "The strong airflow keeps going" : "A short puff of air follows"
        });
        segs.push({ to: rest, dur: 200, cap: "" });
      }
      return segs;
    }

    if (manner === "nasal") {
      const nasalPose = makePose({
        tongue: surf, jaw: lipClose ? 0.05 : 0.09, lipClose: lipClose,
        velum: 1, glot: 0.1, voice: 1, nasal: 1,
        contact: contact, contactAmt: 1, zone: zone
      });
      segs.push({ to: approach, dur: 200, cap: info.approach });
      segs.push({ to: nasalPose, dur: 190, cap: "The soft palate lowers and opens the way to the nose", air: "nasal" });
      segs.push({ to: nasalPose, dur: isCoda ? 620 : 500, snd: true, air: "nasal", cap: "Air keeps flowing out through the nose" });
      segs.push({
        to: makePose({
          tongue: mixSurf(surf, SURFACE.rest, 0.5), jaw: 0.2, velum: 0.5, voice: 1,
          nasal: 0.25, contact: contact, contactAmt: 0.2, zone: zone
        }), dur: 170, cap: ""
      });
      segs.push({ to: rest, dur: 180, cap: "" });
      return segs;
    }

    if (manner === "fricative") {
      const slot = makePose({
        tongue: surf, jaw: 0.12, velum: 0.08, glot: 1, voice: 0, tense: tense,
        contact: contact, contactAmt: 0.45 + tense * 0.15, zone: zone
      });
      const flow = makePose({
        tongue: surf, jaw: 0.12, velum: 0.08, glot: 1, voice: 0, tense: tense,
        oral: asp, contact: contact, contactAmt: 0.45 + tense * 0.15, zone: zone
      });
      segs.push({ to: approach, dur: 190, cap: info.approach });
      segs.push({ to: slot, dur: 120, cap: info.close });
      segs.push({ to: flow, dur: 560, snd: true, air: "stream", cap: tense ? "The gap narrows and the throat tightens: a long hiss" : info.burst });
      segs.push({
        to: makePose({
          tongue: mixSurf(surf, SURFACE.rest, 0.5), jaw: 0.24, velum: 0.08, voice: 0,
          oral: 0.12, contact: contact, contactAmt: 0.1, zone: zone
        }), dur: 190, cap: ""
      });
      segs.push({ to: rest, dur: 170, cap: "" });
      return segs;
    }

    if (manner === "affricate") {
      const slot = makePose({
        tongue: mixSurf(surf, SURFACE.fric, 0.75), jaw: 0.13, velum: 0.08,
        glot: tense ? 0.2 : 1, voice: 0, tense: tense, oral: asp,
        contact: info.contact, contactAmt: 0.35, zone: zone
      });
      segs.push({ to: approach, dur: 190, cap: info.approach });
      segs.push({ to: closed, dur: 110, cap: info.close });
      segs.push({ to: pressed, dur: tense ? 220 : 160, cap: tense ? "The contact and the throat tighten" : info.hold });
      segs.push({ to: slot, dur: 110, snd: true, burst: true, air: "oral", cap: info.burst });
      segs.push({ to: slot, dur: 300, air: "stream", cap: asp > 0.6 ? "The release continues into a strong hiss" : "A short friction follows" });
      segs.push({
        to: makePose({
          tongue: mixSurf(surf, SURFACE.fric, 0.4), jaw: 0.24, velum: 0.08, voice: 0,
          oral: 0.2, contact: contact, contactAmt: 0.1, zone: zone
        }), dur: 190, cap: ""
      });
      segs.push({ to: rest, dur: 170, cap: "" });
      return segs;
    }

    if (manner === "liquid") {
      const tap = makePose({
        tongue: surf, jaw: 0.11, velum: 0.08, glot: 0.12, voice: 1, contact: A.ridge, contactAmt: 1, zone: 2
      });
      const flick = makePose({
        tongue: mixSurf(surf, SURFACE.rest, 0.55), jaw: 0.22, velum: 0.08, glot: 0.12, voice: 1,
        oral: 0.3, contact: A.ridge, contactAmt: 0.15, zone: 2
      });
      segs.push({ to: approach, dur: 190, cap: "The tongue tip moves to the ridge" });
      segs.push({ to: tap, dur: 110, cap: "The tongue tip touches the ridge" });
      segs.push({ to: flick, dur: 110, snd: true, burst: true, cap: "The tongue tip flicks away" });
      segs.push({
        to: makePose({
          tongue: mixSurf(surf, SURFACE.rest, 0.5), jaw: 0.2, velum: 0.08, glot: 0.12, voice: 1,
          contact: A.ridge, contactAmt: 0.2, zone: 2
        }), dur: 300, cap: "The vocal folds hum as the tongue relaxes"
      });
      segs.push({ to: rest, dur: 180, cap: "" });
      return segs;
    }

    if (manner === "glottal") {
      const open = makePose({
        tongue: SURFACE.glottal, jaw: 0.36, velum: 0.08, glot: 1, voice: 0,
        contact: A.glottis, contactAmt: 0.7, zone: 5
      });
      const flow = makePose({
        tongue: SURFACE.glottal, jaw: 0.3, velum: 0.08, glot: 0.95, voice: 0,
        oral: 1, contact: A.glottis, contactAmt: 1, zone: 5
      });
      segs.push({ to: open, dur: 280, cap: info.approach });
      segs.push({ to: flow, dur: 520, snd: true, air: "glottal", cap: "Air rubs between the vocal folds and leaves" });
      segs.push({
        to: makePose({
          tongue: SURFACE.glottal, jaw: 0.3, velum: 0.08, voice: 0,
          contact: A.glottis, contactAmt: 0.4, zone: 5
        }), dur: 220, cap: ""
      });
      return segs;
    }

    /* manner === "null" : 초성 ㅇ — 막는 곳이 없다 */
    const openV = makePose({
      tongue: SURFACE.rest, jaw: 0.34, velum: 0.85, glot: 0.15, voice: 1,
      contact: [200, 96], contactAmt: 0, zone: 0
    });
    segs.push({ to: openV, dur: 300, cap: "Initial ㅇ blocks nothing — the vowel starts right away" });
    segs.push({ to: openV, dur: 240, cap: "" });
    return segs;
  }

  function vowelTimeline(v, opts) {
    opts = opts || {};
    const peak = vowelSurface(v.hi, v.bk).reduce(function (a, b) { return b[1] < a[1] ? b : a; });
    const target = makePose({
      hi: v.hi, bk: v.bk, jaw: v.jaw, round: num(v.round, 0), spread: num(v.spread, 0),
      velum: 0.05, glot: 0.1, voice: 1,
      contact: [peak[0], peak[1] - 3], contactAmt: v.hi > 0.6 ? 0.45 : 0,
      zone: v.bk > 0.55 ? 4 : 3
    });
    const rest = restPose(target.contact, target.zone);
    const segs = [];

    if (v.glide) {
      const g = GLIDE[v.glide];
      const gp = makePose({
        hi: g.hi, bk: g.bk, jaw: g.jaw, round: num(g.round, 0), spread: num(g.spread, 0),
        velum: 0.06, glot: 0.12, voice: 1,
        contact: [218 - 62 * g.bk, 84], contactAmt: 0.4, zone: g.bk > 0.55 ? 4 : 3
      });
      segs.push({
        to: gp, dur: 260, snd: !opts.mute,
        cap: v.glide === "w" ? "Start from ㅜ with rounded lips" : "Start from ㅣ, tongue high and forward"
      });
      segs.push({ to: target, dur: 330, cap: "Slide straight into the main vowel" });
      segs.push({ to: target, dur: 430, cap: "The tongue and lips hold the target shape" });
    } else {
      segs.push({
        to: target, dur: 380, snd: !opts.mute,
        cap: "The tongue and lips move to the " + (v.bk > 0.6 ? "back" : v.bk < 0.2 ? "front" : "centre") + " position"
      });
      segs.push({ to: target, dur: 520, cap: "The tongue and lips hold the target shape" });
    }
    segs.push({ to: rest, dur: 200, cap: "" });
    return segs;
  }

  /* ═══════════════ 5. 그림 재료 ═══════════════ */

  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  function rot(p, deg, c) {
    const a = deg * Math.PI / 180, s = Math.sin(a), co = Math.cos(a);
    const dx = p[0] - c[0], dy = p[1] - c[1];
    return [c[0] + dx * co - dy * s, c[1] + dx * s + dy * co];
  }

  function f(n) { return Math.round(n * 10) / 10; }

  /* 점들을 부드러운 곡선으로 잇기 (Catmull-Rom → 3차 베지어) */
  function smooth(pts) {
    let d = "M" + f(pts[0][0]) + " " + f(pts[0][1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += "C" + f(c1x) + " " + f(c1y) + " " + f(c2x) + " " + f(c2y) + " " + f(p2[0]) + " " + f(p2[1]);
    }
    return d;
  }

  /* 기류 경로 (3차 베지어) — 조음점에서 입 밖 / 코 밖으로 */
  const FLOW = {
    bilabial: [[284, 84], [296, 85], [312, 87], [338, 89]],
    alveolar: [[250, 73], [262, 80], [278, 85], [338, 89]],
    fric: [[246, 77], [260, 82], [278, 86], [338, 89]],
    palatal: [[210, 69], [238, 77], [276, 85], [338, 89]],
    velar: [[152, 71], [192, 83], [250, 88], [338, 89]],
    glottal: [[142, 162], [147, 128], [186, 98], [338, 87]],
    nasal: [[142, 160], [150, 116], [176, 58], [246, 44], [330, 48]]
  };

  function bez(p, t) {
    const u = 1 - t;
    const n = p.length - 1;
    if (n === 3) {
      return [
        u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0],
        u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1]
      ];
    }
    /* 점이 4개가 아니면(코 길) 구간별로 이어 붙인다 */
    const segs = n;
    const k = Math.min(segs - 1, Math.floor(t * segs));
    const lt = t * segs - k;
    const q = [p[k], p[k] || p[k], p[k + 1] || p[k], p[k + 2] || p[k + 1] || p[k]];
    return bez([p[k], q[1], q[2], q[3]], lt);
  }

  /* 화살표 — 경로 끝의 접선에 맞춰 붙인다 */
  function arrowD(p) {
    const a = bez(p, 0.86), b = bez(p, 1);
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const L = 8.5, W = 4.4;
    const c = Math.cos(ang), s = Math.sin(ang);
    return "M" + f(b[0]) + " " + f(b[1]) +
      "L" + f(b[0] - L * c + W * s) + " " + f(b[1] - L * s - W * c) +
      "L" + f(b[0] - L * c - W * s) + " " + f(b[1] - L * s + W * c) + "Z";
  }

  /* 이빨 하나 — 위니는 아래로, 아랫니는 위로 뾰족하게 */
  function tooth(x, w, root, tip, up) {
    if (up) {
      return "M" + f(x) + " " + f(root) + "L" + f(x + w) + " " + f(root) +
        "L" + f(x + w) + " " + f(tip + 2.2) + "Q" + f(x + w / 2) + " " + f(tip - 1.6) + " " + f(x) + " " + f(tip + 2.2) + "Z";
    }
    return "M" + f(x) + " " + f(root) + "L" + f(x + w) + " " + f(root) +
      "L" + f(x + w) + " " + f(tip - 2.2) + "Q" + f(x + w / 2) + " " + f(tip + 1.6) + " " + f(x) + " " + f(tip - 2.2) + "Z";
  }

  /* ═══════════════ 6. 무대(mount) ═══════════════ */

  let rig = null;

  function mount(host) {
    if (rig && rig.host === host) return rig;
    host.innerHTML = "";

    const svg = el("svg", {
      viewBox: "-6 -2 348 206", class: "mouth-svg", role: "img",
      "aria-label": "Side view of the mouth — nasal cavity, palate, tongue, lips, soft palate and vocal folds"
    }, host);

    const defs = el("defs", null, svg);
    const glowF = el("filter", { id: "articGlow", x: "-70%", y: "-70%", width: "240%", height: "240%" }, defs);
    el("feGaussianBlur", { stdDeviation: "3.2" }, glowF);
    const softF = el("filter", { id: "articSoft", x: "-50%", y: "-50%", width: "200%", height: "200%" }, defs);
    el("feGaussianBlur", { stdDeviation: "1.5" }, softF);
    const tg = el("linearGradient", { id: "articTongue", x1: "0", y1: "0", x2: "0", y2: "1" }, defs);
    el("stop", { offset: "0", "stop-color": "#F5D033", "stop-opacity": ".42" }, tg);
    el("stop", { offset: "1", "stop-color": "#F5D033", "stop-opacity": ".18" }, tg);
    const lg = el("linearGradient", { id: "articLip", x1: "0", y1: "0", x2: "1", y2: "0" }, defs);
    el("stop", { offset: "0", "stop-color": "#D9876B", "stop-opacity": ".72" }, lg);
    el("stop", { offset: "1", "stop-color": "#C4705A", "stop-opacity": ".9" }, lg);

    /* ── 1. 살덩이 + 공기 길 (공기를 도려낸 단면) ── */
    const HEAD = "M150 -6 C200 -10, 244 -6, 262 6 C274 14, 281 24, 280 34 " +
      "C279 38, 276 40, 272 43 C278 47, 288 51, 297 55 " +
      "C304 58, 305 64, 297 67 C293 69, 291 73, 293 78 " +
      "C295 82, 297 85, 296 89 " +
      "C295 89, 292 90, 289 90 C293 92, 296 96, 296 101 " +
      "C296 105, 292 108, 289 111 C292 114, 293 118, 290 122 " +
      "C284 129, 270 135, 254 139 C240 144, 232 155, 229 169 " +
      "L228 206 L62 206 C58 160, 58 110, 66 70 C74 30, 100 2, 150 -6 Z";
    const AIRWAY = "M296 54 C288 43, 270 34, 250 31 C220 28, 192 29, 174 35 " +
      "C164 39, 158 46, 156 54 C152 64, 148 80, 145 96 " +
      "C142 118, 139 138, 138 154 C137 159, 140 162, 145 163 " +
      "L155 162 C158 152, 161 144, 163 138 " +
      "C166 136, 184 144, 205 143 C226 142, 244 136, 258 128 " +
      "C272 124, 284 114, 289 102 C290 97, 291 93, 291 89 " +
      "C289 85, 285 82, 281 79 L277 74 " +
      "C274 70, 268 67, 258 65 C236 62, 208 60, 186 59 " +
      "C176 58, 168 57, 163 56 L160 50 " +
      "C182 51, 212 53, 242 55 C262 57, 278 56, 290 56 Z";

    const faceG = el("g", { class: "m-face-g" }, svg);
    /* 공기 길 색 — 살덩이에서 도려낸 자리 */
    el("path", { class: "m-air", d: AIRWAY }, faceG);
    /* 살덩이 (공기 길은 evenodd 로 비운다) */
    el("path", { class: "m-tissue", d: HEAD + " " + AIRWAY, "fill-rule": "evenodd" }, faceG);
    el("path", { class: "m-nostril", d: "M291 58 C287 60, 286 63, 288 66" }, faceG);

    /* ── 2. 코안 주름 ── */
    const nasalG = el("g", { class: "m-nasal-g" }, svg);
    ["M266 36 C262 42, 261 49, 262 55",
      "M244 33 C238 40, 237 48, 238 54",
      "M220 31 C214 38, 213 46, 214 52"].forEach(function (d) {
      el("path", { class: "m-concha", d: d }, nasalG);
    });

    /* ── 3. 위턱뼈: 경구개 · 윗잇몸 · 윗니 ── */
    const upG = el("g", { class: "m-upper" }, svg);
    el("path", {
      class: "m-palate",
      d: "M160 50 C182 51, 212 53, 242 55 C258 56, 267 59, 271 64 " +
        "C273 67, 272 71, 269 73 C268 68, 264 65, 258 63 " +
        "C238 60, 210 60, 186 59 C176 58, 168 57, 163 56 Z"
    }, upG);
    el("path", { class: "m-palate-in", d: "M168 54 C198 55, 232 57, 258 61" }, upG);
    el("path", { class: "m-ridge", d: "M236 60 C246 57, 258 61, 268 68" }, upG);
    const teethUp = el("g", { class: "m-teeth m-teeth--up" }, upG);
    [[248, 79], [257, 80], [266, 77]].forEach(function (t) {
      el("path", { d: tooth(t[0], 8.8, 66, t[1], false) }, teethUp);
    });

    /* ── 4. 여린입천장(연구개) + 목젖 ── */
    const velumG = el("g", { class: "m-velum" }, svg);
    el("path", {
      class: "m-velum-body",
      d: "M165 49 C152 50, 143 56, 139 64 C135 72, 134 80, 135 86 " +
        "C136 90, 140 90, 141 85 C142 77, 145 69, 149 63 " +
        "C153 56, 158 53, 165 53 Z"
    }, velumG);

    /* ── 5. 아래턱뼈 · 아랫니 ── */
    const jawG = el("g", { class: "m-jaw" }, svg);
    el("path", {
      class: "m-mandible",
      d: "M277 92 C284 97, 287 105, 283 113 C275 125, 257 133, 235 139 " +
        "C211 145, 186 149, 165 150 C149 151, 135 148, 124 141 " +
        "C113 135, 106 126, 104 118 L116 115 " +
        "C118 123, 124 130, 134 136 C147 143, 161 146, 175 146 " +
        "C197 144, 220 140, 240 134 C254 130, 263 124, 266 116 " +
        "C269 109, 270 100, 268 96 Z"
    }, jawG);
    const teethLow = el("g", { class: "m-teeth m-teeth--low" }, jawG);
    [[252, 89], [262, 88], [271, 89]].forEach(function (t) {
      el("path", { d: tooth(t[0], 9, 99, t[1], true) }, teethLow);
    });

    /* ── 6. 혀 ── */
    const tongue = el("path", { class: "m-tongue" }, svg);

    /* ── 7. 입술 ── */
    const lipUpG = el("g", { class: "m-lip-up" }, svg);
    el("path", {
      class: "m-lip",
      d: "M270 71 C279 71, 287 73, 292 77 C295 80, 296 84, 294 86 " +
        "C291 88, 286 88, 282 87 C277 86, 272 85, 270 84 Z"
    }, lipUpG);
    const lipLowG = el("g", { class: "m-lip-low" }, jawG);
    el("path", {
      class: "m-lip",
      d: "M270 90 C276 90, 283 90, 288 91 C292 92, 295 95, 294 99 " +
        "C292 102, 286 103, 281 102 C276 101, 271 98, 270 95 Z"
    }, lipLowG);

    /* ── 8. 후두: 후두 덮개 · 갑상연골 · 성대 · 기관 ── */
    const larynxG = el("g", { class: "m-larynx" }, svg);
    el("path", { class: "m-epiglottis", d: "M150 112 C160 118, 165 132, 159 147 C152 138, 148 124, 150 112 Z" }, larynxG);
    el("path", {
      class: "m-thyroid",
      d: "M136 146 C133 149, 132 155, 132 162 C132 170, 133 176, 136 180 " +
        "L158 180 C160 175, 160 168, 159 160 C158 154, 156 149, 154 146 Z"
    }, larynxG);
    const foldsG = el("g", { class: "m-folds" }, larynxG);
    const foldBack = el("path", { class: "m-fold" }, foldsG);
    const foldFront = el("path", { class: "m-fold" }, foldsG);
    const vibRing = el("circle", { class: "m-vibr", cx: 146, cy: 163, r: 9, opacity: 0 }, foldsG);
    el("path", { class: "m-trachea", d: "M133 181 L130 204" }, larynxG);
    el("path", { class: "m-trachea", d: "M158 180 L161 204" }, larynxG);
    el("path", { class: "m-trachea m-trachea--ring", d: "M131 191 L160 191" }, larynxG);
    el("path", { class: "m-trachea m-trachea--ring", d: "M131 198 L161 198" }, larynxG);

    /* ── 10. 입 모양(정면) ── */
    const lipV = el("g", { class: "m-lipview" }, svg);
    el("rect", { x: 3, y: 4, width: 94, height: 70, rx: 4, class: "m-lipview-box" }, lipV);
    el("text", { x: 50, y: 15, "text-anchor": "middle", class: "m-lipview-label" }, lipV).textContent = "LIPS";
    const lipUpShape = el("path", { class: "m-lips-lip" }, lipV);
    const lipLowShape = el("path", { class: "m-lips-lip" }, lipV);
    const lipOpen = el("path", { class: "m-lips-inner" }, lipV);
    const lipTeeth = el("path", { class: "m-lips-teeth" }, lipV);

    /* ── 11. 기류 점선 · 화살표 · 입자 ── */
    const airG = el("g", { class: "m-airlines" }, svg);
    const lineOral = el("path", { class: "m-airline", d: "M0 0", opacity: 0 }, airG);
    const lineNasal = el("path", { class: "m-airline m-airline--nasal", d: "M0 0", opacity: 0 }, airG);
    const headOral = el("path", { class: "m-airhead", d: "M0 0", opacity: 0 }, airG);
    const headNasal = el("path", { class: "m-airhead m-airhead--nasal", d: "M0 0", opacity: 0 }, airG);

    /* ── 12. 효과: 압력 · 닿은 곳 · 긴장 ── */
    const fxG = el("g", { class: "m-fx" }, svg);
    const pressC = el("circle", { class: "m-press", cx: 220, cy: 88, r: 0 }, fxG);
    const contactC = el("circle", { class: "m-contact", cx: 283, cy: 85, r: 0, filter: "url(#articSoft)" }, fxG);
    const tenseC = el("circle", { class: "m-tense", cx: 283, cy: 85, r: 0, opacity: 0, filter: "url(#articGlow)" }, fxG);
    const tenseG = el("circle", { class: "m-tense m-tense--glot", cx: 142, cy: 163, r: 0, opacity: 0, filter: "url(#articGlow)" }, fxG);

    /* ── 기류 입자 ── */
    const partG = el("g", { class: "m-particles" }, svg);
    const MAXP = 64;
    const parts = [];
    for (let i = 0; i < MAXP; i++) {
      parts.push({ el: el("circle", { r: 0, cx: 0, cy: 0, class: "m-part" }, partG), on: false, t: 0, sp: 0, path: null, jx: 0, jy: 0, r: 1.4 });
    }

    /* ═════ 상태 · 그리기 ═════ */
    const st = { pose: restPose(A.lips, 0), raf: 0, plan: null, cursor: 0, from: null, timers: [], emitAcc: 0, last: 0, start: 0 };
    apply(st.pose, 0);

    function apply(p, now) {
      const deg = p.jaw * JAW_DEG;
      jawG.setAttribute("transform", "rotate(" + f(deg) + "," + A.pivot[0] + "," + A.pivot[1] + ")");
      const ap = APERTURE * p.jaw;
      lipLowG.setAttribute("transform",
        "translate(" + f(p.round * 4) + "," + f(-ap * p.lipClose + p.round * 2) + ")");
      lipUpG.setAttribute("transform",
        "translate(" + f(p.round * 5) + "," + f(p.lipClose * 2.4 + p.round * 1.2) + ")");

      // 여린입천장 — 비음에서 내려간다
      velumG.setAttribute("transform", "rotate(" + f(-30 * p.velum) + "," + A.hinge[0] + "," + A.hinge[1] + ")");

      // 혀 — 윗면 + 둥근 혀끝 + 턱 바닥을 넘지 않는 아랫면
      const under = UNDER.map(function (q) { return rot(q, deg, A.pivot); });
      const surf = p.tongue;
      const tip = surf[surf.length - 1];
      const TH = [17, 16, 14, 10, 7, 5];          // 혀 두께 (뿌리 → 끝)
      function floorY(x) {
        for (let i = 0; i < under.length - 1; i++) {
          const a = under[i], b = under[i + 1];
          if (x <= a[0] && x >= b[0]) {
            const t = (a[0] - x) / Math.max(0.01, a[0] - b[0]);
            return a[1] + (b[1] - a[1]) * t;
          }
        }
        return under[x > under[0][0] ? 0 : under.length - 1][1];
      }
      const bot = surf.map(function (q, i) {
        if (i <= 3) return [q[0], floorY(q[0]) - 0.6];
        if (i === 4) return [q[0], (floorY(q[0]) + q[1] + TH[4]) / 2];
        return [q[0], q[1] + TH[5]];
      });
      let d = smooth(surf);
      d += "C" + f(tip[0] + 3.4) + " " + f(tip[1] + 0.6) + " " + f(bot[5][0] + 3.2) + " " + f(bot[5][1] - 0.8) +
        " " + f(bot[5][0]) + " " + f(bot[5][1]);
      d += smooth(bot.slice(0, 5).reverse()).replace(/^M[-\d. ]*/, "");
      d += "C" + f(surf[0][0] - 8) + " " + f(bot[0][1] - 3) + " " + f(surf[0][0] - 8) + " " + f(surf[0][1] + 6) +
        " " + f(surf[0][0]) + " " + f(surf[0][1]) + "Z";
      tongue.setAttribute("d", d);


      // 성대 — glot 1(열림) ~ 0(닫힘)
      const gap = (1 - p.glot) * 6.5 + 0.8;
      foldBack.setAttribute("d",
        "M133 156 L" + f(146 - gap) + " 160 L" + f(146 - gap) + " 169 L133 172 Z");
      foldFront.setAttribute("d",
        "M159 153 L" + f(147 + gap) + " 159 L" + f(147 + gap) + " 170 L159 168 Z");
      vibRing.setAttribute("r", f(5.5 + Math.sin((now || 0) / 90) * 1.6));
      vibRing.setAttribute("opacity", p.voice > 0.5 ? f(0.1 + 0.16 * Math.abs(Math.sin((now || 0) / 130))) : 0);

      // 닿은 곳 · 압력 · 긴장
      const cx = p.contact[0], cy = p.contact[1];
      contactC.setAttribute("cx", f(cx));
      contactC.setAttribute("cy", f(cy));
      contactC.setAttribute("r", f(2.4 + 3.6 * p.contactAmt));
      contactC.setAttribute("opacity", f(p.contactAmt * 0.95));

      const ch = CHAMBER[p.place || "alveolar"] || CHAMBER.alveolar;
      pressC.setAttribute("cx", f(ch[0]));
      pressC.setAttribute("cy", f(ch[1]));
      pressC.setAttribute("r", f(14 * p.press));
      pressC.setAttribute("opacity", f(p.press * 0.55));

      const tenseA = p.tense * (0.55 + 0.45 * Math.abs(Math.sin((now || 0) / 150)));
      tenseC.setAttribute("cx", f(cx));
      tenseC.setAttribute("cy", f(cy));
      tenseC.setAttribute("r", f(8 + 5 * tenseA));
      tenseC.setAttribute("opacity", f(tenseA * 0.9));
      tenseG.setAttribute("r", f(8 + 5 * tenseA));
      tenseG.setAttribute("opacity", f(tenseA * 0.7));

      // 입 모양(정면) — 둥글기 · 벌어짐 · 펴짐
      drawLips(p, now);

      // 기류 점선 + 화살표
      const place = p.place || "alveolar";
      const oralPath = FLOW[place] || FLOW.alveolar;
      lineOral.setAttribute("d", "M" + oralPath.map(function (q) { return f(q[0]) + " " + f(q[1]); }).join(" L"));
      headOral.setAttribute("d", arrowD(oralPath));
      lineNasal.setAttribute("d", "M" + FLOW.nasal.map(function (q) { return f(q[0]) + " " + f(q[1]); }).join(" L"));
      headNasal.setAttribute("d", arrowD(FLOW.nasal));
      lineOral.setAttribute("opacity", f(p.oral * 0.82));
      headOral.setAttribute("opacity", f(p.oral * 0.95));
      lineNasal.setAttribute("opacity", f(p.nasal * 0.82));
      headNasal.setAttribute("opacity", f(p.nasal * 0.95));
    }

    /* 입술 정면 — 둥글면 좁고 길게, 펴면 넓고 납작하게 */
    function drawLips(p, now) {
      const cx = 50, cy = 41;
      const roundW = 1 - 0.40 * p.round + 0.12 * p.spread;
      const openH = Math.min(1, p.jaw * 1.45) * (1 - 0.9 * p.lipClose) * (1 - 0.2 * p.spread);
      const w = 24 * roundW + 1;
      const up = 5.2 + 3.0 * (1 - openH);      // 윗입술 두께
      const lo = 6.4 + 3.6 * (1 - openH);      // 아랫입술 두께
      const gap = 0.5 + 8.5 * openH;           // 벌어진 틈
      const bow = 1.7 + 1.3 * (1 - p.spread);

      const upTop = cy - gap / 2 - up;
      const loBot = cy + gap / 2 + lo;

      lipUpShape.setAttribute("d",
        "M" + f(cx - w) + " " + f(cy - gap / 2) +
        "C" + f(cx - w * 0.96) + " " + f(upTop) + " " + f(cx - w * 0.56) + " " + f(upTop - 1.4) + " " + f(cx - w * 0.2) + " " + f(upTop + 0.6) +
        "C" + f(cx - w * 0.1) + " " + f(upTop + bow) + " " + f(cx + w * 0.1) + " " + f(upTop + bow) + " " + f(cx + w * 0.2) + " " + f(upTop + 0.6) +
        "C" + f(cx + w * 0.56) + " " + f(upTop - 1.4) + " " + f(cx + w * 0.96) + " " + f(upTop) + " " + f(cx + w) + " " + f(cy - gap / 2) +
        "C" + f(cx + w * 0.55) + " " + f(cy - gap / 2 + 1.6) + " " + f(cx + w * 0.2) + " " + f(cy - gap / 2 - 1.2) + " " + f(cx) + " " + f(cy - gap / 2 - 1.2) +
        "C" + f(cx - w * 0.2) + " " + f(cy - gap / 2 - 1.2) + " " + f(cx - w * 0.55) + " " + f(cy - gap / 2 + 1.6) + " " + f(cx - w) + " " + f(cy - gap / 2) + "Z");

      lipLowShape.setAttribute("d",
        "M" + f(cx - w) + " " + f(cy + gap / 2) +
        "C" + f(cx - w * 0.6) + " " + f(cy + gap / 2 + 1.2) + " " + f(cx - w * 0.2) + " " + f(cy + gap / 2 + 1.6) + " " + f(cx) + " " + f(cy + gap / 2 + 1.6) +
        "C" + f(cx + w * 0.2) + " " + f(cy + gap / 2 + 1.6) + " " + f(cx + w * 0.6) + " " + f(cy + gap / 2 + 1.2) + " " + f(cx + w) + " " + f(cy + gap / 2) +
        "C" + f(cx + w * 0.95) + " " + f(loBot) + " " + f(cx + w * 0.5) + " " + f(loBot + 1.6) + " " + f(cx) + " " + f(loBot + 1.2) +
        "C" + f(cx - w * 0.5) + " " + f(loBot + 1.6) + " " + f(cx - w * 0.95) + " " + f(loBot) + " " + f(cx - w) + " " + f(cy + gap / 2) + "Z");

      lipOpen.setAttribute("d",
        "M" + f(cx - w * 0.96) + " " + f(cy - gap / 2) +
        "C" + f(cx - w * 0.5) + " " + f(cy - gap / 2 - 1) + " " + f(cx + w * 0.5) + " " + f(cy - gap / 2 - 1) + " " + f(cx + w * 0.96) + " " + f(cy - gap / 2) +
        "C" + f(cx + w * 0.5) + " " + f(cy + gap / 2 + 1) + " " + f(cx - w * 0.5) + " " + f(cy + gap / 2 + 1) + " " + f(cx - w * 0.96) + " " + f(cy + gap / 2) + "Z");

      /* 이가 보이는 만큼 (입이 벌어지면 흰 띠) */
      const tw = w * 0.72, th = Math.min(5.5, gap * 0.55);
      lipTeeth.setAttribute("d", gap > 1.6
        ? "M" + f(cx - tw) + " " + f(cy - gap / 2 + 0.4) + "L" + f(cx + tw) + " " + f(cy - gap / 2 + 0.4) +
          "L" + f(cx + tw) + " " + f(cy - gap / 2 + th) + "L" + f(cx - tw) + " " + f(cy - gap / 2 + th) + "Z"
        : "M0 0");
      lipTeeth.setAttribute("opacity", gap > 1.6 ? "0.9" : "0");
    }

    /* ── 기류 입자 ── */
    function spawn(kind, pose) {
      let slot = null;
      for (let i = 0; i < parts.length; i++) if (!parts[i].on) { slot = parts[i]; break; }
      if (!slot) return;
      slot.on = true;
      slot.t = 0;
      slot.path = kind === "nasal" ? FLOW.nasal
        : kind === "glottal" ? FLOW.glottal
          : (FLOW[pose.place || "alveolar"] || FLOW.alveolar);
      slot.sp = (kind === "nasal" ? 0.5 : 0.85) + Math.random() * 0.5;
      slot.r = 1.5 + Math.random() * 1.7;
      slot.jx = (Math.random() - 0.5) * 5;
      slot.jy = (Math.random() - 0.5) * 5;
      slot.nasal = kind === "nasal";
      slot.el.setAttribute("class", kind === "nasal" ? "m-part m-part--nasal" : "m-part");
    }

    function stepParticles(dt) {
      for (let i = 0; i < parts.length; i++) {
        const q = parts[i];
        if (!q.on) continue;
        q.t += dt * q.sp * 1.6;
        if (q.t >= 1) { q.on = false; q.el.setAttribute("r", 0); continue; }
        const pt = bez(q.path, q.t);
        q.el.setAttribute("cx", f(pt[0] + q.jx * (0.3 + q.t)));
        q.el.setAttribute("cy", f(pt[1] + q.jy * (0.3 + q.t)));
        q.el.setAttribute("r", f(q.r * (0.5 + 0.8 * Math.sin(Math.PI * q.t))));
        q.el.setAttribute("opacity", f(Math.min(1, Math.sin(Math.PI * q.t) * 1.6) * 0.85));
      }
    }

    function resetParticles() {
      parts.forEach(function (q) { q.on = false; q.el.setAttribute("r", 0); });
    }

    /* ── 재생 ── */
    function stop() {
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = 0;
      st.plan = null;
      st.timers.forEach(clearTimeout);
      st.timers = [];
      resetParticles();
    }

    function easeInOut(u) { return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; }

    function run(plan, opts) {
      st.plan = plan;
      st.cursor = -1;
      st.last = performance.now();
      let total = 0;
      plan.forEach(function (s) { total += s.dur; });

      function frame(now) {
        if (!st.plan) return;
        let t = now - st.start;
        if (t < 0) t = 0;

        let acc = 0, idx = -1, local = 0;
        for (let i = 0; i < plan.length; i++) {
          if (t < acc + plan[i].dur || i === plan.length - 1) { idx = i; local = (t - acc) / plan[i].dur; break; }
          acc += plan[i].dur;
        }
        if (idx < 0) idx = 0;
        const seg = plan[idx];

        if (idx !== st.cursor) {
          st.cursor = idx;
          st.from = lerpPose(st.pose, st.pose, 0);
          if (seg.cap && opts.onCaption) opts.onCaption(seg.cap);
          if (seg.burst) for (let k = 0; k < 26; k++) spawn("oral", seg.to);
          st.emitAcc = 0;
        }
        const e = easeInOut(Math.min(1, local));
        st.pose = lerpPose(st.from, seg.to, e);

        const kindAir = seg.air || (seg.to.nasal > 0.3 ? "nasal" : null);
        if (kindAir && kindAir !== "voice") {
          const rate = kindAir === "nasal" ? 34 : 90;
          st.emitAcc += (now - st.last) / 1000 * rate * (kindAir === "stream" ? 1.5 : 1);
          while (st.emitAcc >= 1) { spawn(kindAir, seg.to); st.emitAcc -= 1; }
        } else st.emitAcc = 0;
        stepParticles(Math.min(0.05, (now - st.last) / 1000));
        st.last = now;

        apply(st.pose, now);

        if (t >= total) {
          st.plan = null; st.raf = 0; apply(st.pose, now); resetParticles();
          if (opts.onEnd) opts.onEnd();
          return;
        }
        st.raf = requestAnimationFrame(frame);
      }

      st.start = performance.now();
      apply(st.pose, st.start);
      st.raf = requestAnimationFrame(frame);
    }

    function plan2segs(segs, speed) {
      return segs.map(function (s) {
        return { to: s.to, dur: s.dur * speed, cap: s.cap, air: s.air, burst: s.burst, snd: s.snd };
      });
    }

    function schedule(plan, speed, opts) {
      let at = 0, soundAt = -1;
      plan.forEach(function (s) { if (s.snd && soundAt < 0) soundAt = at; at += s.dur; });
      if (soundAt < 0) soundAt = 0;
      if (opts.onSound) {
        if (REDUCED) opts.onSound();
        else st.timers.push(setTimeout(opts.onSound, Math.max(0, soundAt)));
      }
      return { total: at, soundAt: soundAt };
    }

    function start(glyph, opts) {
      opts = opts || {};
      const kind = opts.kind || "cho";
      let segs;
      if (VOWEL[glyph]) segs = vowelTimeline(VOWEL[glyph], { mute: opts.mute });
      else segs = consTimeline(glyph, kind);
      if (!VOWEL[glyph] && segs.length) {
        const ph = PH[glyph];
        const pl = ph ? ((glyph === "ㅇ" && kind === "jong") ? "velar" : ph.place) : null;
        segs.forEach(function (s) { s.to.place = pl; });
      }
      if (!segs.length) return;
      stop();
      const speed = opts.slow ? 1.9 : 1;
      const plan = plan2segs(segs, speed);
      schedule(plan, speed, opts);

      if (REDUCED) {
        const hold = plan[Math.min(plan.length - 2, 2)] || plan[0];
        st.pose = lerpPose(hold.to, hold.to, 0);
        apply(st.pose, 0);
        if (opts.onCaption && hold.cap) opts.onCaption(hold.cap);
        if (opts.onEnd) opts.onEnd();
        return;
      }
      run(plan, opts);
    }

    function sequence(glyphs, opts) {
      opts = opts || {};
      stop();
      let segs = [];
      glyphs.forEach(function (g, i) {
        const kindI = opts.kinds ? opts.kinds[i] : (i === 0 ? "cho" : "jung");
        const part = VOWEL[g] ? vowelTimeline(VOWEL[g], { mute: true }) : consTimeline(g, kindI);
        if (!VOWEL[g] && part.length) {
          const ph = PH[g];
          const pl = ph ? ((g === "ㅇ" && kindI === "jong") ? "velar" : ph.place) : null;
          part.forEach(function (s) { s.to.place = pl; });
        }
        if (i > 0) part.forEach(function (s) { s.snd = false; });
        segs = segs.concat(part);
      });
      if (!segs.length) return;
      const speed = opts.slow ? 1.9 : 1;
      const plan = plan2segs(segs, speed);
      st.pose = restPose(A.lips, 0);
      apply(st.pose, 0);
      schedule(plan, speed, opts);

      if (REDUCED) {
        const hold = plan[Math.min(plan.length - 2, 2)] || plan[0];
        st.pose = lerpPose(hold.to, hold.to, 0);
        apply(st.pose, 0);
        if (opts.onCaption && hold.cap) opts.onCaption(hold.cap);
        if (opts.onEnd) opts.onEnd();
        return;
      }
      run(plan, opts);
    }

    /* 자모 하나의 '대표 자세' — 애니메이션이 끝난 뒤 여기에 머문다 */
    function targetPose(glyph, opts) {
      opts = opts || {};
      if (VOWEL[glyph]) {
        const v = VOWEL[glyph];
        const peak = vowelSurface(v.hi, v.bk).reduce(function (a, b) { return b[1] < a[1] ? b : a; });
        return makePose({
          hi: v.hi, bk: v.bk, jaw: v.jaw, round: num(v.round, 0), spread: num(v.spread, 0),
          velum: 0.06, glot: 0.12, voice: 1,
          contact: [peak[0], peak[1] - 3], contactAmt: v.hi > 0.6 ? 0.45 : 0, zone: v.bk > 0.55 ? 4 : 3
        });
      }
      const p = PH[glyph];
      if (!p) return restPose(A.lips, 0);
      const info = PLACE_INFO[p.place];
      const isNasal = glyph === "ㅇ" ? opts.kind === "jong" : p.manner === "nasal";
      /* 멈춰 선 자세에서도 그 소리의 기류는 보이게 — 비음은 코로, 마찰음은 틈으로, ㅎ은 목청에서 */
      const airOral = p.manner === "fricative" || p.manner === "affricate" ? 0.62
        : p.manner === "glottal" ? 0.62 : 0;
      return makePose({
        place: p.place, jaw: p.place === "bilabial" ? 0.1 : 0.14,
        lipClose: p.place === "bilabial" ? 1 : 0,
        velum: isNasal ? 1 : 0.08,
        glot: (p.manner === "stop" || p.manner === "affricate") ? 0.15 : 0.9,
        voice: (p.manner === "nasal" || p.manner === "liquid") ? 1 : 0,
        tense: p.tense || 0,
        nasal: isNasal ? 0.68 : 0,
        oral: airOral,
        contact: info.contact, contactAmt: 1, zone: info.zone
      });
    }

    function show(glyph, opts) {
      opts = opts || {};
      const target = targetPose(glyph, opts);
      stop();
      st.pose = target;
      apply(st.pose, 0);
    }

    /* 애니메이션이 끝난 뒤 그 소리의 특징 자세로 부드럽게 옮겨 간다 */
    function settleTo(glyph, opts) {
      const target = targetPose(glyph, opts);
      stop();
      if (REDUCED) { st.pose = target; apply(st.pose, 0); return; }
      st.pose = lerpPose(st.pose, st.pose, 0);
      run([{ to: target, dur: 260 }], {});
    }

    rig = {
      host: host, svg: svg,
      start: start, sequence: sequence, show: show, settleTo: settleTo, stop: stop, apply: apply
    };
    return rig;
  }

  /* ═══════════════ 7. 바깥에 내놓는 API ═══════════════ */
  window.HBArtic = {
    zones: ZONES,
    mount: mount,
    start: function (glyph, opts) { if (rig) rig.start(glyph, opts); },
    sequence: function (glyphs, opts) { if (rig) rig.sequence(glyphs, opts); },
    show: function (glyph, opts) { if (rig) rig.show(glyph, opts); },
    settleTo: function (glyph, opts) { if (rig) rig.settleTo(glyph, opts); },
    stop: function () { if (rig) rig.stop(); },
    zoneOf: function (glyph, kind) {
      if (VOWEL[glyph]) return VOWEL[glyph].bk > 0.55 ? 4 : 3;
      const p = PH[glyph];
      if (!p) return 0;
      const place = (glyph === "ㅇ" && kind === "jong") ? "velar" : p.place;
      return PLACE_INFO[place] ? PLACE_INFO[place].zone : 0;
    }
  };
})();
