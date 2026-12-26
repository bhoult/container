#!/usr/bin/env bash
# CONTAINER_TRUNK=<worktree>: a round of work that has assets of its own; the new worktree then shares those and starts from that branch.
# Make a worktree for one person: tools/wt.sh name [from-branch]  ->  ../container-wt/name on branch wt/name. Assets are shared with the main checkout, except baked light and thumbnails.
set -euo pipefail
main=$(cd "$(dirname "$0")/.." && git worktree list --porcelain | head -1 | cut -d' ' -f2-); d=$(dirname "$main")/container-wt/$1; from=${CONTAINER_TRUNK:-$main}; start=${2:-$(git -C "$from" branch --show-current)}
[ -d "$d" ] || git -C "$main" worktree add -q -b "wt/$1" "$d" "$start"
ln -sfn "$main/node_modules" "$d/node_modules"; mkdir -p "$d/public/assets/bake" "$d/public/assets/thumbs" "$d/shots" "$d/assets-src"; ln -sfn "$main/assets-src/cache" "$d/assets-src/cache"
for x in bake thumbs; do cp -an "$from/public/assets/$x/." "$d/public/assets/$x/"; done
for x in textures models sky veg world; do ln -sfn "$from/public/assets/$x" "$d/public/assets/$x"; done; echo "$d"
