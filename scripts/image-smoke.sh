#!/usr/bin/env bash
# Checks a built image: its platform and size, that it serves the app and keeps games in its volume.
# Usage: scripts/image-smoke.sh <image> [base path, default /four-banners]. Needs docker, curl, jq.
set -euo pipefail

image=$1
base=${2-/four-banners}
name=fb-smoke-$$
volume=fb-smoke-data-$$
max_bytes=$((400 * 1000 * 1000))

cleanup() {
  docker rm -f "$name" >/dev/null 2>&1 || true
  docker volume rm "$volume" >/dev/null 2>&1 || true
}
trap cleanup EXIT

fail() {
  echo "image-smoke: $*" >&2
  docker logs "$name" >&2 2>/dev/null || true
  exit 1
}

start() {
  docker run -d --name "$name" -p 127.0.0.1::3000 -v "$volume:/data" "$image" >/dev/null
  url="http://$(docker port "$name" 3000/tcp | head -n 1)$base"
  local deadline=$((SECONDS + 15))
  until curl -fsS -o /dev/null --max-time 2 "$url" 2>/dev/null; do
    ((SECONDS < deadline)) || fail "no answer within 15 s"
    sleep 0.5
  done
}

arch=$(docker image inspect -f '{{.Os}}/{{.Architecture}}' "$image")
# PLATFORM overrides the expected platform, for trying a native build on another machine.
[[ $arch == "${PLATFORM:-linux/amd64}" ]] || fail "platform is $arch"
# Measured inside the container: `docker image inspect` gives the compressed size on some hosts.
size=$(docker run --rm --user 0 --entrypoint du "$image" -sxB1 / | cut -f1)
((size <= max_bytes)) || fail "image is $size bytes"

start
[[ $(docker exec "$name" id -u) == 1000 ]] || fail "not running as uid 1000"
asset=$(curl -fsS "$url" | grep -o "$base/_next/static/[^\"']*\.js" | head -n 1)
[[ -n $asset ]] || fail "the page names no asset"
curl -fsS -o /dev/null "${url%"$base"}$asset" || fail "asset $asset is not served"

created=$(curl -fsS -H 'content-type: application/json' \
  -d '{"humanName":"Ana","aiCount":2}' "$url/api/games")
id=$(jq -r .gameId <<<"$created")
token=$(jq -r .seatToken <<<"$created")
before=$(curl -fsS -H "authorization: Bearer $token" "$url/api/games/$id" | jq -S .view)

docker rm -f "$name" >/dev/null
start
after=$(curl -fsS -H "authorization: Bearer $token" "$url/api/games/$id" | jq -S .view)
[[ $before == "$after" ]] || fail "the game changed across containers"
move=$(jq -r '.update.legalMoves[0].id' <<<"$created")
version=$(curl -fsS -H "authorization: Bearer $token" -H 'content-type: application/json' \
  -d "{\"version\":0,\"moveId\":\"$move\",\"clientRequestId\":\"smoke\"}" \
  "$url/api/games/$id/moves" | jq .version)
[[ $version == 1 ]] || fail "the move was not saved"
docker logs "$name" 2>&1 | grep -q 'cleanup scheduled' || fail "cleanup was not scheduled"

echo "image-smoke: ok ($arch, $size bytes, $url)"
