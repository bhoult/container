#!/usr/bin/env bash
# assets-src/bath/look.sh out.png WxH name... : stack of four-view previews, one row per model
cd "$(dirname "$0")/../.."; out=$1; size=$2; shift 2; fs=()
for m in "$@"; do tools/shot.sh --page "model.html?m=$m" --out "shots/bath_tmp_$m.png" --size "$size" | grep -v '^shots'; fs+=("shots/bath_tmp_$m.png"); done
python3 - "$out" "${fs[@]}" <<'P'
import sys; from PIL import Image
I=[Image.open(f) for f in sys.argv[2:]]; W=Image.new('RGB',(I[0].width,sum(i.height for i in I))); y=0
for i in I: W.paste(i,(0,y)); y+=i.height
W.save(sys.argv[1])
P
rm -f "${fs[@]}"
