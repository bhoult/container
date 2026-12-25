#!/usr/bin/env bash
# Build something once for all worktrees: the first one that needs it builds, the others wait and copy. Silent and quick when this checkout is up to date.
# usage: tools/shared.sh <kind> "<source files and folders>" <dir> "<files made in dir>" <command...>
# Compared by the content of the sources, so a rebase or a checkout costs nothing. This script deletes nothing: old builds stay in assets-src/cache/build (about 6 MB each).
set -euo pipefail
main() {
cd "$(dirname "$0")/.."; all=("$@"); kind=$1; src=$2; dir=$3; files=$4; shift 4; store=assets-src/cache/build; mkdir -p "$store" "$dir"
sum() { find $src -type f -print0 | sort -z | xargs -0 sha1sum | sha1sum | cut -c1-40; }
now=$(sum); have=$store/$kind-$now; mark=$dir/.$kind.from
made() { for f in $files; do [ -f "$dir/$f" ] || return 1; done; }
ready() { [ "$(cat "$mark" 2>/dev/null)" = "$now" ] && made; }
if ready; then return 0; fi
# Whoever has to build takes the slot of tools/run.sh first and the locks afterwards: the other way round, a job that holds the slot and wants the lock would wait for ever.
[ -f "$have.ok" ] || [ -n "${CONTAINER_HELD:-}${CONTAINER_QUIET:-}" ] || exec tools/run.sh build 6G tools/shared.sh "${all[@]}"
exec 5>"$dir/.$kind.lock"; flock 5; if ready; then return 0; fi
take() { [ -f "$have.ok" ] || return 1; for f in $files; do cp "$have.$f" "$dir/.$f.new" && mv "$dir/.$f.new" "$dir/$f" || return 1; done; echo "$now" > "$mark"; echo "$kind: from the shared store"; }
: > "$mark"; if take; then return 0; fi
exec 4>"$have.lock"; flock 4; if take; then return 0; fi # somebody else has built it meanwhile
"$@" 4>&- 5>&-
[ "$(sum)" = "$now" ] || { echo "$kind: sources changed during the build, so it is not kept"; return 0; }
for f in $files; do cp "$dir/$f" "$have.$f.new"; mv "$have.$f.new" "$have.$f"; done; : > "$have.ok"; echo "$now" > "$mark"; echo "$kind: built"
}
main "$@"
