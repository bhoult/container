#!/usr/bin/env bash
# assets-src/decor/look.sh name 1600x1200 3 'm:a,b;yaw:20' 'm:c;zoom:2' ...   -> shots/decor/name.png, one cell per argument in a grid 3 wide (options: see view.ts)
cd "$(dirname "$0")/../.." && n=$1 s=$2 g=$3; shift 3; c=$(IFS='~'; echo "$*")
SHOT_TIMEOUT=100 tools/shot.sh --timeout 80000 --page "assets-src/decor/view.html?grid=$g&c=$c" --out "shots/decor/$n.png" --size "$s" 2>&1 | grep -vE 'no texture set|no model|longhouse|^wasm'
