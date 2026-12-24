#!/usr/bin/env bash
# assets-src/bath/make.sh name...|all : build in Blender, pack into public/assets/models, refresh the index
cd "$(dirname "$0")/../.."; rm -f assets-src/cache/raw/bath/*.glb assets-src/cache/raw/bath/*.opt
tools/blender.sh assets-src/bath/build.py -- "$@" 2>&1 | grep -E 'BUILT|FAILED|Error|error|Traceback|File .*bath|^\S*Exception|MODELS' 
for f in assets-src/cache/raw/bath/*.glb; do [ -e "$f" ] || exit 1; n=$(basename "$f" .glb); echo "$f public/assets/models/$n.glb $(cat "${f%.glb}.opt")"; done | xargs -P 3 -L 1 nice node tools/pack-glb.mjs 2>&1 | grep -vE '^proxy|^prune|^quantize'
node tools/index-assets.mjs
