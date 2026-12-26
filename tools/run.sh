#!/usr/bin/env bash
# Run something heavy inside the project's shared resource slice, taking a slot first.
# usage: tools/run.sh <pool> <mem> <command...>     pools: chrome(4) blender(3) build(5) cpu(3) quick(4: type checks and other jobs under half a minute)
# The slice as a whole is capped (CPU 800 %, eight of 24 cores, or CONTAINER_CPU, or what tools/governor.py allows; 24 GB) because the machine is shared with the owner's other work.
# No session bus inside: with one, Chrome and snap programs (Blender) move themselves into a scope of their own, out of the cap.
set -euo pipefail
pool=$1; mem=$2; shift 2
case $pool in chrome) n=4;; blender) n=3;; build) n=5;; quick) n=4;; cpu) n=3;; *) echo "unknown pool $pool" >&2; exit 2;; esac
[ "$pool" = quick ] || [ -n "${CONTAINER_POOLS:-}" ] || { pool=heavy; n=3; } # three heavy jobs at a time over all checkouts, whatever their kind; CONTAINER_POOLS=1 brings the separate pools back
dir=${CONTAINER_SLOTS:-${XDG_RUNTIME_DIR:-/tmp}/container-slots}; mkdir -p "$dir"
quota=CPUQuota=${CONTAINER_CPU:-800}%; [ -n "$(find "$dir/governor" -newermt '-60 seconds' 2>/dev/null)" ] && quota= # tools/governor.py steers it
systemctl --user set-property --runtime container.slice $quota MemoryMax=24G MemorySwapMax=2G 2>/dev/null || true
go() { exec systemd-run --user --scope -q --slice=container.slice -p MemoryMax="$mem" -p MemorySwapMax=0 env CONTAINER_HELD=1 DBUS_SESSION_BUS_ADDRESS=unix:path=/nonexistent/bus PULSE_SERVER=unix:/nonexistent/pulse PIPEWIRE_REMOTE=/nonexistent/pipewire SDL_AUDIODRIVER=dummy nice -n ${CONTAINER_NICE:-19} "$@"; }
[ -n "${CONTAINER_QUIET:-}" ] && [ "$CONTAINER_QUIET" = "$(cat "$dir/quiet" 2>/dev/null)" ] && go "$@" # inside tools/quiet.sh, which holds every slot for us
[ -n "${CONTAINER_HELD:-}" ] && exec "$@" # inside another job: it holds the slot, and its limits hold for this too
exec 6>"$dir/$pool.queue"; flock 6 # first come, first served: only the head of the queue looks for a slot
while :; do
  for i in $(seq 1 $n); do
    exec 9>"$dir/$pool.$i"
    if flock -n 9; then
      exec 6>&-
      go "$@"
    fi
    exec 9>&-
  done
  sleep 1
done
