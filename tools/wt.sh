#!/usr/bin/env bash
# Make a worktree for one person: tools/wt.sh name [from-branch]  ->  ../container-wt/name on branch wt/name. Assets are shared with the main checkout, except baked light and thumbnails.
set -euo pipefail
main=$(cd "$(dirname "$0")/.." && git worktree list --porcelain | head -1 | cut -d' ' -f2-); d=$(dirname "$main")/container-wt/$1
[ -d "$d" ] || git -C "$main" worktree add -q -b "wt/$1" "$d" "${2:-main}"
ln -sfn "$main/node_modules" "$d/node_modules"; mkdir -p "$d/public/assets/bake" "$d/public/assets/thumbs" "$d/shots" "$d/assets-src"; ln -sfn "$main/assets-src/cache" "$d/assets-src/cache"
for x in bake thumbs; do cp -an "$main/public/assets/$x/." "$d/public/assets/$x/"; done
for x in textures models sky veg world; do ln -sfn "$main/public/assets/$x" "$d/public/assets/$x"; done; echo "$d"
