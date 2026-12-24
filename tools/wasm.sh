#!/usr/bin/env bash
# Build crates/core to src/wasm (JS glue + .wasm). usage: tools/wasm.sh [--dev | --if-changed]
# --if-changed: only when the Rust differs from what src/wasm was built from (compared by content, so that a rebase or a checkout does not cost a build).
set -euo pipefail
main() {
cd "$(dirname "$0")/.."; mkdir -p src/wasm; exec 5>src/wasm/.lock; flock 5 # one build at a time in a checkout; the second finds it done
sum() { { cat Cargo.toml Cargo.lock crates/core/Cargo.toml; find crates/core/src -type f -print0 | sort -z | xargs -0 sha1sum; } | sha1sum | cut -c1-40; }
now=$(sum)
if [ "${1:-}" = "--if-changed" ] && [ -f src/wasm/core_bg.wasm ] && [ -f src/wasm/core.d.ts ] && [ "$(cat src/wasm/.built-from 2>/dev/null)" = "$now" ]; then return 0; fi
rm -f src/wasm/.built-from
RUSTFLAGS="-C target-feature=+simd128,+bulk-memory,+nontrapping-fptoint" tools/run.sh build 4G cargo build -q -p container-core --lib --release --target wasm32-unknown-unknown -j 4 5>&-
~/.local/opt/wasm-bindgen/bin/wasm-bindgen --target web --out-dir src/wasm --out-name core target/wasm32-unknown-unknown/release/container_core.wasm
if [ "${1:-}" != "--dev" ]; then
  tools/run.sh build 4G node_modules/.bin/wasm-opt -O3 --enable-simd --enable-bulk-memory --enable-nontrapping-float-to-int --enable-mutable-globals --enable-sign-ext --enable-reference-types --enable-multivalue -o src/wasm/core_bg.opt.wasm src/wasm/core_bg.wasm 5>&- && mv src/wasm/core_bg.opt.wasm src/wasm/core_bg.wasm
  [ "$(sum)" != "$now" ] || echo "$now" > src/wasm/.built-from # edited during the build: build again next time
fi
ls -la src/wasm/core_bg.wasm | awk '{print "wasm", $5, "bytes"}'
}
main "$@"
