#!/usr/bin/env bash
# Pack raw models: assets-src/soft/pack.sh name ...
# Packs in a private folder and moves the finished .prx, .glb and .json over together, so the live folder never holds a half-made model.
# Takes the shared build slot once for every five models.
cd "$(dirname "$0")/../.."; R=assets-src/cache/raw/soft; O=$R/packed; M=public/assets/models; mkdir -p $O
one() {
  n=$1; p=$(sed 's/[^0-9]//g' $R/$n.opt 2>/dev/null); rm -f $O/$n.glb $O/$n.prx $O/$n.json
  # sidecars written before this script kept them apart are still in the live folder
  if [ -f $R/$n.json ]; then cp $R/$n.json $O/$n.json; else cp $M/$n.json $O/$n.json; fi
  out=$(node tools/pack-glb.mjs $R/$n.glb $O/$n.glb --proxy "${p:-500}" 2>&1); echo "$out" | grep "$n.glb:"
  if grep -q '"size"' $O/$n.json && [ -s $O/$n.glb ] && [ -s $O/$n.prx ]; then mv $O/$n.prx $O/$n.glb $O/$n.json $M/; else echo "FAILED $n"; echo "$out" | tail -5; fi
}
if [ "$1" = --inner ]; then shift; for n in "$@"; do one $n; done; exit; fi
printf '%s\n' "$@" | xargs -n 5 tools/run.sh build 3G bash assets-src/soft/pack.sh --inner
