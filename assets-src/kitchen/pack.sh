#!/usr/bin/env bash
# Pack raw exports into public/assets/models. usage: tools/run.sh cpu 4G assets-src/kitchen/pack.sh name...   (no names: every raw export)
cd "$(dirname "$0")/../.."; R=assets-src/cache/raw/kitchen; [ $# -gt 0 ] || set -- $(cd $R && ls *.glb | sed 's/\.glb$//')
for n in "$@"; do
  t=512; p=360; case $n in c_cookbook|k_base_oven*|k_tall_oven*|c_microwave|k_compact*|k_base_washer*|washer*|dryer|laundry_cab*|pantry_open*|pantry_corner*|pantry_door*) t=1024;; esac; case $n in c_*) p=160;; k_wall_open*|laundry_counter*|drying*|pantry_open*|pantry_corner*|pantry_door*) p=520;; esac
  node tools/pack-glb.mjs $R/$n.glb public/assets/models/$n.glb --tex $t --proxy $p | tail -1
done
