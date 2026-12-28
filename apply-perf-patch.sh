#!/usr/bin/env bash
# Applies the 90 FPS optimization changes (modified files) on top of the
# perf/90fps-governor-pbr-textures-nitro branch and removes the payload.
#
# Usage (from the repo root, on this branch):
#   bash apply-perf-patch.sh
set -euo pipefail
cd "$(dirname "$0")"

if grep -q "fpsGovernor" src/game/engine.ts; then
  echo "Patch already applied to src/game/engine.ts — nothing to do."
  exit 0
fi

cat .perf/part_00 .perf/part_01 .perf/part_02 .perf/part_03 \
  | tr -d '\n' | base64 -d | gunzip -c > /tmp/90fps-optimization.patch

EXPECTED=669e7b89da345436a0f979ba62458624e28448c4facd32a96ef453c81ea3876f
ACTUAL=$(sha256sum /tmp/90fps-optimization.patch | cut -d' ' -f1)
if [ "$ACTUAL" != "$EXPECTED" ]; then
  echo "Patch checksum mismatch: expected $EXPECTED got $ACTUAL" >&2
  exit 1
fi

git apply --check /tmp/90fps-optimization.patch
git apply /tmp/90fps-optimization.patch
rm -rf .perf

echo "Applied 9 modified files:"
git status --short
echo
echo "Verify with:"
echo "  npx tsc --noEmit"
echo "  node --import tsx --test src/game/*.test.ts"
echo "  npm run build"
