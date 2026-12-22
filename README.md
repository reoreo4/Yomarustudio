# YomaruStudio · Seoul Survival Korean — audio companion & web apps

Listening pages and web apps that the QR codes in the books point to.

- **Main (Vol. 1):** https://reoreo4.github.io/Yomarustudio/
- **Vol. 1 chapters:** https://reoreo4.github.io/Yomarustudio/v1/ch01/ … `/v1/ch10/`
- **Vol. 1 audio:** `/audio/chNN/chNN-s01.mp3` (sentence), `-q01.mp3` (staff question + model answer), `-d01.mp3` (dictation)
- **Book 0 (Seoul Survival Hangul) audio:** https://reoreo4.github.io/Yomarustudio/pre/ → `/pre/ch01/` … `/pre/ch10/`
- **Book 0 web app — Sound & Reading Basics:** https://reoreo4.github.io/Yomarustudio/basics/ (`?ch=1…10` opens that lesson)
- **Seoul Survival Grammar audio (22 tracks):** https://reoreo4.github.io/Yomarustudio/grammar/ — the LISTEN · QR blocks in the grammar book open `#intro`, `#ch01` … `#ch16`, `#dlg1` … `#dlg4`, `#top50`

The class app (「요마루 한글 학습 웹앱」) is not published from this repository. It is
served from a separate private deployment behind a server-side access gate, because its
student access codes must never be readable from page source. It is no longer at
`/app/` here.

## What is in the repo

| Path | Contents |
|---|---|
| `index.html` | Vol. 1 chapter list and how-to-listen |
| `v1`, `v2`, `v3` | One page per chapter for each volume (Vol. 2 and 3 use their own `audio-v2/`, `audio-v3/` folders) |
| `audio/chNN/*.mp3` | Vol. 1: 163 tracks, 64 kbps mono 24 kHz |
| `assets/style.css`, `assets/player.js` | Player and design (no external libraries, no ads, no tracking) |
| `pre/index.html`, `pre/ch01…ch10/index.html` | Book 0 lesson pages: sounds, words, same-or-different pairs, dictation (relative audio paths, no JS) |
| `pre/chNN/*.mp3` | Book 0: 318 tracks — `sNN-` sound, `wNN-` word, `pNN-` pair, `dNN-` dictation |
| `basics/` | 「한글 기초 발음 연습실」 — Book 0 web app: lessons by chapter, syllable builder, articulation side view. Audio is a base64 sprite loaded per consonant group (`audio/s-syl-*.js`) |
| `grammar/` | Seoul Survival Grammar (Dr. Wiscon) audio hub: `index.html`, `grammar.css`, `grammar.js`, `audio/*.mp3` (22 tracks, Deep Teal `#0D6E73`). Deep links: `#intro`, `#ch01`…`#ch16`, `#dlg1`…`#dlg4`, `#top50` |

## Audio structure

- Learner sentence: normal speed → 0.8 s pause → slow (`--rate=-22%`)
- Staff question: staff voice (`ko-KR-InJoonNeural`) → 0.9 s pause → model answer (`ko-KR-SunHiNeural`)
- Dictation: normal → 3 s → normal → 3 s → slow

Page speed toggle (1.0× / 0.8×) changes playback rate in the browser; the files themselves always contain both speeds.

## Rebuilding

- Vol. 1: sources live outside this repo (`work/audio-build/`): `parse_outline.py` → `data.json` → `generate_audio.py` → `build_site.py`.
- Book 0: `work/hangul-basics-book/build/` — `links.py` holds every URL printed in the book, `build_site.py` writes `pre/`, `build_book.py` writes the PDF. If the book's QR paths ever change, change `links.py` first.
- Book 0 app: `work/hangul-basics-app/` → copied to `basics/`.
- Grammar audio: `work/grammar-book/audio-build/` — `tracks.py` (texts + metadata) → `generate.py` (edge-tts SunHi/InJoon + ffmpeg → `grammar/audio/`) → `build_hub.py` (writes `grammar/index.html`). QR URLs are built by `qrsvg.py`; the book (`work/grammar-book/full/src/build.py`, `QR_PAGES`) embeds them.
- Class app: not deployed from this repository. Source `work/hangul-builder/` → private deployment (`work/yomaru-hangul-app-private/`), gated server-side by Cloudflare Pages Functions (`functions/_middleware.js`, access code in the `ACCESS_CODE` environment variable). Nothing in this repo should contain the class app or its access codes.

© YomaruStudio. Audio is for use with the books.

## Deploying changes

GitHub Pages serves this repository from **`main`**, folder **`/`** (Settings → Pages). Pushing to
`main` publishes; the Pages build takes about 30 seconds.

    git push origin main

The `gh-pages` branch is an older copy and is no longer used.
