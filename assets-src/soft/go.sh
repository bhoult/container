#!/usr/bin/env bash
# go.sh name ... : build and pack
cd "$(dirname "$0")/../.."; touch assets-src/soft/.stamp; tools/blender.sh assets-src/soft/build.py -- "$@" 2>&1 | grep -v -e '^$' -e 'Blender quit' -e '^Blender 5'; for n in "$@"; do [ assets-src/cache/raw/soft/$n.glb -nt assets-src/soft/.stamp ] && assets-src/soft/pack.sh $n; done | grep -v ^prune
