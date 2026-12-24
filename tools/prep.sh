#!/usr/bin/env bash
# Bring generated things up to date in this checkout: wasm if the Rust changed, asset indexes, baked light (of the homes in DESIGNS, else of all). Quick when nothing changed.
set -euo pipefail
cd "$(dirname "$0")/.."
tools/wasm.sh --if-changed >&2
now=$({ cat Cargo.toml Cargo.lock crates/*/Cargo.toml; find crates/core/src crates/bake/src -type f -print0 | sort -z | xargs -0 sha1sum; } | sha1sum | cut -c1-40) # no slot needed only to hear that nothing changed
if [ ! -x target/release/bake ] || [ "$(cat target/release/.bake-from 2>/dev/null)" != "$now" ]; then rm -f target/release/.bake-from; tools/run.sh build 6G cargo build -q --release -p bake -j 4; echo "$now" > target/release/.bake-from; fi
[ "${1:-}" = "--no-index" ] || node tools/index-assets.mjs >/dev/null
if [ -f tools/design-index.mjs ]; then node tools/design-index.mjs >/dev/null; fi  # designs/index.json for the gallery (generated, not in git)
case "${DESIGNS:-all}" in none) exit 0;; all) DESIGNS="";; esac
BAKE_THREADS=${BAKE_THREADS:-4} tools/run.sh cpu 4G target/release/bake --spp "${BAKE_SPP:-160}" $DESIGNS | grep -v "up to date" || true
