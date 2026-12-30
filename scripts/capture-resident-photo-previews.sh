#!/usr/bin/env bash
set -euo pipefail

PREVIEW_URL="${NARGIS_RESIDENT_PREVIEW_URL:-https://fix-resident-inline-more-brand-photo-bg-v1.elnargis.pages.dev}"
OUT="artifacts/resident-photo-screenshots"
mkdir -p "$OUT"

ready=0
for attempt in $(seq 1 36); do
  html="$(curl -fsS "$PREVIEW_URL" 2>/dev/null || true)"
  if [[ -n "$html" ]]; then
    assets="$(printf '%s' "$html" | grep -oE '(src|href)="[^"]+\.(js|css)(\?[^"]*)?"' | cut -d '"' -f2 || true)"
    for asset in $assets; do
      case "$asset" in
        http*) asset_url="$asset" ;;
        /*) asset_url="$PREVIEW_URL$asset" ;;
        *) asset_url="$PREVIEW_URL/$asset" ;;
      esac
      asset_content="$(curl -fsS "$asset_url" 2>/dev/null || true)"
      if [[ "$asset_content" == *"resident-square-media"* ]]; then
        ready=1
        break
      fi
    done
  fi
  [[ "$ready" -eq 1 ]] && break
  sleep 10
done

if [[ "$ready" -ne 1 ]]; then
  echo "Preview did not serve the shared square-media build in time: $PREVIEW_URL" >&2
  exit 1
fi

capture(){
  local width="$1" height="$2" slug="$3" route="$4"
  npx --yes playwright@1.56.1 screenshot --browser chromium --viewport-size "$width,$height" --wait-for-timeout 9000 --full-page "$PREVIEW_URL/$route" "$OUT/$width-$slug.png"
}

while read -r width height; do
  capture "$width" "$height" "directory-favorites" "#directory-ui"
  capture "$width" "$height" "lamma-mama" "#store/281d1c48-585c-4268-b5af-7ddbbb6baf12"
  capture "$width" "$height" "mohamed-suleiman" "#store/f337bea2-8e60-4fd9-b4db-5228096fa99b"
  capture "$width" "$height" "ghazal-fragrances" "#store/f7b3e3a6-ec4f-4318-8c97-b56cea3a454f"
  capture "$width" "$height" "women-clothing-no-photo" "#store/b23cfd6a-f2c3-4b19-a67f-d552becd6fd8"
  capture "$width" "$height" "ramadan-curtains-offer" "#listing/offer/e95c87e0-a99e-4e71-845c-1578cdd114f0"
done <<EOF
360 800
390 844
EOF

echo "Captured 12 real-data Resident Preview screenshots in $OUT"
