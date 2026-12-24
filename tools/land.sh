#!/usr/bin/env bash
# Land this worktree's commits on main: rebase, check, smoke test, fast-forward. Commit first. Nothing is pushed anywhere.
# The checks run before the lock is taken, so several people can check at the same time; the lock is held for seconds.
set -euo pipefail
main() {
cd "$(dirname "$0")/.."; main=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-); [ "$PWD" != "$main" ] || { echo "run this in a worktree"; exit 1; }
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "commit your changes first"; git status --short | head; exit 1; }
base= # the main that these commits were last checked on
onto() { git rebase -q main || { git rebase --abort; echo "conflict with main: rebase by hand (git rebase main), then land again"; exit 1; }; }
check() { # rebase on main; types always; Rust tests the first time, and again when main brought other Rust or other homes meanwhile
  local old=$base; onto; base=$(git merge-base main HEAD); tools/wasm.sh --if-changed || { echo "the wasm does not build: not landed"; exit 1; }
  tools/run.sh quick 4G npx tsc --noEmit || { echo "type errors: not landed"; exit 1; }
  if [ -n "$old" ] && git diff --quiet "$old" "$base" -- crates designs Cargo.toml Cargo.lock; then return 0; fi
  local log; log=$(mktemp); tools/run.sh build 6G cargo test -q --release -p container-core -j 4 > "$log" 2>&1 || { tail -30 "$log"; rm -f "$log"; echo "tests failed: not landed"; exit 1; }; rm -f "$log"
}
moved() { ! git merge-base --is-ancestor main HEAD; }
check
tools/shot.sh --states tools/smoke.json --out shots/smoke --size 960x540 || { echo "smoke test failed: not landed"; exit 1; }
exec 8>"${XDG_RUNTIME_DIR:-/tmp}/container-land.lock"
for try in 1 2 3 4 5; do
  if moved; then check; fi
  flock 8; if moved; then if [ $try -lt 3 ]; then flock -u 8; continue; fi; check; fi # main moved while we checked: again without the lock, the third time with it
  if git -C "$main" merge -q --ff-only "$(git rev-parse HEAD)" 8>&-; then echo "landed $(git rev-parse --short HEAD). Look at shots/smoke-*.png if you touched anything visible."; exit 0; fi; flock -u 8; sleep 2
done
echo "not landed: main has uncommitted changes in files that you changed too:"; comm -12 <(git -C "$main" status --porcelain | cut -c4- | sort) <(git diff --name-only main HEAD | sort); exit 1
}
main "$@"
