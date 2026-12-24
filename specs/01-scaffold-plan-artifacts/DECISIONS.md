# Decisions

## D-001: Minimal Next.js config (Iteration 1)
**Context**: The reference `next.config.ts` carries base path, standalone output and dev origins.
**Decision**: Keep only `agentRules: false`, so `next dev` writes no untracked `AGENTS.md` (FR-013).
**Rejected**: Base path (spec D-5), standalone output (Docker is milestone 6), dev origins (not needed).
**Consequences**: Milestone 6 adds standalone output with the Dockerfile.

## D-002: No pnpm-workspace.yaml (Iteration 1)
**Context**: pnpm may ask for build-script approval settings.
**Decision**: Omit the file; `pnpm@10.15.1` installed without asking and the reference has none.
**Rejected**: Adding an approval list pre-emptively.
**Consequences**: Add it if a later dependency needs a build script.

## D-003: Only core layers are closed to non-layer paths (Iteration 2)
**Context**: BR-001 forbids core layers every other internal path; BR-002 only lists which layers
the outer layers may import and says nothing about `src/config` or other non-layer paths.
**Decision**: `externals` in a layer's policy marks it as core (closed). Outer layers are
restricted only in the layers and `fs` modules they import. The reference's `config` flag and
`score` layer are dropped.
**Rejected**: A per-layer `config` flag, which would only repeat what `externals` already says.
**Consequences**: A new core layer must set `externals`; `src/config` is open to outer layers.
