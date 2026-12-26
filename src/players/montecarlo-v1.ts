// The strong opponent. Rivals place their cards face down, so nothing this seat does can change where
// their cards end up: it samples how their piles may look when the round ends, estimates from the
// samples how often each of its cards wins each position, and then scores every legal placement by
// the best way of playing the rest of its hand after it.
import { DECK, SUITS, rankValue, suitOf, type Card, type Suit } from '../domain/cards';
import type { LegalMove, PlayerView, Rng } from '../domain/types';
import type { AIStrategy } from './types';

/** Sampled rounds per decision. Fixed, so that equal arguments give equal answers. */
const SAMPLES = 400;
/** How much a card's own strength counts against placing it now rather than later. */
const CARD_COST = 0.1;
/** What keeping a point from a rival is worth, next to scoring it. */
const DENIAL = 0.5;
/** How often, of 100, a rival's stronger card is taken to sit before a weaker one in a pile. */
const STRONG_FIRST = 80;

export interface RivalSample {
  seat: number;
  /** The cards placed in each pile so far, as many as the view counts there. */
  piles: Card[][];
  /** The cards still in hand. */
  hand: Card[];
}

/** The cards this seat cannot see: held or placed by rivals, or not dealt. */
function unseenCards(view: PlayerView): Card[] {
  const known = new Set<Card>([...view.hand, ...view.piles.flat()]);
  return DECK.filter((card) => !known.has(card));
}

/**
 * One way the rivals' cards could be dealt, with no card twice. Draws by reordering `deck`, which
 * must hold exactly the unseen cards.
 */
function dealRivals(view: PlayerView, deck: Card[], rng: Rng): RivalSample[] {
  let drawn = 0;
  const draw = (): Card => {
    const other = rng.int(drawn, deck.length - 1);
    const card = deck[other]!;
    deck[other] = deck[drawn]!;
    deck[drawn] = card;
    drawn += 1;
    return card;
  };
  return view.handCounts.flatMap((handCount, seat) =>
    seat === view.seat
      ? []
      : [
          {
            seat,
            piles: view.pileCounts[seat]!.map((count) => Array.from({ length: count }, draw)),
            hand: Array.from({ length: handCount }, draw),
          },
        ],
  );
}

export function sampleRivals(view: PlayerView, rng: Rng): RivalSample[] {
  return dealRivals(view, unseenCards(view), rng);
}

/**
 * Rearranges a sampled rival's piles the way opponents tend to place: trumps in the pile they trump
 * and stronger cards first. Cards placed at random would hide both, and the estimate would then
 * spend cards on piles and positions that rivals in fact hold.
 */
function arrange(done: Card[][], trumps: readonly Suit[], rng: Rng): void {
  const swap = (a: Card[], i: number, b: Card[], j: number) => {
    const card = a[i]!;
    a[i] = b[j]!;
    b[j] = card;
  };
  trumps.slice(0, done.length).forEach((trump, p) => {
    done[p]!.forEach((card, i) => {
      if (suitOf(card) === trump) return;
      for (const [q, other] of done.entries()) {
        const j = q === p ? -1 : other.findIndex((c) => suitOf(c) === trump);
        if (j >= 0) {
          swap(done[p]!, i, other, j);
          return;
        }
      }
    });
  });
  for (const pile of done) {
    for (let i = 1; i < pile.length; i += 1) {
      if (rankValue(pile[i]!) > rankValue(pile[i - 1]!) && rng.int(0, 99) < STRONG_FIRST) {
        swap(pile, i, pile, i - 1);
      }
    }
  }
}

/** The piles of a sampled rival once it has placed its whole hand. */
function finishRound(
  { piles, hand }: RivalSample,
  { pileCount, trumps }: PlayerView,
  rng: Rng,
): Card[][] {
  const done = piles.map((pile) => [...pile]);
  let next = 0;
  // Every pile ends with a card.
  for (const pile of done) {
    if (pile.length === 0 && next < hand.length) {
      pile.push(hand[next++]!);
    }
  }
  while (next < hand.length) {
    const open = done.filter((pile) => pile.length < pileCount);
    open[rng.int(0, open.length - 1)]!.push(hand[next++]!);
  }
  arrange(done, trumps, rng);
  return done;
}

/**
 * What card `c` of the hand is worth at position `k` of pile `p`: `base` counts the samples it wins
 * whatever the lead suit is, `side` those it wins only if the lead suit is its own.
 */
interface Table {
  base: Float64Array;
  side: Float64Array;
}

function estimate(view: PlayerView, rng: Rng): Table {
  const { hand, piles, trumps, pileCount, seats } = view;
  const players = seats.length;
  const leader = (view.dealer + 1) % players;
  const size = piles.length * pileCount * hand.length;
  const base = new Float64Array(size);
  const side = new Float64Array(size);
  const suits = hand.map((card) => SUITS.indexOf(suitOf(card)));
  const ranks = hand.map((card) => rankValue(card));
  // Taking a position that a rival would have won also keeps a point from them.
  const denial = DENIAL / (players - 1);
  const deck = unseenCards(view);
  const best = new Int8Array(SUITS.length);

  for (let sample = 0; sample < SAMPLES; sample += 1) {
    const rivals = dealRivals(view, deck, rng).map((rival) => ({
      seat: rival.seat,
      piles: finishRound(rival, view, rng),
    }));
    // The lead suit of pile 1, when a rival leads it.
    const led = rivals.find((rival) => rival.seat === leader)?.piles[0]![0];
    const lead = led === undefined ? -1 : SUITS.indexOf(suitOf(led));

    for (let p = 0; p < piles.length; p += 1) {
      const trumpSuit = trumps[p];
      const trump = trumpSuit === undefined ? -1 : SUITS.indexOf(trumpSuit);
      for (let k = piles[p]!.length; k < pileCount; k += 1) {
        best.fill(-1);
        let contested = false;
        for (const rival of rivals) {
          const card = rival.piles[p]![k];
          if (card !== undefined) {
            contested = true;
            const suit = SUITS.indexOf(suitOf(card));
            best[suit] = Math.max(best[suit]!, rankValue(card));
          }
        }
        const trumped = trump >= 0 && best[trump]! >= 0;
        const offset = (p * pileCount + k) * hand.length;
        for (let c = 0; c < hand.length; c += 1) {
          const suit = suits[c]!;
          if (!contested) {
            base[offset + c]! += 1;
          } else if (suit === trump) {
            if (ranks[c]! > best[suit]!) {
              base[offset + c]! += 1 + denial;
            }
          } else if (!trumped && ranks[c]! > best[suit]!) {
            // In pile 1 behind a rival leader the lead suit of this sample is known.
            if (p === 0 && lead >= 0) {
              if (suit === lead) {
                base[offset + c]! += 1 + denial;
              }
            } else {
              side[offset + c]! += 1 + denial;
            }
          }
        }
      }
    }
  }
  return { base, side };
}

/** The hand cards, by index, that are still to go into each pile, in the order they would go. */
type Plan = number[][];

function planner(view: PlayerView, { base, side }: Table) {
  const { hand, piles, pileCount } = view;
  const leads = view.seat === (view.dealer + 1) % view.seats.length;
  const suits = hand.map((card) => suitOf(card));

  /** The worth of pile `p` once `added` follows the cards already in it. */
  const pileValue = (p: number, added: readonly number[]): number => {
    const placed = piles[p]!;
    // The lead suit of pile 1 is this seat's first card there when it leads; otherwise a guess.
    const first = leads && p === 0 ? (placed[0] ?? hand[added[0]!]) : undefined;
    const leadSuit = first === undefined ? null : suitOf(first);
    let total = 0;
    for (let i = 0; i < added.length; i += 1) {
      const c = added[i]!;
      const at = (p * pileCount + placed.length + i) * hand.length + c;
      const share = leadSuit === null ? 1 / SUITS.length : suits[c] === leadSuit ? 1 : 0;
      total += base[at]! + share * side[at]!;
    }
    return total / SAMPLES;
  };

  const room = (p: number, plan: Plan) => pileCount - piles[p]!.length - plan[p]!.length;

  /** Fills `plan` with `cards`, one at a time where it gains most, empty piles first. */
  const fill = (plan: Plan, values: number[], cards: number[]) => {
    const left = [...cards];
    while (left.length > 0) {
      const empty = plan.flatMap((list, p) => (list.length + piles[p]!.length === 0 ? [p] : []));
      const open =
        empty.length > 0 ? empty : plan.flatMap((_, p) => (room(p, plan) > 0 ? [p] : []));
      let found = { gain: -Infinity, p: -1, i: -1, value: 0 };
      for (const p of open) {
        for (let i = 0; i < left.length; i += 1) {
          const value = pileValue(p, [...plan[p]!, left[i]!]);
          const gain = value - values[p]!;
          if (gain > found.gain) {
            found = { gain, p, i, value };
          }
        }
      }
      plan[found.p]!.push(left[found.i]!);
      values[found.p] = found.value;
      left.splice(found.i, 1);
    }
  };

  /** Swaps and moves cards of `plan` while that gains, leaving the first card of pile `now`. */
  const improve = (plan: Plan, values: number[], now: number) => {
    const locked = (p: number, i: number) => p === now && i === 0;
    const tryPiles = (p: number, a: number[], q: number, b: number[]): boolean => {
      const va = pileValue(p, a);
      const vb = p === q ? 0 : pileValue(q, b);
      const gain = p === q ? va - values[p]! : va + vb - values[p]! - values[q]!;
      if (gain <= 1e-9) {
        return false;
      }
      plan[p] = a;
      values[p] = va;
      if (p !== q) {
        plan[q] = b;
        values[q] = vb;
      }
      return true;
    };

    const step = (): boolean => {
      for (let p = 0; p < plan.length; p += 1) {
        for (let i = 0; i < plan[p]!.length; i += 1) {
          for (let q = p; q < plan.length; q += 1) {
            // Swap with a later card.
            for (let j = q === p ? i + 1 : 0; j < plan[q]!.length; j += 1) {
              if (locked(p, i) || locked(q, j)) continue;
              const a = [...plan[p]!];
              const b = q === p ? a : [...plan[q]!];
              [a[i], b[j]] = [b[j]!, a[i]!];
              if (tryPiles(p, a, q, b)) return true;
            }
          }
          // Move to the end of another pile, leaving no pile empty.
          if (locked(p, i) || (plan[p]!.length === 1 && piles[p]!.length === 0)) continue;
          for (let q = 0; q < plan.length; q += 1) {
            if (q === p || room(q, plan) === 0) continue;
            const a = plan[p]!.filter((_, index) => index !== i);
            if (tryPiles(p, a, q, [...plan[q]!, plan[p]![i]!])) return true;
          }
        }
      }
      return false;
    };

    while (step());
  };

  /** The worth of the rest of the round if card `c` goes into pile `p` now. */
  return (c: number, p: number): number => {
    const plan: Plan = piles.map((_, pile) => (pile === p ? [c] : []));
    const values = plan.map((list, pile) => pileValue(pile, list));
    fill(
      plan,
      values,
      hand.map((_, other) => other).filter((other) => other !== c),
    );
    improve(plan, values, p);
    return values.reduce((sum, value) => sum + value, 0);
  };
}

function choose(view: PlayerView, moves: LegalMove[], rng: Rng): LegalMove {
  if (moves.length === 1) {
    return moves[0]!;
  }
  const table = estimate(view, rng);
  const value = planner(view, table);
  const { hand, piles } = view;
  /** The average worth of a card at the next position of each pile. */
  const strength = hand.map((_, c) => {
    const open = [...new Set(moves.map((move) => move.pile - 1))];
    return (
      open.reduce((sum, p) => {
        const at = (p * view.pileCount + piles[p]!.length) * hand.length + c;
        return sum + (table.base[at]! + table.side[at]! / SUITS.length) / SAMPLES;
      }, 0) / open.length
    );
  });

  // Ties go to the earlier move.
  return moves
    .map((move) => {
      const c = hand.indexOf(move.card);
      return { move, value: value(c, move.pile - 1) - CARD_COST * strength[c]! };
    })
    .reduce((best, other) => (other.value > best.value ? other : best)).move;
}

export const montecarloV1: AIStrategy = { name: 'montecarlo-v1', choose };
