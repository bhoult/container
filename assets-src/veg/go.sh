#!/usr/bin/env bash
# rebuild plants: go.sh <generator> name...   (geometry, pack, impostor for the ones whose sidecar says so)
cd "$(dirname "$0")/../.." || exit 1; g=$1; shift; export NOPREP=1
python3 "assets-src/veg/$g.py" "$@" && node assets-src/veg/pack-veg.mjs "$@" | grep -E 'KB|index' && if [ -z "$NOIMP" ]; then python3 assets-src/veg/imp.py "$@"; fi
