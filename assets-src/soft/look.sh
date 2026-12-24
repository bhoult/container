#!/usr/bin/env bash
# look.sh <out> <size> '<query>'  -> shots/soft/<out>.png from view.html
cd "$(dirname "$0")/../.."; mkdir -p shots/soft; NOPREP=1 tools/shot.sh --page "assets-src/soft/view.html?$3" --out shots/soft/$1.png --size $2 2>&1 | grep -v 'no texture set'
