#!/usr/bin/env bash
# Measure without our own noise: takes its turn in every queue of tools/run.sh, waits until the running jobs have ended, holds all slots, runs the command alone, lets go. Everything stays inside the cap.
# usage: tools/quiet.sh <command...>     tools/run.sh (and so tools/shot.sh) inside the command starts at once, without queue or slot. Build and bake beforehand and set NOPREP=1.
# Everybody else waits meanwhile, so use it seldom: at most 5 minutes to get all slots (QUIET_WAIT seconds, then it gives up) and 4 minutes to run (QUIET_MAX). Other projects on the machine still run: print the load beside every number.
set -euo pipefail
grep -q CONTAINER_QUIET tools/run.sh 2>/dev/null || { echo "tools/run.sh here is too old for quiet runs: rebase on main and start this from the top of the worktree"; exit 1; }
dir=${CONTAINER_SLOTS:-${XDG_RUNTIME_DIR:-/tmp}/container-slots}; mkdir -p "$dir"; exec 7>>"$dir/quiet"; flock 7
fds=(7); end=$((SECONDS + ${QUIET_WAIT:-300})); slots=(heavy.queue heavy.{1..3} chrome.queue blender.queue cpu.queue build.queue quick.queue chrome.{1..4} blender.{1..3} cpu.{1..3} build.{1..5} quick.{1..4})
for s in "${slots[@]}"; do exec {fd}>"$dir/$s"; left=$((end - SECONDS)); flock -w $((left > 0 ? left : 0)) "$fd" || { echo "gave up: $s did not come free in time"; exit 1; }; fds+=("$fd"); done
echo $$ > "$dir/quiet"; export CONTAINER_QUIET=$$
stat=/sys/fs/cgroup/user.slice/user-$(id -u).slice/user@$(id -u).service/container.slice/cpu.stat; get() { awk -v k="$1" '$1==k{print $2}' "$stat"; }; t0=$(get nr_throttled); p0=$(get nr_periods)
echo "quiet since $(date +%H:%M:%S), load $(cut -d' ' -f1-3 /proc/loadavg)"; rc=0
( for f in "${fds[@]}"; do eval "exec $f>&-"; done; exec timeout -k 5 "${QUIET_MAX:-240}" "$@" ) || rc=$?
: > "$dir/quiet"
echo "load $(cut -d' ' -f1-3 /proc/loadavg), our share was full in $(($(get nr_throttled) - t0)) of $(($(get nr_periods) - p0)) periods"; exit $rc
