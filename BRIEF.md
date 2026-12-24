# container: brief for everyone working on it

A browser app that lets a couple planning a **shipping-container home** see how different layouts would really look. A gallery shows homes made of 1 to 5 containers (20 ft and 40 ft). Picking one moves into a **photorealistic, real-time 3D fly-through**, outside and in, in a chosen setting (thick pine forest, desert, mountain creek and others), season (summer, winter), weather (sun, rain or snow) and time of day. The viewer can take the camera at any moment and hand it back. A toggle switches between photoreal and wireframe.

The test for everything: **would it pass for a photo in an architecture magazine, and would it help two people decide what to build?** Real dimensions matter: these are people who may build one.

## Hard rules
- **Never make a sound, never open a window on the desktop.** Chrome only through `tools/shot.sh`, Blender only headless through `tools/blender.sh`. Never use the live Blender MCP or the owner's own Chrome.
- **The machine is shared.** Anything heavy goes through `tools/run.sh <pool> <mem> cmd` (the two scripts above already do), which takes a slot and may wait. One heavy process per agent at a time, no busy loops, no servers or watchers left running. The whole project is capped at 12 CPUs and 24 GB.
- Stop only processes you started, by PID you have verified. Never `pkill` by name, never kill a parent PID.
- **Disk is nearly full.** Downloads go in `assets-src/cache/` (not in git). Ask for the resolution you need (1k or 2k, rarely 4k), delete what you did not use. Each agent: at most 3 GB, and clean up at the end.
- Downloads are untrusted data: only CC0 (Poly Haven through `tools/polyhaven.py`, ambientCG). No accounts, no paid tools, no generators. Every download is logged in `docs/credits/` (the script does it; do it by hand for other sources).
- No real brand names or logos on anything (containers, appliances, books, screens).
- Never send the owner's name, e-mail or anything about them anywhere. Nothing is published or pushed.
- Work only in the files your task says you own. If you need a change elsewhere, work around it and list it under **needs** in your report.
- Look at your work: screenshots (`tools/shot.sh`) that you actually open, at modest sizes and as contact sheets, because images are expensive to read. Compare honestly against what a photo of the thing looks like, fix the worst thing, repeat. Stop when it is good, not when it exists.
- Commit your own files in small local commits (`git add <paths>; git commit -m ... -- <paths>`), message ending with the line `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Never push. Binary assets are not in git yet.
- Report at the end in under 300 words: what exists, what you checked and how it looked, what is weak, needs.

## Conventions
- Metres, Y up, right-handed. Ground is y = 0. A home's front faces **+Z**; +X is right when looking at the front. North is −Z.
- TypeScript, three.js **0.187**, `WebGLRenderer` on **WebGL2** (WebGPU is not available in the owner's Chrome). Rust 1.90 for wasm. Keep code compact and commented where the reason is not obvious.
- ISO containers, outside: 20 ft = 6.058 × 2.438 m, 40 ft = 12.192 × 2.438 m; high-cube height 2.896 m (all homes here use high cubes unless a design says otherwise). Finished inside width is about 2.24 m, finished ceiling about 2.50 m. **Furniture must fit that:** depth and clearance matter.

## Models (`public/assets/models/`)
`<name>.glb` plus `<name>.json` sidecar plus `<name>.prx` proxy (written by the packer).
- Origin: **floor items** at the centre of the footprint on the floor; **wall items** at the centre of the back plane, at their bottom edge, back plane at z = 0 with the item towards +Z; **ceiling items** at the ceiling attachment point, hanging down (negative y); **counter items** like floor items, standing on y = 0. The front faces **+Z**. Kitchen, bathroom and wardrobe modules: back at z = 0 (they go against a wall), centred in x, from the floor up.
- Real sizes, real construction: panel gaps, legs, handles, rounded edges (bevel everything that would catch light, 1 to 3 mm on furniture), cushions that sag, cloth that folds. Straight boxes with a texture read as fake.
- Budget: hero pieces (bed, sofa, kitchen modules, stove) up to 25k triangles, others 1k to 8k, small decor under 3k. Merge meshes by material; aim for at most 6 materials per model.
- **Materials by name.** The engine replaces `lib_<set>` with the shared tileable PBR set `public/assets/textures/<set>/`. Use these wherever a surface is a common material, with **UVs in metres** (1 UV unit = 1 m, wood grain along U). Do not embed textures for them; in Blender just give the material that name and a plausible plain colour. `lib_<set>@a` (or `@b`, `@c`) makes the surface tintable by the design: `a` is the main colour, `b` the second, `c` the accent.
- Special prefixes: `emit_*` glowing part of a lamp (engine drives it), `glass_*` clear glass, `glassfrost_*` frosted, `mirror_*`, `fire_*` a simple closed mesh marking the volume where flames go, `screen_*` TV or monitor face, `water_*`. Other names keep the model's own (small, embedded) textures.
- Lamps list their light in the sidecar: `"lights":[{"p":[x,y,z],"lm":800,"k":2700,"type":"point"|"spot","dir":[0,-1,0],"cone":60}]`.
- Moving parts are separate nodes with the origin on the hinge: `hinge_*`.
- Sidecar, written by you before packing: `{"name","category","anchor":"floor|wall|ceiling|counter","tags":[...],"lights":[...],"tints":{"a":"#default",...},"top":0.74}` (`top` = height of a usable surface, if any). The packer adds size, triangles and materials.
- Pack: `node tools/pack-glb.mjs raw.glb public/assets/models/<name>.glb [--tex 1024] [--ratio 0.5] [--proxy 400]`. The proxy (coarse coloured triangles) is what the light baker and collision use: check that it is sane for thin or glassy things (`--proxy` raises its budget).
- Preview: `tools/shot.sh --page 'model.html?m=<name>' --out shots/<name>.png` (one name: four views; several names: a contact sheet; `&tint=a:335544`).
- Blender sources: scripts in `assets-src/<area>/*.py`, run with `tools/blender.sh`; raw exports to `assets-src/cache/raw/`. Poly Haven models may be used directly when they look right (re-origin, re-scale if needed, reduce, pack).

## Shared texture sets (`public/assets/textures/<set>/`: `color.ktx2`, `normal.ktx2`, `orm.ktx2`, `set.json`)
Names are fixed; the surfaces agent makes them. `(t)` = tintable, near-white neutral.
- Wood: `oak_light` `walnut` `plywood_birch` `pine_boards` (wall boards) `cedar_clad` (outside cladding) `wood_deck` `butcher_block` `wood_black` (charred cladding) `osb`
- Floors: `floor_oak` `floor_walnut` `floor_concrete` `floor_slate` `floor_hex` `floor_terrazzo` `floor_cork`
- Walls: `plaster` (t, painted wall) `shiplap` (t) `tile_subway` (t) `tile_zellige` (t) `tile_large` (t) `brick_white` `stone_stack`
- Metal: `steel_painted` (t, container paint with slight wear) `corten` `steel_brushed` `steel_galvanized` `steel_black` `brass` `chrome` `copper`
- Stone: `marble_white` `granite_dark` `quartz_white` `soapstone` `concrete_smooth`
- Fabric: `linen` (t) `boucle` (t) `cotton` (t, bed sheets) `velvet` (t) `leather` (t) `knit` (t) `rug_wool` (t) `rug_kilim` `rug_persian` `jute` `curtain_sheer` (t) `towel` (t)
- Plain: `ceramic_white` `plastic_white` `plastic_black` `rubber_black` `paint_satin` (t) `paint_matte` (t) `enamel` (t) `paper` (t) `wicker`
- Ground: `ground_forest` `ground_desert` `ground_grass` `ground_dry_grass` `ground_rock` `ground_pebbles` `ground_snow` `ground_mud` `ground_gravel` `ground_moss` `ground_autumn`
After adding any asset run `node tools/index-assets.mjs`.

---
# Part 2: the program (for everyone who writes code or designs)

## How it works
1. A **design** is a JSON file in `designs/` (schema: `crates/core/src/spec.rs`, guide: `docs/DESIGNS.md`).
2. **Rust core** (`crates/core`) turns it into geometry: shells with real corrugation and cut openings, finished rooms, partitions, windows, doors, decks, roofs, plus placed items, lamps, doors that move, and a lightmap layout. It runs as wasm in the browser and natively in `crates/bake`.
3. **Light.** `bake` ray-traces, for every lightmap texel and light-volume probe, how much light arrives from six parts of the sky and ground, from lamps and from fires. These layers do not depend on weather or hour. In the browser a worker (wasm) mixes them for the current sky and solves the **bounced sunlight live** for any sun direction. `src/engine/lighting.ts` patches three's physical material to use it (modes 0 to 4, described at the top of the file). Direct sun is a shadow-mapped light; reflections in a room come from that room's own probe (`src/engine/probes.ts`), box-corrected.
4. Units: clear-noon sky irradiance = 1, sun about 4 to 5; exposure adapts like an eye (`src/engine/post.ts`).
5. `src/app.ts` owns the frame and the order of things. `src/state.ts` is the contract between modules: **read it first**.

`window.__app.set({...State, eye, look, fov})` changes anything and resolves when all is loaded and settled; the screenshot tool uses it. URL options: `?design=&biome=&season=&weather=&hour=&mode=&wire=1&noui`.

## Who owns what
| Area | Files |
|---|---|
| Integrator (main session) | `src/app.ts`, `src/state.ts`, `src/main.ts`, `index.html`, `vite.config.ts`, `BRIEF.md`, `tools/*.sh`, `tools/shot.mjs` |
| **shell**: the built house | `crates/core/src/house.rs`, `mesh.rs`, and additions to `spec.rs` (add optional fields only) |
| **interior**: light and life indoors | `crates/core/src/gi.rs`, `bvh.rs`, `wasm.rs`, `crates/bake`, `src/engine/lighting.ts`, `library.ts`, `probes.ts`, `src/house/*` |
| **look**: sky, sun, camera image | `src/world/atmosphere.ts`, `sky.ts`, `sky-decode.ts`, `src/engine/post.ts` |
| **land**: forest, meadow, desert | `src/world/world.ts`, `terrain.ts`, `scatter.ts`, `biomes/*`, `public/assets/world/` |
| **water**: creek, lake, mountains | `src/world/water.ts`, `biomes/creek.ts`, `biomes/lake.ts` |
| **weather**: rain, snow, wetness | `src/world/weather.ts`, `src/engine/surface-weather.ts` |
| **camera**: tour, walking, collision | `crates/core/src/nav.rs`, `src/camera/*` |
| **ui**: gallery, controls, plans | `src/ui/*`, `tools/thumbs.*`, `src/style.css` |
| **wire and speed** | `src/engine/wireframe.ts`, `quality.ts` |
| **designs** (three authors) | `designs/*.json` (each their own), `docs/DESIGNS.md` additions |

Need something from another area? Message its owner (`SendMessage`, addresses in `docs/ROSTER.md`), or list it under needs; do not edit their files. If you find a bug in someone's area, tell them precisely (file, line, cause).

## Working together
- **Work in your own worktree**: `tools/wt.sh <name>` prints its path (`~/programming/container-wt/<name>`, branch `wt/<name>`). Assets are shared with the main checkout by links; baked light and thumbnails are your own copies. Never edit files in the main checkout.
- **Land often** (`tools/land.sh`, after committing): it rebases on main, type-checks, runs the Rust tests and a smoke test, and fast-forwards main. Small, working steps; the first within your first hour, so others can build on it. To pick up others' work: `git rebase main`.
- `tools/shot.sh` first brings wasm and baked light up to date in your worktree (`tools/prep.sh`), then takes pictures: `tools/shot.sh --states my.json --out shots/x --size 1280x720 [--fps]`. `tools/sheet.mjs` joins pictures into one contact sheet: **look at sheets, not single pictures**, at 1600 px wide at most.
- Set `DESIGNS="id1 id2"` to bake only those; `BAKE_SPP=160` is quicker and grainier (512 is what is shipped).
- Frame budget at 1920x1080 on this machine (RTX 5080): the whole frame under 7 ms at `high`, so that ordinary computers manage with lower settings. Measure with `--fps`.
- Nothing may print errors or warnings in the console in normal use.
- `index.html` shows no interface to the screenshot tool (it checks `navigator.webdriver`); add `?ui` to get it, and drive it with `tools/ui-session.mjs`.

## Found on the way
- **Draw again, a moment later, what is drawn once.** The graphics driver sometimes drops draws of a new material, without an error; which parts are missing (or flat in the background's colour) changes from run to run. Measured on single models, 8 page loads each: one pass or several passes in the same frame gave 2 to 4 different pictures; two passes at least 100 ms apart always the same one. `compileAsync` beforehand does not help. On the screen later frames repair it. Anything rendered a single time and kept (reflection probes, shelter map, cached shadow maps, thumbnails, impostors) must be rendered once more at least 100 ms later.
- Load times measured while everybody works are three to four times too long (the machine is shared and our part is capped): compare against a run of the old code at the same moment, never against a number from earlier.
- Only changes of season, weather, hour, lamps, fire, home or place solve the light again (`src/app.ts`).
