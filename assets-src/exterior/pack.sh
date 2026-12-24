#!/usr/bin/env bash
# Pack the raw exports of the named models with the options each model asked for.   assets-src/exterior/pack.sh name...
cd "$(dirname "$0")/../.." || exit 1
R=assets-src/cache/raw
for n in "$@"; do
  o=$(node -e 'const p=JSON.parse(require("fs").readFileSync(process.argv[1]));const a=[];for(const k of ["proxy","tex","ratio"])if(p[k])a.push("--"+k,p[k]);if(p.noproxy)a.push("--no-proxy");console.log(a.join(" "))' "$R/$n.pack.json") || continue
  node tools/pack-glb.mjs "$R/$n.glb" "public/assets/models/$n.glb" $o 2>&1 | grep -v "^prune\|^quantize\|^dedup" || echo "FAILED $n"
  # a model that must stay out of the light bake gets an empty proxy (header only), so loaders still find a file
  case "$o" in *--no-proxy*) printf 'PRX1\0\0\0\0\0\0\0\0' > "public/assets/models/$n.prx";; esac
done
