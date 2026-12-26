#!/usr/bin/env bash
# assets-src/tree/make.sh name...|all : the Christmas tree house's own models, built with the helpers of assets-src/bath, packed into public/assets/models
cd "$(dirname "$0")/../.."; R=assets-src/cache/raw/tree; mkdir -p $R; touch $R/.stamp; sleep .05
tools/blender.sh assets-src/tree/models.py -- "$@" 2>&1 | grep -E 'BUILT|FAILED|Error|error|Traceback|File .*tree|MODELS|NOTE'
for f in $(find $R -name "*.glb" -newer $R/.stamp | sort); do n=$(basename "$f" .glb); echo "$f public/assets/models/$n.glb $(cat "${f%.glb}.opt")"; done | xargs -r -P 2 -L 1 nice node tools/pack-glb.mjs 2>&1 | grep -vE '^proxy|^prune|^quantize'
