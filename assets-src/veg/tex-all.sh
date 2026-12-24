#!/usr/bin/env bash
# bark sets
cd "$(dirname "$0")/../.." || exit 1
b() { d=assets-src/cache/texture/$2; python3 assets-src/veg/bark.py "$1" "$d/diffuse.jpg" "$d/nor_gl.jpg" "$d/arm.jpg" "$3" "$4" "$5" 1024; }
b pine pine_bark 1.0 1.0 1.0
b fir bark_brown_02 0.9 0.9 0.95
d=assets-src/cache/texture/jolcham_oak_bark_01; python3 assets-src/veg/bark.py oak $d/diffuse.jpg $d/nor_gl.jpg $d/arm.jpg 1 1 1 2048 x2
python3 assets-src/veg/bark.py moss assets-src/cache/acg/Moss002_2k/diffuse.jpg assets-src/cache/acg/Moss002_2k/nor_gl.jpg assets-src/cache/acg/Moss002_2k/ao.jpg 1.05 .72 2.6 512
python3 assets-src/veg/skins.py
python3 assets-src/veg/rocks.py --tex
