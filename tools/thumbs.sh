#!/usr/bin/env bash
# Take the gallery's pictures with the real engine: tools/thumbs.sh [--force] [--places | --everywhere] [design-id ...]    (all homes whose picture is out of date when none is named)
# Each home from its hero view in the setting that tools/thumb-settings.json gives it. Writes public/assets/thumbs/<id>.webp (1280x800), -s (640x400), -l (2560x1600), <id>.json (exact camera and setting), then designs/index.json. --places takes the ten small pictures of the setting picker instead. --everywhere takes every home in every place, summer and winter (1920x1200 and a small one, <id>@<place>-<season>.webp), so that the whole gallery can move to the desert or into the snow; about 5 s a picture.
set -euo pipefail
cd "$(dirname "$0")/.."; ids=""; for a in "$@"; do case $a in --*) ;; *) ids="$ids $a";; esac; done; [ -n "${NOPREP:-}" ] || DESIGNS="$ids" tools/prep.sh
exec node tools/thumbs.mjs "$@"
