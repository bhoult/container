#!/usr/bin/env bash
# Screenshots of the running app or any page, on the real GPU, silent and capped. See tools/shot.mjs for options. NOPREP=1 skips bringing wasm and baked light up to date.
# Light is baked only for the homes that the states file or the address names; DESIGNS="id1 id2" chooses by hand, DESIGNS=all takes every home.
cd "$(dirname "$0")/.."
if [ -z "${NOPREP:-}" ]; then
  if [ -z "${DESIGNS:-}" ]; then
    text="$*"; prev=""; for a in "$@"; do [ "$prev" = "--states" ] && [ -f "$a" ] && text="$text $(cat "$a")"; prev=$a; done
    for f in designs/*.json; do id=$(basename "$f" .json); [ "$id" = index ] && continue; if grep -qE "(^|[^a-z0-9-])$id([^a-z0-9-]|$)" <<<"$text"; then DESIGNS="${DESIGNS:-} $id"; fi; done
    if [ -z "${DESIGNS:-}" ]; then case "$text" in *--page*) DESIGNS=none;; *) DESIGNS=all;; esac; fi
  fi
  DESIGNS="$DESIGNS" tools/prep.sh || exit 1
fi
exec tools/run.sh chrome 5G timeout -k 5 "${SHOT_TIMEOUT:-300}" node tools/shot.mjs "$@"
