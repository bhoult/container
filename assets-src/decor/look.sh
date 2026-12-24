#!/usr/bin/env bash
# assets-src/decor/look.sh out.png 1600x700 'm=a,b,c&yaw=20'
cd "$(dirname "$0")/../.." && tools/shot.sh --page "assets-src/decor/view.html?$3" --out "shots/decor/$1.png" --size "$2" 2>&1 | grep -v 'no texture set'
