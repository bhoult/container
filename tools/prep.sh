#!/usr/bin/env bash
# Bring generated things up to date in this checkout: wasm if the Rust changed, asset indexes, baked light (of the homes in DESIGNS, else of all). Quick when nothing changed.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ ! -f src/wasm/core_bg.wasm ] || [ -n "$(find crates Cargo.toml -newer src/wasm/core_bg.wasm -type f | head -1)" ]; then tools/wasm.sh >&2; fi
tools/run.sh build 6G cargo build -q --release -p bake -j 4
[ "${1:-}" = "--no-index" ] || node tools/index-assets.mjs >/dev/null
if [ -f tools/design-index.mjs ]; then node tools/design-index.mjs >/dev/null; fi  # designs/index.json for the gallery (generated, not in git)
case "${DESIGNS:-all}" in none) exit 0;; all) DESIGNS="";; esac
BAKE_THREADS=${BAKE_THREADS:-4} tools/run.sh cpu 4G target/release/bake --spp "${BAKE_SPP:-160}" $DESIGNS | grep -v "up to date" || true
