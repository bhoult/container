#!/usr/bin/env bash
# Land this worktree's commits on main: rebase, check, smoke test, fast-forward. Commit first. Nothing is pushed anywhere.
# The slow checks run before the lock is taken, so several people can check at the same time; the lock is held for seconds.
set -euo pipefail
main() {
cd "$(dirname "$0")/.."; main=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-); [ "$PWD" != "$main" ] || { echo "run this in a worktree"; exit 1; }
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "commit your changes first"; git status --short | head; exit 1; }
onto() { git rebase -q main || { git rebase --abort; echo "conflict with main: rebase by hand (git rebase main), then land again"; exit 1; }; }
types() { tools/run.sh build 4G npx tsc --noEmit || { echo "type errors: not landed"; exit 1; }; }
onto; types
tools/run.sh build 6G cargo test -q --release -p container-core -j 4 > /tmp/land-test.$$ 2>&1 || { tail -30 /tmp/land-test.$$; rm -f /tmp/land-test.$$; echo "tests failed: not landed"; exit 1; }; rm -f /tmp/land-test.$$
tools/shot.sh --states tools/smoke.json --out shots/smoke --size 960x540 || { echo "smoke test failed: not landed"; exit 1; }
exec 8>"${XDG_RUNTIME_DIR:-/tmp}/container-land.lock"; flock 8
for try in 1 2 3 4; do
  if ! git merge-base --is-ancestor main HEAD; then onto; types; fi # main moved meanwhile
  if git -C "$main" merge -q --ff-only "$(git rev-parse HEAD)" 8>&-; then echo "landed $(git rev-parse --short HEAD). Look at shots/smoke-*.png if you touched anything visible."; exit 0; fi; sleep 2
done
echo "not landed: main has uncommitted changes in files that you changed too:"; comm -12 <(git -C "$main" status --porcelain | cut -c4- | sort) <(git diff --name-only main HEAD | sort); exit 1
}
main "$@"
