#!/usr/bin/env bash
# Measure speed, memory, hitches and loading on the real GPU, silent and capped like tools/shot.sh. See tools/perf.mjs. NOPREP=1 skips bringing things up to date.
cd "$(dirname "$0")/.."; [ -n "${NOPREP:-}" ] || tools/prep.sh || exit 1
exec tools/run.sh chrome 6G timeout -k 5 "${PERF_TIMEOUT:-580}" node tools/perf.mjs "$@"
