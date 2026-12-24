#!/usr/bin/env bash
# build.sh file.py [name...]   build in Blender, then pack what was built
cd "$(dirname "$0")/../.." || exit 1
f=$1; shift; log=$(tools/blender.sh "assets-src/exterior/$f" -- "$@" 2>&1); echo "$log" | grep -E "BUILT|Error|error|no such|File |unknown" 
assets-src/exterior/pack.sh $(echo "$log" | sed -n 's/^BUILT \([a-z0-9_]*\):.*/\1/p') | grep -vE "^proxy"
