# Frozen: Spec 07 — Image delivery (milestone 6)

Source: `specs/07-image-delivery.md` (removed from the tree; read it with `git show 54fa7bd:specs/07-image-delivery.md`)
Status: SHIPPED
Frozen: 2026-12-26
PR / commit: https://github.com/fclabs/four-banners-game/pull/11 (merge 5ffe0eb); size check fixed in https://github.com/fclabs/four-banners-game/pull/12 (merge 9cd339d)

## Purpose

The game runs only from a checkout. This spec publishes it as a Docker image on the GitHub Container
Registry, so that a separate deployment repository can run it behind a shared proxy under
`/four-banners`, keeping its games in a volume.

"The reference" is `la-podrida-game` at `/Users/fede/devel/fclabs/la-podrida-game`; its `Dockerfile`,
`.dockerignore`, `next.config.ts` and `.github/workflows/docker.yml` are the source to port. Where
this spec and the reference differ, this spec wins.

## What it does
Usage guide: [docs/development.md](../docs/development.md). Code: `Dockerfile`, `.github/workflows/docker.yml`, `scripts/image-smoke.sh`.

- `NEXT_PUBLIC_BASE_PATH`, fixed at build time, moves pages, assets, links and API calls under that path; unset or empty serves the root.
- The image is built for `/four-banners` by default; an empty build argument builds for the root.
- With no configuration the container listens on port 3000 on all interfaces as uid 1000, stores games in `/data` (a volume) and runs retention cleanup.
- Games in the volume survive replacing the container.
- A push to `main` publishes `latest` and the full commit SHA; a `vX.Y.Z` tag also publishes `X.Y.Z` and does not move `latest`. The workflow can be run by hand and smoke-tests the published image.
- CI on pull requests builds the image and runs the smoke script (platform, size, start within 15 s, asset, game kept across containers, one move); `CI gate` requires it.

## Public interfaces / data

- Image: `ghcr.io/fclabs/four-banners-game`, port `3000`, volume `/data`, base path `/four-banners`
  (page `http://<host>:3000/four-banners`, API `…/four-banners/api/games`).
- Base image `node:24-slim`, Next.js `standalone` output, switched on only for the image build (`DOCKER_BUILD=1`),
  because `pnpm start` and `test:restart` use `next start`.
- Build argument and variable: `NEXT_PUBLIC_BASE_PATH`.
- Runtime variables and defaults per `04-service-frozen.md`; the image sets `STORAGE_DRIVER=file`,
  `FILE_STORE_DIR=/data`, `PORT=3000`, `HOSTNAME=0.0.0.0`, `NODE_ENV=production`.
- A host directory mounted at `/data` must be writable by uid 1000 (documented).

## Key decisions
- `latest=false` flavor in the tag action: it would otherwise move `latest` on version tags.
- The image holds no game data, secret, `.env*`, test, spec or development dependency: safe to publish from a public repository.
- Delivery only: no change to the HTTP contract (beyond the path prefix), rules or stored data.
- Size is measured with `du` inside the container: `docker image inspect` can report the compressed size.

## Known limits (still true at freeze)
- `linux/amd64` only, at most 400 MB uncompressed.
- First request answered within 15 s of starting on a CI runner.
- A proxy must forward `/four-banners` unstripped; `/` answers 404 on the default image.

## Deliberately excluded
Running or deploying the image, TLS, proxy configuration, `arm64`, a health endpoint, package visibility, image signing or scanning.
