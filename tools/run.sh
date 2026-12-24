#!/usr/bin/env bash
# Run something heavy inside the project's shared resource slice, taking a slot first.
# usage: tools/run.sh <pool> <mem> <command...>     pools: chrome(4) blender(3) build(2) cpu(3)
# The slice as a whole is capped (CPU 1000%, 24 GB) because the machine is shared with the owner's other work.
# No session bus inside: with one, Chrome and snap programs (Blender) move themselves into a scope of their own, out of the cap.
set -euo pipefail
pool=$1; mem=$2; shift 2
case $pool in chrome) n=4;; blender) n=3;; build) n=2;; cpu) n=3;; *) echo "unknown pool $pool" >&2; exit 2;; esac
dir=${XDG_RUNTIME_DIR:-/tmp}/container-slots; mkdir -p "$dir"
systemctl --user set-property --runtime container.slice CPUQuota=1000% MemoryMax=24G MemorySwapMax=2G 2>/dev/null || true
while :; do
  for i in $(seq 1 $n); do
    exec 9>"$dir/$pool.$i"
    if flock -n 9; then
      exec systemd-run --user --scope -q --slice=container.slice -p MemoryMax="$mem" -p MemorySwapMax=0 \
        env DBUS_SESSION_BUS_ADDRESS=unix:path=/nonexistent/bus PULSE_SERVER=unix:/nonexistent/pulse PIPEWIRE_REMOTE=/nonexistent/pipewire SDL_AUDIODRIVER=dummy nice -n 10 "$@"
    fi
    exec 9>&-
  done
  sleep 1
done
