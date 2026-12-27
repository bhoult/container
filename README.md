# container

Walk through homes built from shipping containers, in the browser, in real time: **https://container.hoult.co**

![The Family House, four 40 ft containers in a pine forest](docs/container.jpg)

There are 39 homes. 38 of them are made of one to five containers, 20 ft and 40 ft: from a cabin for a weekend to a ranch with four bedrooms, and among them two containers with a glass living room under one roof, a black barn, a house on stilts, a tower with a room of glass on top, two homes on one porch, a plain house of three boxes for people who want to build it themselves, and a wizard's tower of containers standing on end. The last one is for Christmas: a tree of exactly forty containers with a star on top, Santa's workshop in its lowest bough and presents underneath (`docs/TREE.md`). Pick one from the gallery and the picture turns into a flight around and through it. Every home is furnished, with a kitchen, a bathroom, places to sleep, a laundry, and heating by stove or fireplace where the plan has one.

## Start it on your own computer

```
npm install
npm start
```

Then open http://localhost:4180. The first start fetches the models and textures (about 750 MB) if they are not there and builds the program, later ones build only when something has changed. It runs on this computer only; nothing is sent anywhere.

- `npm start -- --lan` also lets phones, tablets and televisions on the home network open it. The address is printed.
- `npm start -- --no-build` starts at once with the last build.

It needs a browser with WebGL 2 and a graphics card. Chrome is what it was tested with.

## What you can do

- **Homes**: filter by number and size of containers and by bedrooms, compare homes side by side, mark the ones either of you likes, and write notes (About this home). Likes and notes stay in the browser; "Send picks" under Favourites makes a link that brings one person's to the other's phone.
- **On paper**: "Print the plans" under About this home gives a page of facts, questions for a builder, every floor and the four sides at a true scale (or a PDF, from the browser's print dialog).
- **Building plans** (under About this home): where every footing stands and what it carries, how to mark and cut each box, the steel to buy and to cut to length, wiring and plumbing, the order of work and what is dangerous about it. They are drawn from the same model you walk through. `docs/PLANS.md` says how the sizes were found and what was left out.
- **What it might cost**: an estimate from quantities measured in the model, for several regions, for owners who do a good part of the work themselves, with what hiring it out would add, printable for a talk with a builder. `docs/COSTS.md` has every price and where it comes from.
- **Place**: pine forest, mountain creek, desert, meadow, lake, the Arkansas Ozarks, a river bluff in Arkansas, Colorado aspens, Colorado red rocks, and Hillside, a clearing on a wooded slope.
- **Parking and Christmas lights**: a gravel place, a carport or a garage made from a container; lights in warm white or colours, in three levels: low hangs strings along the front, medium goes all round and adds icicles and lit frames, high adds a lit path, trees of light and deer in the yard.
- **Ambient light**: a slider makes sky and sun darker or brighter than the hour gives, while lamps and Christmas lights keep theirs.
- **Season, weather, hour**: summer or winter; clear, cloudy, or rain (snow in winter); morning, midday, evening, dusk or night.
- **Colours and materials**: repaint the steel outside, change cladding, walls, floors, kitchen and textiles while you walk through a home. Your choice is remembered for each home and travels in the link.
- **Photo or wireframe**: `V` switches. The wireframe shows structure, windows, furniture, lamps and plants in their own colours.
- **Camera**: take it at any moment by dragging or with `W A S D`. The tour waits, and `Space` goes on with it.

| Key | |
|---|---|
| Space | Play or pause the tour |
| Drag | Look around |
| W A S D | Move |
| Q E | Down and up, when flying |
| Double-click | Walk to that spot; in orbit: the whole home again |
| Shift | Move faster |
| G | Hold to pass through walls |
| 1 2 3 4 | Tour, walk, orbit, fly (3 again: the whole home) |
| V | Photo or wireframe |
| M | Floor plan |
| T | Tape measure: a tap shows the way to the opposite wall or the ceiling, a second one the way between two points |
| P | Place and weather |
| C | Colours and materials |
| L | Lamps on or off |
| I | About this home |
| K | Save a picture |
| F | Full screen |
| [ ] | Previous or next home |
| Esc | Close a panel, or back to all homes |
| ? | The list of keys |

## The plans are ideas, not building documents

The homes follow real container sizes, and stairs, doors, passages and closets were checked against common dimensions. The building plans go further, down to every hole and every length of steel, but the sums behind them are simple ones that anybody can follow: no engineer has checked them, and wind, earthquake, uplift and welds are not in them. The estimates are for planning, give or take a third. Before building, an engineer and the building office have to look at it, and electricians and plumbers to do their part.

## How it is made

| Part | Where |
|---|---|
| The homes, one text file each | `designs/`, explained in `docs/DESIGNS.md` |
| Walls, floors, openings, plan checks (Rust, runs in the browser as WebAssembly) | `crates/core` |
| Light inside the rooms, calculated ahead of time (Rust) | `crates/bake` |
| Picture, light, streaming of textures (three.js) | `src/engine`, `src/house` |
| Places, sky, rain and snow | `src/world` |
| Tour, walking, collision | `src/camera` |
| Christmas lights (low: `xmas.ts`; medium and high: `xmas-more.ts`), parking | `src/extras` |
| Building plans | `src/plans`, checked by `tools/plans.mts` |
| Gallery, controls, estimate | `src/ui`, estimate checked by `tools/costs.mts` |
| Making models and textures (Blender, Python) | `assets-src`, `tools` |

After changing a home, `npm start` calculates its light again; that takes from one to about ten minutes for each home (`BAKE_SPP=64 npm start` is quicker and grainier, for trying things out). `cargo run --release -p bake -- --check` tells whether the plan holds together.

`public/assets` (models, textures, light, gallery pictures, about 750 MB) is not in git but in the release `assets-5` of this repository; `tools/get-assets.sh` fetches it. After changing a home, a model or a texture, store a new version (the script says how): making everything again takes hours and needs Blender 5.3.

Building needs Linux with systemd, Node 24, Rust 1.90 with the `wasm32-unknown-unknown` target, and wasm-bindgen 0.2.130 in `~/.local/opt/wasm-bindgen`.

## Publishing

```
node tools/web.mjs && npx wrangler deploy
```

This brings wasm, baked light and gallery data up to date, builds `dist-web/` and sends it to container.hoult.co, a Cloudflare Worker with static files only (`wrangler.jsonc`). `tools/web-check.mjs` then visits the site like a person and reports errors, missing files and how much is downloaded: about 20 MB for the gallery, 100 to 135 MB more for the first home, usually 3 to 20 MB for each one after that.

Every file has its version in its address, so browsers may keep files for a month: a second visit downloads only what has changed. A page that stands open while a new version is published notices it at the next home and loads itself again.

Sources of the downloaded models and textures: `docs/CREDITS.md`.

## Licence

GPL-3.0, see `LICENSE`. The models, surfaces and skies from Poly Haven and ambientCG are CC0, and the libraries and the typeface keep their own licences: all are listed in `docs/CREDITS.md`. The homes and their plans are ideas: no engineer has checked them.
