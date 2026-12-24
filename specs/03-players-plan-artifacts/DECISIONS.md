# Decisions

## D-001: `--strategies` defaults to `DEFAULT_STRATEGY` (Iteration 1)
Context: the spec's default is `heuristic-v1`, which does not exist until iteration 2.
Decision: the parser uses `DEFAULT_STRATEGY`.
Rejected: the literal `heuristic-v1`, which would make `pnpm simulate` fail now.
Consequences: the spec's default holds once iteration 2 changes `DEFAULT_STRATEGY`.

## D-002: The match runner seats AIs through `Player` (Iteration 1)
Context: time only inside `choose` has to be measured.
Decision: `playMatch` wraps each strategy in a timing one and calls `requestDecision`.
Rejected: calling `choose` directly, which would bypass the interface the service will use.
Consequences: every simulated game exercises the player interface.

## D-003: Own option parser (Iteration 1)
Context: each usage problem needs one clear line on stderr.
Decision: `scripts/lib/cli.ts` reads `--name value` pairs and throws `UsageError`.
Rejected: `node:util` `parseArgs`, whose messages are not ours to shape.
Consequences: `--name=value` is not accepted; a value may not start with `--`; a repeated option
takes its last value; strategies beyond the player count are checked but not seated.
