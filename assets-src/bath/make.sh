#!/usr/bin/env bash
# assets-src/bath/make.sh name...|all : build (raw exports stay in assets-src/cache/raw/bath) in Blender, pack into public/assets/models, refresh the index
cd "$(dirname "$0")/../.."; R=assets-src/cache/raw/bath; mkdir -p $R; touch $R/.stamp; sleep .05
tools/blender.sh assets-src/bath/build.py -- "$@" 2>&1 | grep -E 'BUILT|FAILED|Error|error|Traceback|File .*bath|^\S*Exception|MODELS' 
for f in $(find $R -name "*.glb" -newer $R/.stamp | sort); do n=$(basename "$f" .glb); echo "$f public/assets/models/$n.glb $(cat "${f%.glb}.opt")"; done | xargs -P 3 -L 1 nice node tools/pack-glb.mjs 2>&1 | grep -vE '^proxy|^prune|^quantize'
node tools/index-assets.mjs
