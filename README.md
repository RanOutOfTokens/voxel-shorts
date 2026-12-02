# voxel-shorts — a free AI-agent skill by RanOutOfTokens

Vertical (9:16, 60 fps) narrated **3D animated Shorts made entirely in code**, in a voxel diorama look: the subject is
built out of half-metre cubes, stands on a floating cut block of ground or sea under a bright sky, and one continuous
camera tells the story. Buildings rise layer by layer, domes fall in cube by cube, a map turns into a close-up, a ship
is cut open and floods. No 3D software, no image generator: Three.js draws every frame in the browser, Python
synthesizes the sound, headless Chrome + ffmpeg render the MP4.

Three working example films are inside:

- **The Dome That Fell** — Hagia Sophia (`template/`, 21 s): built in under six years, its dome fell in, rebuilt 6 m taller.
- **The Ship That Climbs** — the Panama Canal (`examples/panama-canal/`, 21 s): a voxel map that dives into the locks.
- **The Ice Cube Tray** — Titanic (`examples/titanic/`, 19 s): the ship cut open, compartments flooding, the break.

Open any of their `index.html` files in Chrome or Edge and press Space.

![The three example films](reference/examples-sheet.jpg)

## Install

It's just a folder (`SKILL.md` + code), so it works with any coding agent that reads files and runs commands.

- **Claude Code:** copy the `voxel-shorts` folder to `~/.claude/skills/` (Windows: `%USERPROFILE%\.claude\skills\`).
  Claude picks it up when you ask for a voxel short.
- **Google Antigravity, Codex or any other agent:** put the folder in your workspace (Codex: or `~/.codex/skills/`)
  and tell the agent: "read voxel-shorts/SKILL.md and follow it".

## What you need

- Node.js 18+, Chrome / Edge / Chromium, ffmpeg, Python 3 with `numpy` and `scipy`
- For word timings: `pip install faster-whisper` (free, runs on your computer)

## Use it

Tell your agent:

> Let's make a voxel short.

It checks your computer first (and installs what's missing, with your OK), then asks for **your voice-over**: a .wav
or .mp3, about 60 seconds, the usual Short length. No voice-over yet? It can write a script for you to record or put
through your own voice tool. It asks nothing else: it plans the whole film from your voice-over (what to build, what
to show, the last picture) and builds it. Watch it in your browser (`index.html`, Space to play), tell it what to
change, and render only when you like it.

**On a free plan, start shorter.** A 3D film costs a lot of tokens: in one Antigravity test (Gemini, high effort),
two films of about 20 seconds each took the weekly limit from 100% to 2%. A 60-second film may not finish on a free
plan; try 15–20 seconds first.

In your film folder (`template/` or your own copy of it):

```
npm install
python audio/make_mix.py
node render.js 2
```

## The examples

Open `examples/panama-canal/index.html` or `examples/titanic/index.html` in Chrome or Edge and press Space: they run
straight from the folder (they use the engine in `template/`).

To start your own film from an example (so you can edit and render it), one command copies `template/` and lays the
example over it, here into a folder called `my-film`:

```
# macOS / Linux / Git Bash
cp -r template my-film && cp -r examples/titanic/* my-film/ && rm my-film/index.html && cp template/index.html my-film/
```

```powershell
Copy-Item template my-film -Recurse; Copy-Item examples/titanic/* my-film -Recurse -Force; Copy-Item template/index.html my-film -Force
```

## Credits

- Made by RanOutOfTokens. Free to use for your own videos.
- three.js r170 by the three.js authors, MIT licence (`template/vendor/LICENSE-three.txt`).
- Font: Inter Tight by The Inter Project Authors, SIL Open Font License 1.1 (`template/fonts/OFL-InterTight.txt`).
- The example voice-overs are part of the example films; replace them with your own for your films.
