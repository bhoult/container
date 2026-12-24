#!/usr/bin/env bash
# Screenshots of the running app or any page, on the real GPU, silent and capped. See tools/shot.mjs for options. NOPREP=1 skips bringing wasm and baked light up to date.
cd "$(dirname "$0")/.."; [ -n "${NOPREP:-}" ] || tools/prep.sh || exit 1
exec tools/run.sh chrome 5G timeout -k 5 "${SHOT_TIMEOUT:-300}" node tools/shot.mjs "$@"
