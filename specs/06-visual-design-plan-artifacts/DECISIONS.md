# Decisions

## D-001 (Iteration 1): a choice that cannot be stored lives in `theme.ts`

A module variable, returned by `readTheme` while set and cleared by the next successful write. It
survives client navigation between `/` and `/game/[id]` and ends with a full reload (FR-604).

## D-002 (Iteration 1): pawn initials and outline are tokens

`--pawn-N-ink` (black for seats 0–3, white for 4 and 5) and `--pawn-outline` (per theme), so the
contrast test reads what the styles use. Seats 1 and 2 change from a light to a black initial.

## D-003 (Iteration 2): retry and notice sit beside the status line

In one flex row of at least 44 px, instead of overlaying: no height is added at 1280 × 800, no
layout shift, and nothing can be covered. They wrap under the status when there is no room.

## D-004 (Iteration 3): the resolving border is an outline

`outline: 2px solid var(--leader)` with an inset `--leader-edge` line, on the banner and cells: a
real border would add height and shift the table.

## D-005 (Iteration 4): wide card sizes start at 1024 px, not 768 px

At 768 px the side panel and the 190 px name column leave six piles about 48 px each, so the wider
gap and pawn clipped a `10` with its pawn. The compact sizes apply below 1024 px. The other
desktop rules (names, side panel) stay at 768 px.
