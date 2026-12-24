#!/usr/bin/env bash
# Measure without our own noise: waits until everybody's heavy jobs have ended, holds all slots of tools/run.sh, runs the command, lets go. Everything stays inside the cap.
# usage: tools/quiet.sh <command...>     The command gets one free chrome slot (so tools/shot.sh and friends work; build and bake beforehand and set NOPREP=1).
# At most 4 minutes (QUIET_MAX seconds), because everybody else waits. Other projects on the machine still run: print the load beside every number.
set -euo pipefail
dir=${XDG_RUNTIME_DIR:-/tmp}/container-slots; mkdir -p "$dir"; exec 7>"$dir/quiet"; flock 7
n=20; for s in chrome.2 chrome.3 chrome.4 blender.1 blender.2 blender.3 cpu.1 cpu.2 cpu.3 build.1 build.2; do eval "exec $n>\"$dir/$s\""; flock -w "${QUIET_WAIT:-900}" "$n" || { echo "slot $s did not come free"; exit 1; }; n=$((n + 1)); done
stat=/sys/fs/cgroup/user.slice/user-$(id -u).slice/user@$(id -u).service/container.slice/cpu.stat; t0=$(awk '/nr_throttled/{print $2}' "$stat"); p0=$(awk '/nr_periods/{print $2}' "$stat")
echo "quiet since $(date +%H:%M:%S), load $(cut -d' ' -f1-3 /proc/loadavg)"; rc=0
timeout -k 5 "${QUIET_MAX:-240}" "$@" 7>&- 20>&- 21>&- 22>&- 23>&- 24>&- 25>&- 26>&- 27>&- 28>&- 29>&- 30>&- || rc=$?
echo "load $(cut -d' ' -f1-3 /proc/loadavg), our share was full in $(($(awk '/nr_throttled/{print $2}' "$stat") - t0)) of $(($(awk '/nr_periods/{print $2}' "$stat") - p0)) periods"; exit $rc
