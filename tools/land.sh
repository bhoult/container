#!/usr/bin/env bash
# Land this worktree's commits on main: rebase, check, smoke test, fast-forward. One at a time. Commit first. Nothing is pushed anywhere.
set -euo pipefail
cd "$(dirname "$0")/.."; main=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-); [ "$PWD" != "$main" ] || { echo "run this in a worktree"; exit 1; }
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "commit your changes first"; git status --short | head; exit 1; }
exec 8>"${XDG_RUNTIME_DIR:-/tmp}/container-land.lock"; flock 8
git rebase -q main || { git rebase --abort; echo "conflict with main: rebase by hand (git rebase main), then land again"; exit 1; }
tools/run.sh build 4G npx tsc --noEmit || { echo "type errors: not landed"; exit 1; }
tools/run.sh build 6G cargo test -q --release -p container-core -j 4 2>&1 | tail -4
tools/shot.sh --states tools/smoke.json --out shots/smoke --size 960x540 || { echo "smoke test failed: not landed"; exit 1; }
git -C "$main" merge -q --ff-only "$(git rev-parse HEAD)" || { echo "main has uncommitted changes in the way, or moved: try again"; exit 1; }
echo "landed $(git rev-parse --short HEAD). Look at shots/smoke-*.png if you touched anything visible."
