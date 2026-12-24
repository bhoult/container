#!/usr/bin/env bash
# look.sh out.png 'm=a,b&az=30' [WxH]   screenshot through view.html
cd "$(dirname "$0")/../.." && NOPREP=1 exec tools/shot.sh --page "assets-src/exterior/view.html?$2" --out "shots/$1" --size "${3:-1500x1000}"
