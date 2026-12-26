# Spec 07 — Image delivery (milestone 6)

Status: READY
Parents: [04-service-frozen.md](./04-service-frozen.md), [05-ui-frozen.md](./05-ui-frozen.md),
[06-visual-design-frozen.md](./06-visual-design-frozen.md), [01-scaffold-frozen.md](./01-scaffold-frozen.md).

## Purpose

The game runs only from a checkout. This spec publishes it as a Docker image on the GitHub Container
Registry, so that a separate deployment repository can run it behind a shared proxy under
`/four-banners`, keeping its games in a volume.

"The reference" is `la-podrida-game` at `/Users/fede/devel/fclabs/la-podrida-game`; its `Dockerfile`,
`.dockerignore`, `next.config.ts` and `.github/workflows/docker.yml` are the source to port. Where
this spec and the reference differ, this spec wins.

## Scope

**In:** base path support, `Dockerfile`, `.dockerignore`, a publish workflow (with a manual
`workflow_dispatch` trigger, as the reference), an image check in CI, and documentation in
`docs/development.md` and `README.md`: image name and tags, `docker run` with the volume, uid 1000,
the build argument, and that a proxy must forward `/four-banners` unstripped.

**Out:** running or deploying the image, TLS, proxy configuration, `arm64` images, health endpoint,
changing the package's visibility on GitHub, image signing or scanning.

## Actors

| Actor | Description | Permissions |
|---|---|---|
| Publish workflow | GitHub Actions on `main` and `v*` tags | `contents: read`, `packages: write` |
| Operator | Runs the image (in the deployment repository) | Sets the variables of spec 04, mounts `/data` |

## Functional requirements

**FR-701** (Must) — Given a build with `NEXT_PUBLIC_BASE_PATH` set (for example `/four-banners`),
when the app is served, then pages, assets, links and the client's API calls are all under that path.
Unset or empty, everything is at the root as today. The value is fixed at build time.

**FR-702** (Must) — Given the `Dockerfile`, when it is built with no build argument, then the app is
built with base path `/four-banners`; `--build-arg NEXT_PUBLIC_BASE_PATH=` builds it for the root.

**FR-703** (Must) — Given the image, when a container starts with no configuration, then the server
listens on port 3000 on all interfaces, runs as a non-root user (uid 1000), uses the `file` store at
`/data` (declared as a volume) and runs the retention cleanup of spec 04.

**FR-704** (Must) — Given a game saved in a volume mounted at `/data`, when the container is removed
and a new one starts on the same volume, then the game reads the same and can be continued.

**FR-705** (Must) — Given a push to `main`, when the publish workflow ends, then
`ghcr.io/fclabs/four-banners-game` has the image tagged `latest` and with the full commit SHA.

**FR-706** (Must) — Given a pushed tag `vX.Y.Z`, when the workflow ends, then the image is also tagged
`X.Y.Z`; `latest` moves only on `main` (the workflow sets `flavor: latest=false`, because the tag
action would otherwise add it to version tags).

**FR-707** (Must) — Given a pull request, when CI runs, then a job builds the image without pushing
it, checks its architecture and size (NFR-701), starts it on an empty volume, fails if no answer
arrives within 15 s (NFR-702), fetches `/four-banners` and one `_next/static` asset the page names,
creates a game, replaces the container, reads the game again and makes one move; `CI gate` fails if
the job fails.

## Business rules

| ID | Rule | Rationale | Exceptions |
|---|---|---|---|
| BR-701 | The image holds no game data, secret, `.env*` file, test, spec or development dependency | Small and safe to publish from a public repository | none |
| BR-702 | No change to the HTTP contract, rules or stored data | Delivery only | the path prefix of FR-701 |

## Non-functional requirements

- **NFR-701** The image is `linux/amd64` only and at most 400 MB uncompressed.
- **NFR-702** A container answers its first request within 15 s of starting on a CI runner.
- **NFR-703** `typecheck`, `lint`, `test`, `build`, `test:restart` and `test:sim` pass with
  `NEXT_PUBLIC_BASE_PATH` unset. No new npm dependency.

## Data & interfaces

- Image: `ghcr.io/fclabs/four-banners-game`, port `3000`, volume `/data`, base path `/four-banners`
  (page `http://<host>:3000/four-banners`, API `…/four-banners/api/games`).
- Base image `node:24-slim`, Next.js `standalone` output, switched on only for the image build (`DOCKER_BUILD=1`),
  because `pnpm start` and `test:restart` use `next start`.
- Build argument and variable: `NEXT_PUBLIC_BASE_PATH`.
- Runtime variables and defaults per `04-service-frozen.md`; the image sets `STORAGE_DRIVER=file`,
  `FILE_STORE_DIR=/data`, `PORT=3000`, `HOSTNAME=0.0.0.0`, `NODE_ENV=production`.
- A host directory mounted at `/data` must be writable by uid 1000 (documented).

## Verification criteria

- VC-701: unit test — with the base path set, the three API calls go to `/four-banners/api/games…`;
  unset, to `/api/games…`.
- VC-702: run the default image → `/four-banners` shows the page with its styles and fonts, a game can
  be played in a browser, a reload resumes it, and `/` answers 404; a root build serves `/`.
- VC-703: `docker inspect` and `id` → port 3000, volume `/data`, uid 1000; the log shows
  `cleanup scheduled`; games appear under `/data`.
- VC-704: create a game, `docker rm -f`, run a new container on the same volume → the same view, and
  a move succeeds.
- VC-705: after merge, the workflow run succeeds and the registry holds `latest` and the SHA tag; the
  pulled image passes VC-704.
- VC-706: the workflow's tag rules produce `X.Y.Z` for `v*` tags and `latest` only for the default
  branch, with `flavor: latest=false` (checked by reading the workflow).
- VC-707: the CI job, with every step of FR-707, passes on the pull request and is listed in
  `CI gate`'s `needs`.
- VC-708: listing the image's `/app` and size → no `tests`, `specs`, `.data` or development
  dependencies and no `.env*` file (the build context excludes them); architecture `amd64`; size at most 400 MB.
- VC-709: the six commands of NFR-703 pass; `package.json` dependencies are unchanged.

Coverage: FR-701→VC-701, 702; 702→702; 703→703; 704→704; 705→705; 706→706; 707→707; BR-701→708;
BR-702→709; NFR-701→708; NFR-702→707; NFR-703→709.

## Open Questions

None.

## Assumptions

- The package's visibility is whatever GitHub gives a first publish; the owner changes it by hand if
  the deployment needs anonymous pulls.
