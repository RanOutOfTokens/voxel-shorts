---
name: voxel-shorts
description: Code-only pipeline for 9:16 60 fps narrated 3D animated Shorts in the "voxel diorama" look by RanOutOfTokens. The subject (a building, a machine, a ship, a landscape or a map) is built out of real 3D voxels (half-metre cubes) in code and stands on a floating cut block of ground or sea, lit by a warm sun under a bright sky, with soft shadows and corner shading; ONE continuous camera moves through the story; things are built layer by layer, collapse into loose cubes and rise again, open up in a section to show the inside, and swap between a map and a close-up with a voxel ring wipe. Captions are two words at a time in Inter Tight 800 (sentence case), the stressed word in one orange accent colour, lifted off the busy picture by a soft dark cloud instead of a stroke. Three working example films: Hagia Sophia (architecture), the Panama Canal (map + water) and Titanic (a ship cut open, flooding and breaking). Use when someone asks for a voxel short, a 3D animated short made in code, a "Minecraft-style but premium" history or how-it-works short, a 3D Short for free with Antigravity / Claude Code / Codex, or hands over a short voice-over about a building, an event, a machine or a place and asks for this look. No image generation, no 3D software, no downloads: Three.js (bundled) in a browser, rendered with headless Chrome + ffmpeg.
---

# voxel-shorts

A vertical film in one take, as long as its voice-over (a Short: up to about 60 seconds). The world is made of **voxels**: every building, wall, ship, hill and wave
is a stack of 0.5 m cubes placed by code, drawn as real 3D cubes at full resolution, lit by a sun, casting shadows,
with darker corners where cubes meet. The subject stands on a **floating block** cut out of the ground or the sea,
whose cut sides show soil layers or water. One camera moves without a cut from the first word to the last picture.

`template/` is a whole working film, **"The Dome That Fell"** (Hagia Sophia, 21 s): open `template/index.html` and
press Space. `examples/` holds two more films that run on the same engine (each opens straight away: `examples/<name>/index.html`): **panama-canal** (a voxel map of the
isthmus that swaps to a lock staircase where a ship climbs 26 m) and **titanic** (the ship cut open along its length,
compartments flooding one by one, the break). `reference/examples-sheet.jpg` shows five moments of each: look at it
first. This skill works with any coding agent that reads files and runs commands (Claude Code, Codex, Antigravity…).

## Start here: no questions about the film, just build

The person only has to say something like "let's make a voxel short". Do not ask them anything about the film's
content: you plan it all from their voice-over. Keep every message short and friendly: they may never have used a
coding agent before.

1. **Check the computer first, quietly.** Look for Node.js 18+, Chrome/Edge/Chromium, ffmpeg, Python 3 with numpy and
   scipy, and (for word timings) faster-whisper. Tell them in one line what is there and what is missing; with their
   OK, install what is missing (and run `npm install` in the film folder). Do this before anything creative, so the
   film never stops halfway for a missing tool.
2. **The voice-over: theirs.** If they have not given it yet, ask for it once: "Please drop your voice-over in the
   folder as a .wav or .mp3, about 60 seconds (the usual Short length)." Add this warning in plain words: a 3D film
   costs a lot of tokens. In one Antigravity test (Gemini, high effort), two films of about 20 seconds each used up
   almost a whole weekly limit (100% → 2%). So on a free plan a 60-second film may not finish: start with 15–20
   seconds there. If they have no voice-over yet, offer to write a script (one subject, one surprising fact, a few
   beats, a last line that lands on the last picture, about 2.5 spoken words per second, numbers written the way
   they are spoken) that they record themselves or send to a voice tool of their choice. Never make the voice
   yourself, and wait for their file.
3. **Then build it, without asking.** From the voice-over, decide everything yourself: what is built in voxels (a
   building, a machine, a ship, a place on a map), what is on screen for each sentence, and the last picture. Check
   every fact you will show (dates, numbers, names) and write them at the top of `film.js`. Do not ask them to
   approve a plan. Check your own work with stills (see *Checking*) against the rules below and fix what breaks them
   as you go; do not stop to show them stills. Build the whole film.
4. **Watch it together, before any render.** When the whole film plays, ask them to open `index.html` in Chrome or
   Edge (Space = play, arrows = step) and tell you what to change, in plain words. Fix by editing the code.
   **Render only when they say it is ready.**

If the voice file is already in the first message, skip straight to the install check and the build.

## Requirements
- **Node.js 18+** and, in the film folder, `npm install` (installs `puppeteer-core`, the only download).
- **Chrome, Edge or Chromium** (set `CHROME` to its path if it is somewhere unusual). A graphics card helps but is not
  required: the example frames take 8–30 ms each on a mid-range GPU.
- **ffmpeg** on the PATH (render only).
- **Python 3** with `numpy` and `scipy` (sound): `pip install numpy scipy`.
- Word timings: `pip install faster-whisper` (free, local; its speech model downloads once on first use), or any
  tool that gives word timestamps (write them into `words.js` in the same shape).

## The rules of this look (each one came from a review note)

1. **The 3D is made of voxels, not filtered.** A pixel look laid over a smooth 3D scene (low resolution, dithering,
   colour reduction, toon bands) read as "a filter on top" and was rejected three times. Here the pixels are in the
   model: cubes in a grid, lit like any 3D object. Never add a screen-space pixel or retro pass.
2. **Half-metre cubes** (`M.VS = 0.5`). One-metre cubes read as a block game; half-metre cubes keep the voxel charm
   and show real detail (40 ribs and 40 windows on a dome, portholes, containers).
3. **Bright day.** A pale blue sky, a warm sun, soft shadows (`core.js`). A dark museum version was "too dark".
4. **A floating cut block.** The subject stands on a slab of ground (soil layers on its cut sides) or sea (a cut block
   of water) above a floor far below that takes its shadow. It reads as a diorama and frames the subject.
5. **Model the inside.** A building is not a solid block: thick outer walls, columns, floors, open halls. Rising
   layer by layer, a solid block looked "empty inside" twice.
6. **Cuts are solid.** Whatever is cut open (a wall being built, a hull, the ground) shows a flat, evenly lit cut
   colour, soil layers below ground: a building rising layer by layer looked "hollow" before that.
7. **One accent colour**, burnt orange `M.PAL.accent`, only on what the voice names: the number in a caption, the
   ribs on "40 ribs", a route on a map, the gash and the bulkhead tops on Titanic. Everything else keeps its own colour.
8. **Captions: two words, Inter Tight 800, as written** (`M.captions`): sentence case, tight, plain words white, the
   stressed word in the accent ("Walls *too short*"). No stroke and no box: a soft dark cloud behind the words and a
   wide + tight shadow keep them clear of the busy voxels (without it the type "mixed into the background"). One
   caption at a time; it leaves before the next one comes (overlapping captions read as a mess). Thick-stroked
   capitals, a pixel font, editorial serif italics, a glass panel and a dialogue box were all tried and dropped.
   Centred on x = 504 at y = 1350 (clear of the Shorts buttons and title).
   **No label or counter in a corner** (a place name and a year/clock top left were removed by note). Labels that
   belong to the picture (an ocean on a map, "+6 m", a compartment number) use `M.label`, same type, same cloud.
9. **Centre the action.** The thing that happens (the dome falling, the ship rising) sits in the middle of the frame,
   not in the top half (a note on the first cut). Aim the camera key at the event, not at the floor below it.
10. **One camera, no cuts.** `M.cameraPath` passes smoothly through keys; moves overlap. A change of scale (a map to a
   close-up) is a voxel ring wipe while the camera keeps moving, never a cut.
11. **Nothing empty, nothing flashes by.** Every frame has the subject in it from its first frame; nothing important
    lives under ~1.5 s; the last picture holds about 3 s.
12. **Sound is designed, not generic, and the end is quiet.** No whooshes or paper swishes. Stone, water, steel, bells,
    mallet ticks, a soft chord bed under the voice (`audio/make_mix.py`). The end is the quietest stretch.
13. **Watch before you render.** Preview in the browser with the sound; render only when the person says so.

## What the film is made of

| File | What it holds |
|---|---|
| `voxel.js` | `M.Vox` (a voxel grid in metres: `set`, `box`, `fill(bounds, test, colour)`), `mesh()` (one geometry, only faces touching air, per-corner AO, each vertex knows its voxel's centre), `list()` (filled voxels as loose cubes), `M.voxMaterial()` (build level, section cut, ring wipe), `M.voxBits()` (instanced loose cubes) |
| `build.js` | the models: what is built, in metres, with a palette `M.C` |
| `film.js` | beats from the words (`M.at('word')`), the story as numbers (`state(t)`), camera keys, captions, overlays, `renderOut(t)` |
| `core.js` | maths, `M.at` (word times), `M.cameraPath`, the palette `M.PAL`, renderer + sun + sky, `M.label`, `M.caption(s)` |
| `post.js` | the lens: AO, depth of field, tone mapping, vignette, grain, the 2D layer on top (one canvas) |
| `words.js` | word timings of `audio/vo.wav` (`python qa/words.py audio/vo.wav`) |
| `audio/make_mix.py` | the sound: voice untouched + bed + designed effects, cue times from `words.js` → `audio/mix.wav` |
| `player.js` | the browser preview player (Space, arrows, slider), hidden from the renderer |
| `render.js` | stills (`snap`) and the chunked MP4 render (headless Chrome + ffmpeg) |
| `qa/load.js`, `qa/timing.js` | build time, face count, page errors; frame times and camera jumps |
| `vendor/three.js` | three.js r170, wrapped as a plain script so the page works from `file://` |

## Making a new film

1. **Voice first.** Put the voice-over at `audio/vo.wav`, run `python qa/words.py audio/vo.wav` → `words.js`. Never
   cut, stretch or pad the voice. The film is the voice plus about 3 s (`M.DUR` does this).
2. **Check the facts.** Only checked facts on screen. Write them in the comment at the top of `film.js`.
3. **Copy `template/`** to a new folder, `npm install` there. To start from an example instead, use the one-line
   command in the README (it copies `template/` and lays the example's files over it).
4. **Model in voxels** (`build.js`): think in metres, fill with tests on the voxel centre (inside a cylinder, under a
   dome, between two coasts), colour by height or position. Sizes can be shortened for a tall frame (a 269 m ship
   became 122 m); say so in the comment. Keep a mesh under ~400k faces (`node qa/load.js`).
5. **Beats** (`film.js`): `const B = { fell: M.at('fell'), … }`; every change starts on the word that names it.
6. **The story as numbers** (`state(t)`): levels, angles, counters, each a `ramp` between two beat times.
7. **Camera keys**: one key per beat, `[t, position, target, fov]`; aim the target at the event; check with stills.
8. **Captions** (`CAPS`): two words each, `[['plain', 0], ['stressed', 1]]`; a 2D label is hidden where something in the scene passes in front of it.
9. **Sound**: move the cue times in `make_mix.py` to the new beats, keep the levels block, `python audio/make_mix.py`.
10. **Check** with stills and `qa/`, then watch it in the browser with the sound. Fix notes in code. Render on "yes".

## Patterns (all in the examples)

- **Build it up, layer by layer**: `mat.userData.level.value = y` hides every voxel above `y` (Hagia Sophia's
  opening). Cut walls show solid caps while it rises.
- **Collapse and rebuild**: turn a part into loose cubes (`M.voxBits(grid.list())`), give each a start time, a fall
  with gravity, a tumble and a landing height, all from `t` (the dome falling in). Rebuild with each cube growing
  into place as a level passes it.
- **A section**: `mat.userData.cut.value = z` hides everything in front of `z` (only below `cutY` if set), `cutX` the
  same along x. Open the front to show the inside (the dome floating on light, the ship's compartments).
- **Map ↔ detail**: two voxel worlds in the same space; `ring = (cx, cz, r, ±1)` hides one inside a growing circle
  while the other appears, the camera rising or diving at the same time (Panama).
- **Water**: boxes whose top steps on the voxel grid (`Math.floor(level * 2) / 2`), translucent; loose blue cubes for
  water that moves (spilling over a wall, welling up through a floor).
- **Lines that explain**: 2D overlays projected from 3D points (a route on a map, a flow path through a wall, a
  bracket for "+6 m", compartment numbers), drawn in the accent colour with a dark edge.
- **Motion that reads right**: move the thing that really moves (the ship sails past a still iceberg; the camera
  travels with the ship), not the thing that stands still.

## Checking

- `node render.js snap 1.4 6.4 10.4` → `snaps/<t>.jpg` full-size stills. Look at each one.
- `node qa/load.js` → build time, faces, page errors. `node qa/timing.js` → ms per frame and camera jumps
  (`"jumps":[]`, unless a jump is meant, like an earthquake shake).
- Stills are enough to check. Do not render to check.

## Preview and render

- **Preview:** open `index.html` in Chrome or Edge. Space plays and pauses with the sound, arrows step ±1 s (Shift:
  one frame). If the browser blocks the sound from a `file://` page, run `python -m http.server 8080` in the folder
  and open `http://localhost:8080`.
- **Render:** `node render.js 2` (2 parallel browsers; fewer on a small machine). 2-second chunks, joined, with
  `audio/mix.wav` laid under → `render/<folder name>.mp4`. A stopped render resumes; `ONLY=2,3 node render.js`
  re-renders single chunks. Graphics-card encoders are used when they work, else x264.

## Gotchas

- Plain `<script>` tags sharing `window.M`, so the page opens from `file://` (no modules, no server needed).
- Every frame is a pure function of `t`: seeded randomness only (`M.h1`), no state between frames.
- `fill` tests the voxel's centre; bounds are in metres. Grids are cheap (8 M cells is fine); meshing takes ~1 s.
- A loose-cube set with tens of thousands of cubes is fine; update only what moves, and set `instanceMatrix.needsUpdate`.
- Thin features under one voxel disappear or break up: make them at least 0.5 m, or one clean voxel line.
- The sea is voxels too (a wavy top, darker with depth) and sits behind the cut, so it never tints an open section;
  a flat transparent box read as "no sea".
