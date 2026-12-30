#!/bin/bash
# Starts guardmech the way the release image does: the binary, run_guardmech.sh and dist in one directory.
set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
root=$(dirname "$here")
dist=${E2E_DIST:-$root/frontend/dist}
work=$here/.runtime

if [ ! -f "$dist/index.html" ]; then
  echo "$dist/index.html not found. Run 'npm run build' in frontend first." >&2
  exit 1
fi

rm -rf "$work"
mkdir "$work"
cp -R "$dist" "$work/dist"
cp "$root/backend/run_guardmech.sh" "$work/"

cd "$root/backend"
go build -o "$work/guardmech" ./cmd/guardmech
go run ./cmd/e2e-setup "$root/schema.sql" > "$work/session.json"

cd "$work"
exec /bin/bash -e ./run_guardmech.sh
