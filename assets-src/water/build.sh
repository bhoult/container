#!/usr/bin/env bash
# Bakes the creek and lake places: assets-src/water/build.sh <mountains|near|shore|far> <creek|lake>. Work files go to assets-src/cache/world/, results to public/assets/world/.
set -euo pipefail
cd "$(dirname "$0")/../.."; c=assets-src/cache/world; mkdir -p $c; b=$1; [ $c/$b -nt assets-src/water/$b.rs ] && [ $c/$b -nt assets-src/water/places.rs ] && [ $c/$b -nt assets-src/water/common.rs ] && [ $c/$b -nt assets-src/water/stone.rs ] || rustc --edition 2021 -A warnings -O -C target-cpu=native -o $c/$b assets-src/water/$b.rs
mkdir -p public/assets/world/$2; tools/run.sh cpu 6G $c/$b "$2" $c "${@:3}"
case $b in near|shore) gzip -9nf public/assets/world/$2/near.bin; gzip -9nf public/assets/world/$2/land.rlf;;   far) gzip -9nf public/assets/world/$2/far.bin; node -e '
    const s = require("sharp"), fs = require("fs"); const [c, p] = process.argv.slice(1); (async () => { for (const [k, n, q] of [["shape", 2048, 88], ["cover", 1024, 88]]) { const i = await s(fs.readFileSync(`${c}/${p}-${k}.rgb`), { raw: { width: n, height: n, channels: 3 } }).webp({ quality: q, smartSubsample: true }).toFile(`public/assets/world/${p}/${k}.webp`); console.log(k, i.size); } })();' $c "$2";; esac
