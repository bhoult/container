#!/usr/bin/env bash
# Pack raw models into public/assets/models: assets-src/soft/pack.sh name ...
cd "$(dirname "$0")/../.."; R=assets-src/cache/raw/soft
for n in "$@"; do p=$(sed 's/[^0-9]//g' $R/$n.opt 2>/dev/null); tools/run.sh build 3G node tools/pack-glb.mjs $R/$n.glb public/assets/models/$n.glb --proxy "${p:-500}" | grep -v ^proxy || echo "FAILED $n"; done
