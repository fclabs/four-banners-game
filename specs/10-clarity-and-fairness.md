# Spec 10 — Clearer table, fair round plan

Status: IMPLEMENTED
Owner: Federico Castañeda
Last updated: 2026-12-28

## Purpose

Make the screen say why things happen, give every player the same number of deals, and offer a
short game. Where this spec disagrees with specs 01–09, this spec wins.

## Rules

- **Full game:** hands of 3, 4, 5, … cards, one more each round. The number of rounds is the
  largest multiple of the player count that fits under the largest hand (2 players 10, 3: 9, 4: 8,
  5: 5, 6: 6).
- **Short game:** one round per player, hand sizes spread evenly from 3 to the largest hand,
  halves rounded up (4 players: 3, 6, 9, 12). With 6 players it equals the full game.
- **Pile limit:** `min(piles, cards − piles + 1)`. Only the number shown changes (4 cards: 2);
  the legal moves are the same as before.
- Saved games of the previous version are not continued (`ENGINE_VERSION` 3).

## Interface

1. `Cómo se juega` opens at its start, is also in the game header, and has a worked example.
2. The round's trump is named in the header and announced in the status line of a new round.
3. A resolved pile marks its winning cards, dims the others and lists each position with the reason:
   won by trump, won by lead suit, a lone card, or neither suit.
4. A replayed round ends with a summary that stays until `Siguiente ronda` (`Ver resultado` after
   the last one).
5. Position numbers are badges, apart from the rank.
6. Card counts carry a label; the hand count is hidden during a battle.
7. Each pile shows the player's cards against its limit, and says why it takes no card.
8. Below 768 px each row shows the seat's score.
9. Round 1 shows a hint about positions.

The UI still decides no rule: the limit comes in `view.maxPerPile` and `round-started`.

## Out of scope

Changing who places first or leads pile 1: it is measured and reported only.
