#!/usr/bin/env bash
# Headless Blender 5.3 (snap: it cannot read hidden folders, so keep files under the project).
# usage: tools/blender.sh script.py [-- args]
cd "$(dirname "$0")/.." && exec tools/run.sh blender 6G blender -b -t 4 --factory-startup --python-exit-code 1 -P "$@"
