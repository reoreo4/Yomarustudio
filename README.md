# YomaruStudio · Seoul Survival Korean — audio companion

Listening pages that the QR codes in *Seoul Survival Korean Vol. 1 (먹고 마시기)* point to.

- **Main:** https://reoreo4.github.io/Yomarustudio/
- **Chapters:** https://reoreo4.github.io/Yomarustudio/v1/ch01/ … `/v1/ch10/`
- **Audio files:** `/audio/chNN/chNN-s01.mp3` (sentence), `-q01.mp3` (staff question + model answer), `-d01.mp3` (dictation)

## What is in the repo

| Path | Contents |
|---|---|
| `index.html` | Chapter list and how-to-listen |
| `v1/ch01…ch10/index.html` | One page per chapter: 9 key phrases, staff questions, 4 dictation tracks, show card, note |
| `audio/chNN/*.mp3` | 163 tracks, 64 kbps mono 24 kHz |
| `assets/style.css`, `assets/player.js` | Player and design (no external libraries, no ads, no tracking) |

## Audio structure

- Learner sentence: normal speed → 0.8 s pause → slow (`--rate=-22%`)
- Staff question: staff voice (`ko-KR-InJoonNeural`) → 0.9 s pause → model answer (`ko-KR-SunHiNeural`)
- Dictation: normal → 3 s → normal → 3 s → slow

Page speed toggle (1.0× / 0.8×) changes playback rate in the browser; the files themselves always contain both speeds.

## Rebuilding

Sources live outside this repo (`work/audio-build/`): `parse_outline.py` → `data.json` → `generate_audio.py` → `build_site.py`.

© YomaruStudio. Audio is for use with the book.

## Deploying changes

GitHub Pages is published from the **`gh-pages`** branch (it was auto-enabled when that branch
was first pushed; the API could not enable it because the connection lacks the Pages permission).

    git push origin main            # keep the source history
    git push -f origin main:gh-pages   # publish

If you prefer the usual `main` + `/ (root)` source, enable it once in
**Settings → Pages** and stop pushing `gh-pages`; the content is identical.
