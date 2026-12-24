#!/usr/bin/env bash
# Build crates/core to src/wasm (JS glue + .wasm). usage: tools/wasm.sh [--dev]
set -euo pipefail
cd "$(dirname "$0")/.."
export RUSTFLAGS="-C target-feature=+simd128,+bulk-memory,+nontrapping-fptoint"
tools/run.sh build 4G cargo build -q -p container-core --lib --release --target wasm32-unknown-unknown -j 4
~/.local/opt/wasm-bindgen/bin/wasm-bindgen --target web --out-dir src/wasm --out-name core target/wasm32-unknown-unknown/release/container_core.wasm
if [ "${1:-}" != "--dev" ]; then
  tools/run.sh build 4G node_modules/.bin/wasm-opt -O3 --enable-simd --enable-bulk-memory --enable-nontrapping-float-to-int --enable-mutable-globals --enable-sign-ext --enable-reference-types --enable-multivalue -o src/wasm/core_bg.opt.wasm src/wasm/core_bg.wasm && mv src/wasm/core_bg.opt.wasm src/wasm/core_bg.wasm
fi
ls -la src/wasm/core_bg.wasm | awk '{print "wasm", $5, "bytes"}'
