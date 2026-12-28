import { CardFace } from './card-face';
import { cardLabel } from './cards';
import { COPY } from './copy';
import styles from './side-panel.module.css';
import { SuitIcon } from './suit-icon';
import type { PileOutcome, TableModel } from './table-model';

/** Why each position of a resolved pile went to whom, from the server's winners. */
function Positions({ result, table }: { result: PileOutcome; table: TableModel }) {
  const winners = table.winners[result.pile - 1] ?? [];
  const cardsAt = (position: number) =>
    table.seats.map((row) => row.cells[result.pile - 1]?.faces?.[position]);
  return (
    <ol className={styles.list} aria-label={COPY.game.positions}>
      {winners.map((winner, position) => {
        const cards = cardsAt(position);
        const card = winner === null ? undefined : cards[winner];
        if (winner === null || card === undefined) {
          const lone = cards.filter((held) => held !== undefined).length < 2;
          return (
            <li key={position} className={styles.none}>
              {(lone ? COPY.game.loneCard : COPY.game.noSuit)(position + 1)}
            </li>
          );
        }
        const { suit, name } = cardLabel(card);
        return (
          <li key={position}>
            {COPY.game.positionWinner(position + 1, table.seats[winner]?.name ?? '')}{' '}
            <span className={styles.card} role="img" aria-label={name}>
              <CardFace card={card} />
            </span>{' '}
            ({suit === table.trump ? COPY.game.byTrump : COPY.game.byLeadSuit})
          </li>
        );
      })}
    </ol>
  );
}

function Summary({ table }: { table: TableModel }) {
  const { round, points } = table.summary!;
  return (
    <section className={styles.box} aria-label={COPY.game.summary(round)}>
      <h2 className={styles.title}>{COPY.game.summary(round)}</h2>
      <ul className={styles.list}>
        {table.seats.map(({ seat, name }) => (
          <li key={seat}>
            {COPY.game.summaryLine(name, points[seat] ?? 0, table.scores[seat] ?? 0)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Result({ result, table }: { result: PileOutcome; table: TableModel }) {
  const name = (seat: number) => table.seats[seat]?.name ?? '';
  const scoring = table.seats.filter(({ seat }) => (result.points[seat] ?? 0) > 0);
  return (
    <section className={styles.box} aria-label={COPY.game.result(result.pile)}>
      <h2 className={styles.title}>{COPY.game.result(result.pile)}</h2>
      {/* The time left of this pile's hold. A new element per pile, so that it starts full. */}
      {table.summary === null && (
        <div key={result.pile} className={styles.bar} aria-hidden="true" />
      )}
      <p>{COPY.game.leader(name(result.leader))}</p>
      <p>
        {COPY.game.leadSuit(COPY.suitName(result.leadSuit))}{' '}
        <SuitIcon suit={result.leadSuit} decorative />
      </p>
      {scoring.length === 0 ? (
        <p>{COPY.game.nobodyScores}</p>
      ) : (
        <ul className={styles.list}>
          {scoring.map(({ seat }) => (
            <li key={seat}>{COPY.game.points(name(seat), result.points[seat]!)}</li>
          ))}
        </ul>
      )}
      <Positions result={result} table={table} />
    </section>
  );
}

/**
 * The last pile's result, and every seat's total. Beside the table from 768 px; below that only
 * the result shows, under the status line.
 */
export function SidePanel({ table }: { table: TableModel }) {
  return (
    <aside className={styles.side}>
      {table.summary !== null && <Summary table={table} />}
      {table.result !== null && <Result result={table.result} table={table} />}
      <section className={`${styles.box} ${styles.totals}`} aria-label={COPY.game.scores}>
        <h2 className={styles.title}>{COPY.game.scores}</h2>
        <ul className={styles.list}>
          {table.seats.map(({ seat, name }) => (
            <li key={seat}>{COPY.game.points(name, table.scores[seat] ?? 0)}</li>
          ))}
        </ul>
      </section>
    </aside>
  );
}
