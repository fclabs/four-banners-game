import { COPY } from './copy';
import styles from './side-panel.module.css';
import { SuitIcon } from './suit-icon';
import type { PileOutcome, TableModel } from './table-model';

function Result({ result, table }: { result: PileOutcome; table: TableModel }) {
  const name = (seat: number) => table.seats[seat]?.name ?? '';
  const scoring = table.seats.filter(({ seat }) => (result.points[seat] ?? 0) > 0);
  return (
    <section className={styles.box} aria-label={COPY.game.result(result.pile)}>
      <h2 className={styles.title}>{COPY.game.result(result.pile)}</h2>
      {/* The time left of this pile's hold. A new element per pile, so that it starts full. */}
      <div key={result.pile} className={styles.bar} aria-hidden="true" />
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
