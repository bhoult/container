#!/usr/bin/env bash
# Distant land for forest, meadow, desert: assets-src/world/make.sh [name...] [--look]
set -euo pipefail; cd "$(dirname "$0")/../.."; look=(); names=(); for a in "$@"; do [ "$a" = --look ] && look=(--look) || names+=("$a"); done; [ ${#names[@]} -gt 0 ] || names=(desert meadow forest)
CARGO_TARGET_DIR=target/terra tools/run.sh build 4G cargo build -q --release --manifest-path assets-src/world/terra/Cargo.toml; mkdir -p assets-src/cache/world
for k in "${names[@]}"; do tools/run.sh cpu 4G target/terra/release/terra "$k" assets-src/cache/world "${SEED:-1}" & done; wait; for k in "${names[@]}"; do tools/run.sh cpu 4G python3 -I assets-src/world/pack.py "$k" "${look[@]}"; done
