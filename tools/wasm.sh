#!/usr/bin/env bash
# Bring src/wasm (JS glue + .wasm of crates/core) up to date, from the shared store if another worktree has built the same Rust.
# usage: tools/wasm.sh [--dev]     --dev: a quick build without wasm-opt, for this checkout only
set -euo pipefail
main() {
cd "$(dirname "$0")/.."; mkdir -p src/wasm
case "${1:-}" in
--build)
  RUSTFLAGS="-C target-feature=+simd128,+bulk-memory,+nontrapping-fptoint" tools/run.sh build 4G cargo build -q -p container-core --lib --release --target wasm32-unknown-unknown -j 4
  ~/.local/opt/wasm-bindgen/bin/wasm-bindgen --target web --out-dir src/wasm --out-name core target/wasm32-unknown-unknown/release/container_core.wasm
  if [ "${2:-}" != "--dev" ]; then tools/run.sh quick 4G node_modules/.bin/wasm-opt -O3 --enable-simd --enable-bulk-memory --enable-nontrapping-float-to-int --enable-mutable-globals --enable-sign-ext --enable-reference-types --enable-multivalue -o src/wasm/core_bg.opt.wasm src/wasm/core_bg.wasm && mv src/wasm/core_bg.opt.wasm src/wasm/core_bg.wasm; fi
  ls -la src/wasm/core_bg.wasm | awk '{print "wasm", $5, "bytes"}';;
--dev) : > src/wasm/.wasm.from; tools/wasm.sh --build --dev;;
*) tools/shared.sh wasm "Cargo.toml Cargo.lock crates/core/Cargo.toml crates/core/src tools/wasm.sh" src/wasm "core.js core.d.ts core_bg.wasm core_bg.wasm.d.ts" tools/wasm.sh --build;;
esac
}
main "$@"
