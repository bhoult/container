#!/usr/bin/env bash
# bark sets
cd "$(dirname "$0")/../.." || exit 1
b() { d=assets-src/cache/texture/$2; python3 assets-src/veg/bark.py "$1" "$d/diffuse.jpg" "$d/nor_gl.jpg" "$d/arm.jpg" "$3" "$4" "$5" 1024; }
b pine pine_bark 1.0 1.0 1.0
b fir bark_brown_02 0.9 0.9 0.95
