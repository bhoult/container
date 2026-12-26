#!/usr/bin/env bash
# Fetch public/assets (models, textures, light, gallery pictures, about 670 MB), which is not in git but in a release of the GitHub repository. npm start calls this when the folder is missing.
#   tools/get-assets.sh            fetches when there is nothing yet; never overwrites a folder that is there
# To store a new version:  tar -C public --owner=0 --group=0 --numeric-owner --sort=name -cf container-assets.tar assets && gh release create assets-<n> container-assets.tar  and put its name here:
set -euo pipefail
TAG=assets-4; REPO=bhoult/container
cd "$(dirname "$0")/.."
if [ -e public/assets/models/index.json ]; then echo "public/assets is already there"; exit 0; fi
part=$(mktemp -d -p public .assets-XXXXXX); trap 'rm -rf -- "$part"' EXIT; echo "fetching the models and textures (about 670 MB) ..."
if command -v gh >/dev/null && gh auth status >/dev/null 2>&1; then gh release download "$TAG" -R "$REPO" -p container-assets.tar -O "$part/a.tar"; else curl -fL --progress-bar "https://github.com/$REPO/releases/download/$TAG/container-assets.tar" -o "$part/a.tar"; fi
(cd "$part" && sha256sum -c --quiet <(sed 's/container-assets.tar/a.tar/' ../../docs/assets.sha256)); tar -C "$part" -xf "$part/a.tar"
mkdir -p public/assets; rmdir public/assets; mv "$part/assets" public/assets; echo "done"
