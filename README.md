# Maddox & Rose: Clockwork Hub

A playable 3D prototype for a gothic chibi rogue-lite. You run Maddox (holo-tablet + cat-eared drone) and Rose (red lantern + pet ghost) around a floating clockwork hub. A small custom WebGL2 renderer draws everything, with no libraries.

**Play it:** https://carlsonmichael6453.github.io/maddox-and-rose/

The characters are the **v4 models** (`source-models/`). To see the original built-in characters instead, add `#classic` to the address.

## Setting up the repository

1. Create a **public** GitHub repository named `maddox-and-rose` (public is needed for free GitHub Pages).
2. Upload everything in this folder, keeping the folder structure: `index.html`, `README.md`, `build.py`, `.gitignore`, `src/`, `models/`, `source-models/`, `tools/` and `blender/`. The game loads `models/` by relative path, so those files must stay in a `models` folder next to `index.html`.
3. In the repository, open **Settings → Pages**, set **Source** to **Deploy from a branch**, pick branch **main** and folder **/ (root)**, then save.
4. After a minute or two the game is live at the "Play it" address above.

Every file is under 25 MB and there are fewer than 100 of them, so the GitHub website's uploader can take them all in one go (drag the whole folder in on a computer).

## Controls

| | Keyboard | Phone |
|---|---|---|
| Move | WASD or arrow keys | Left thumb stick (touch anywhere on the left side) |
| Dash | Space or Shift | Dash button |
| Attack | J, Enter, or click | Big attack button |
| Swap character | Q or Tab (1 / 2 to pick) | Swap button or tap a name |
| Zoom | Scroll, or - and = | Pinch |

Whoever you're not controlling follows you, along with their companion.

## What's in the hub

- The glowing door (where a run would start), with candles and a footprint trail leading to it
- A brass clock set into the floor that shows your real local time
- Workshop corner: bookshelf with books and potions, workbench with blueprints and tools, desk lamp
- Training dummies that wobble and pop damage numbers when you hit them
- A chain-railed bridge to a side platform with a treasure chest
- Turning gears, hanging chains, lamp posts and a clock tower rising out of the fog

## The characters

- `source-models/maddox_v4.glb` and `rose_v4.glb` are the v4 models (Maddox with his drone, Rose with her ghost). Use these in Godot.
- `models/` holds web-ready copies that the game loads: the rig and geometry in a JSON file per character, with textures as separate JPEG/PNG files resized for phones (about 10 MB total instead of 28 MB).
- The game poses the v4 skeletons live from gameplay (speed-synced running, dash lean, attacks, Rose's coat, hair and lantern swinging) with the same bone maths the Blender script uses for keyframes, so the baked Idle/Run/Attack clips aren't needed in the browser.
- If the model files can't be loaded, the game falls back to the original built-in characters from `src/chars.js` and says so.

To update the models (for example a v5), replace the files in `source-models/` and run:

```
pip install numpy pillow
python3 tools/convert_models.py source-models/maddox_v4.glb source-models/rose_v4.glb models
```

## Project layout

```
index.html                 the whole game, built from src/ (this is what GitHub Pages serves)
build.py                   rebuilds index.html after you edit anything in src/
src/engine.js              math, procedural geometry, WebGL2 renderer (shadows, glossy shading, glow sprites, textured models)
src/chars.js               the original built-in characters, their painted faces and the animation state
src/models.js              loads the v4 models and poses their skeletons from gameplay
src/world.js               the hub map: platforms, props, lights, collision
src/game.js                input, movement, follow AI, camera, combat effects, HUD
src/index.src.html         page shell, HUD and touch controls
models/                    web-ready v4 characters (made by tools/convert_models.py)
source-models/             the v4 .glb files
tools/convert_models.py    turns the .glb files into the web-ready models/
blender/1_build_maddox_rose.py   builds the original characters in Blender with rigs and animations
blender/2_export_for_godot.py    exports them as .glb files for Godot
```

To change the game: edit files in `src/` and run `python3 build.py`. The page loads its model files, so open it through a local server rather than by double-clicking: run `python3 -m http.server` in this folder and visit http://localhost:8000.

## Blender scripts

These rebuild the **original** characters (the ones `#classic` shows), which is a good starting point for new versions.

1. Open Blender (3.6 or newer) → **Scripting** tab → **+ New**.
2. Paste in `blender/1_build_maddox_rose.py` and press **Run Script** (Alt+P).
3. You get smooth, glossy versions of both characters with painted faces, a skeleton each, animations (Idle 1–48, Run 60–76, Attack 90–110), lights and a camera (F12 renders).
4. Save the .blend file, then run `blender/2_export_for_godot.py` to write `maddox.glb` and `rose.glb` next to it.

In Godot 4, drag the .glb files into your project. Split the single animation clip with Slices using the frame ranges above.
