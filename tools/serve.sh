#!/usr/bin/env bash
# Start the program: builds it when something has changed, then serves it on this computer only.
#   tools/serve.sh            http://localhost:4180
#   tools/serve.sh --lan      also for phones, tablets and televisions on the home network
#   tools/serve.sh --port 8000 --no-build
set -euo pipefail
cd "$(dirname "$0")/.."; args=(); build=1; for a in "$@"; do [ "$a" = --no-build ] && build=0 || args+=("$a"); done
[ -e public/assets/models/index.json ] || tools/get-assets.sh
if [ $build = 1 ] && { [ ! -f dist/index.html ] || [ -n "$(find -L index.html vite.config.ts package.json src crates designs public -newer dist/index.html -type f -not -name '*.stamp' 2>/dev/null | head -1)" ]; }; then echo "building ..."; tools/prep.sh; npx vite build --logLevel warn; touch dist/index.html; fi
exec node tools/serve.mjs "${args[@]}"
