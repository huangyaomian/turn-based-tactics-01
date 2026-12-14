#!/usr/bin/env bash
# Retake the four entry screenshots: real headless-Chrome renders of the
# game's deterministic ?shot= scenes, 1280x720 JPEGs under 256 KiB each.
# Usage: bash tools/shot.sh [seed]
set -euo pipefail
cd "$(dirname "$0")/.."
SEED="${1:-7}"
mkdir -p screenshots
node tools/shot.mjs "$SEED"
for name in 1-cover 2-forecast 3-nova 4-victory; do
  python3 - "$name" <<'PY'
import os, sys
from PIL import Image
name = sys.argv[1]
img = Image.open(f"/tmp/ember-shots/{name}.png").convert("RGB")
assert img.size == (1280, 720), img.size
for quality in (88, 82, 76, 70, 62):
    img.save(f"screenshots/{name}.jpg", quality=quality, optimize=True)
    if os.path.getsize(f"screenshots/{name}.jpg") <= 256 * 1024:
        break
print(name, os.path.getsize(f"screenshots/{name}.jpg"), "bytes")
PY
done
ls -l screenshots/
