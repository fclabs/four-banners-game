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
