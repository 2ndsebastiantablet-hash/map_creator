# Map Creator

Map Creator is a standalone browser-based 3D map-making platform for future games. It was extracted from the editor/map-maker ideas in the Rule Beast prototype, but it is not the Rule Beast game and does not include monster, survivor, multiplayer, lobby, round, attack, required spawn, or puzzle gameplay systems.

## Run Locally

```bash
npm install
npm run dev
```

The dev server runs at `http://127.0.0.1:5173/`.

## What It Does

- Create original maps from a blank, grid, indoor, or outdoor starting environment.
- Save, load, rename, duplicate, and delete maps in browser-local IndexedDB.
- Fly around the map with a desktop editor camera.
- Press `M` to open or close the in-editor menu.
- Import png, jpg, jpeg, webp textures.
- Import png, jpg, jpeg, webp, and GIF image planes. GIFs currently use a static texture fallback with a warning.
- Import GLB models. Animated GLBs autoplay the first animation when possible.
- Place built-in shapes from 100+ generic choices across Basic, Architecture, Decoration, Lab/industrial, Outdoor/theme park, and Utility/markers.
- Move, rotate, resize, duplicate, delete, brighten, texture, and collision-toggle placed objects.
- Edit simple box collision helpers.
- Move and configure a visible Sun/Main Light object.
- Export an engine-neutral Codex Package ZIP.
- Import a Map Creator package back into the browser.

## Create A Map

Click `New Map`, then enter:

- Map name
- Map id
- Basic size: Small, Medium, Large, or Custom
- Starting environment: Blank floor, Grid floor, Indoor room, or Outdoor field

Every new map starts with a flat editable floor, grid helper when enabled, fly camera, and a Sun/Main Light. No required game spawns or gameplay objects are created.

## Save, Load, Delete

Maps are saved in IndexedDB, including metadata, object transforms, imported asset blobs, material edits, collision boxes, sun settings, and map settings. Saves are browser-local, so they stay in the current browser profile and are not synced to GitHub or other devices.

Use the main menu cards to open/edit, rename, duplicate, delete, or export a map.

## Editor Controls

- `W/A/S/D`: fly when nothing is selected; move selected object when an object is selected
- `Space`: fly up
- `Shift` or `Ctrl`: fly down
- Mouse look: click the canvas to enter pointer lock
- `M`: open or close the editor menu
- `C`: toggle editor camera collision when nothing is selected
- `Q/E`: bigger / smaller
- `R/F`: taller / shorter
- `Z/X`: wider / narrower
- `T/G`: deeper / thinner
- `Arrow Up/Down`: move object up/down
- `Arrow Left/Right`: rotate object
- `Ctrl+C`: duplicate selected object
- `Delete` or `Backspace`: delete selected object
- `Esc`: release pointer lock or clear selection

Keyboard shortcuts are ignored while typing in inputs.

## Assets

Textures can be applied to shapes and other texture-capable objects. Imported images and GIFs become flat planes. Imported GLBs are placed as model objects with bounding-box collision enabled by default.

Recommended file sizes:

- Textures: keep under 5 MB and near 2048px or lower per side.
- Images/GIFs: keep under 8 MB.
- GLB models: keep under 10 MB when possible; 25 MB+ receives a strong warning.

If a package is missing an asset file, import will keep the metadata and mark that asset as missing instead of crashing.

## Collision

Map Creator uses simple box collision. Placed shapes and GLB models default collision ON. Image/GIF planes default collision OFF. Collision helpers are green when enabled and red-gray when disabled. Click a helper or use `Edit Collision Box` to edit the collision box with the same object keyboard controls, then use `Reset Collision Box` to return it to the visual object bounds.

Editor camera collision only uses objects with collision ON. Press `C` with no selection to toggle editor camera collision.

## Sun / Main Light

Every map includes a Sun/Main Light object. It appears as a small orb/ring in the editor and controls the main directional light. You can select it, move it, change color, brightness, ambient boost, and enable/disable it.

## Codex Package Export

`Export Codex Package` creates a ZIP with:

- `manifest.json`
- `textures/`
- `images/`
- `gifs/`
- `models/`
- `codex_import_prompt.txt`

Before export, the app asks whether this is a new map or an update, plus the target game/repo note, map id, and display name. The manifest is engine-neutral and includes map settings, objects, shapes, image planes, model placements, textures, material edits, brightness, collision, animations, sun/main light, and notes.

The generated prompt begins with: `Import this Map Maker package into the target game repo and create/update the map.`

## Import Into A Future Game

Give Codex the exported ZIP in the target game repo and ask it to import the package. Codex should inspect `manifest.json`, copy assets into that game’s asset layout, instantiate objects, apply transforms/material edits, rebuild collision, and connect the map to that game’s own runtime.

This platform intentionally does not decide game-specific systems like player starts, enemies, objectives, scoring, networking, or rounds.

## Node Import Helper

For local inspection, this repo includes:

```bash
node tools/import-editor-package.mjs path/to/package.zip
```

It unpacks a Map Creator package into `imported_packages/<mapId>/`.

## Limitations

- Saves are browser-local IndexedDB data.
- GIFs are static texture planes in this version.
- Collision boxes are simple axis-aligned boxes.
- GLB animation support autoplays the first clip when browser loading succeeds.
- Very large assets may make browser editing slow.
- There are no water/liquid/gas/fog editor tools in this standalone version.
