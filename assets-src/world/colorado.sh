#!/usr/bin/env bash
# Makes the land, the mountains round the horizon and (redrock) the sandstone slabs of the two Colorado places, from nothing: a few minutes and about 350 MB in assets-src/cache/world for each, which may be deleted afterwards.
#   assets-src/world/colorado.sh <aspen|redrock>     -> public/assets/world/<place>.rlf, <place>_shade.ktx2 and the folder <place>/        LOOK=1 also draws shots/pano-<place>-*.png, to judge the land without the app
# The land is simulated by rockies.rs (land), the spot for the house chosen and the middle cut out for the app's relief (cut), and what lies beyond it drawn as a picture that can still be lit (pano).
set -e; cd "$(dirname "$0")/../.."; P=${1:?aspen or redrock}; W=assets-src/cache/world; O=public/assets/world/$P; mkdir -p "$W" "$O" shots
rust() { tools/run.sh quick 3G rustc --edition 2021 -A warnings -O -C target-cpu=native -o "$W/$1" "assets-src/world/$1.rs"; }
rust rockies; tools/run.sh cpu 6G timeout 900 "$W/rockies" "$P" "$W" land; tools/run.sh quick 5G "$W/rockies" "$P" "$W" cut
if [ "$P" = redrock ]; then rust fins; tools/run.sh quick 4G "$W/fins" "$W" "$W/redrock_fins.bin"; gzip -9 -n -c "$W/redrock_fins.bin" > "$O/fins.bin.gz"; fi # the slabs stand on the ground that was just cut
tools/run.sh quick 4G python3 -I assets-src/world/pack.py "$P"; tools/run.sh cpu 6G "$W/rockies" "$P" "$W" pano; [ -z "${LOOK:-}" ] || node assets-src/world/pano.mjs "$P" --look; tools/run.sh quick 4G node assets-src/world/pano.mjs "$P"
