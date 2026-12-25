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

## D-004: One-move scoring in `heuristic-v1` (Iteration 2)
Context: each card must be committed to a pile while rivals' cards are hidden.
Decision: score each legal move as the chance of winning that position, minus 0.6 x the card's mean
chance over all open positions, minus 0.3 x the hand's mean chance at that position.
Rejected: planning the whole hand greedily and then placing from the plan (no stronger); a bonus for
the value of the position a move unlocks (weaker); a tunable share of rival cards per pile (no
measurable effect).
Consequences: under 10 ms per decision; the two weights are tuning constants.

## D-005: Weights tuned against the heuristic itself as well as random (Iteration 2)
Context: with 2 players, a larger position weight (0.75) scores better against `random-v1` but loses
to lower values in head-to-head games at 3 to 6 players.
Decision: keep 0.3, strong head to head and still far above random.
Rejected: maximising the margin over random alone; weights per player count.
Consequences: compare future strategies with `heuristic-v1`, not only with `random-v1`.
