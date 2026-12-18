#!/usr/bin/env bash
# Builds dist/wrapped-for-odoo-<version>-{chrome,firefox}.zip: each browser gets the background key it supports.
set -euo pipefail
cd "$(dirname "$0")"
version=$(python3 -c "import json; print(json.load(open('manifest.json'))['version'])")
rm -rf dist && mkdir -p dist

for target in chrome firefox; do
  stage="dist/$target"
  mkdir -p "$stage"
  cp -r background.js src "$stage/"
  [ -d icons ] && cp -r icons "$stage/"
  python3 - "$target" > "$stage/manifest.json" <<'EOF'
import json, sys
manifest = json.load(open('manifest.json'))
if sys.argv[1] == 'chrome':
    manifest['background'] = {'service_worker': 'background.js'}
    manifest.pop('browser_specific_settings')
else:
    manifest['background'] = {'scripts': ['background.js']}
print(json.dumps(manifest, indent=2))
EOF
  (cd "$stage" && zip -qr "../wrapped-for-odoo-$version-$target.zip" .)
  rm -rf "$stage"
done
ls -la dist
