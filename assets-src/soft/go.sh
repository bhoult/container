#!/usr/bin/env bash
# go.sh name ... : build and pack. One at a time: two runs would share the .stamp that tells which models came out.
cd "$(dirname "$0")/../.."; R=assets-src/cache/raw/soft; touch assets-src/soft/.stamp
tools/blender.sh assets-src/soft/build.py -- "$@" 2>&1 | grep -v -e '^$' -e 'Blender quit' -e '^Blender 5'
L=(); for n in "$@"; do if [ $R/$n.glb -nt assets-src/soft/.stamp ]; then L+=($n); else echo "NOT BUILT $n"; fi; done
[ ${#L[@]} -gt 0 ] && assets-src/soft/pack.sh "${L[@]}"
