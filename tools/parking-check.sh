#!/usr/bin/env bash
# Does the cars' place suit every home in every place? Prints trouble, what was built where, and draws maps: shots/parking-map-<place>.png
#   tools/parking-check.sh [--places creek,lake] [--homes id,id] [--draw garage|carport|pad]
cd "$(dirname "$0")/.."; places=""; homes=null; draw=garage
while [ $# -gt 0 ]; do case $1 in --places) places=$2;; --homes) homes="[\"${2//,/\",\"}\"]";; --draw) draw=$2;; esac; shift 2; done
[ -n "$places" ] || places=$(node -e 'import("./tools/places.mjs").then(m=>console.log(m.PLACES.join(",")))')
f=shots/parking-check.json; node -e '
const [,places,homes,draw]=process.argv;require("fs").writeFileSync("'$f'",JSON.stringify(places.split(",").map(p=>({name:p,js:`const m=await import("/tools/parking-check.ts");return await m.run(window.__app.app.ctx,"${p}",["pad","carport","garage"],"${draw}",${homes})`,wait:200}))))' "$places" "$homes" "$draw"
DESIGNS=none SHOT_TIMEOUT=900 tools/shot.sh --page 'index.html?noui' --states $f --out shots/parking-map --size 1580x800
