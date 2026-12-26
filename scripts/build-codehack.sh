#!/usr/bin/env bash
# Baut CodeHack (apps/codehack) nach public/codehack/ (gitignored), von dort kommt es ins
# Homepage-Image. Braucht Node 26 und, falls der C#-Teil noch fehlt, das .NET SDK 10 mit dem
# Workload wasm-tools.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
target="${root}/public/codehack"

cd "${root}/apps/codehack"
npm ci --no-audit --no-fund
# In der CI liegt der C#-Teil meist schon im Cache, siehe .github/actions/codehack.
[ -f public/_framework/dotnet.js ] || npm run build:runner
npm run build

# prototype.html ist nur für Tests da. Komprimiert wird in Traefik.
rm -rf "${target}"
mkdir -p "${target}"
cp -R dist/. "${target}/"
rm -f "${target}"/prototype.html "${target}"/assets/prototype-* "${target}"/_framework/*.br "${target}"/_framework/*.gz
echo "CodeHack liegt in ${target}"
