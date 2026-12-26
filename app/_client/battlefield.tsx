import styles from './battlefield.module.css';
import { CardFace } from './card-face';
import { cardLabel } from './cards';
import { COPY } from './copy';
import { Pawn } from './pawn';
import { SuitIcon } from './suit-icon';
import { type Cell, rowOrder, type TableModel, type TableSeat } from './table-model';

function PileCell({ cell }: { cell: Cell }) {
  if (cell.count === 0) {
    return <div className={styles.empty} role="img" aria-label={COPY.game.emptyCell} />;
  }
  if (cell.faces === null) {
    return (
      <div className={styles.back} role="img" aria-label={COPY.game.faceDown(cell.count)}>
        {cell.count}
      </div>
    );
  }
  return (
    <ol className={styles.faces}>
      {cell.faces.map((card, index) => (
        <li
          key={card}
          className={styles.face}
          aria-label={COPY.game.placed(index + 1, cardLabel(card).name)}
        >
          <span className={styles.position} aria-hidden="true">
            {index + 1}
          </span>
          <CardFace card={card} />
        </li>
      ))}
    </ol>
  );
}

function SeatRow({ seat, table }: { seat: TableSeat; table: TableModel }) {
  const acting = table.toAct === seat.seat;
  return (
    <tr className={acting ? styles.acting : undefined} aria-current={acting ? 'true' : undefined}>
      <th scope="row" className={styles.label}>
        <div
          className={styles.banner}
          role="img"
          aria-label={COPY.game.seatLabel(seat.name, seat.handCount)}
        >
          <Pawn seat={seat.seat} name={seat.name} />
          <span className={styles.name}>{seat.name}</span>
          <span className={styles.handCount}>{seat.handCount}</span>
        </div>
        {table.dealer === seat.seat && <span className={styles.mark}>{COPY.game.dealer}</span>}
        {acting && <span className={styles.mark}>{COPY.game.acting}</span>}
      </th>
      {seat.cells.map((cell, pile) => (
        <td key={pile} className={styles.cell}>
          <PileCell cell={cell} />
        </td>
      ))}
    </tr>
  );
}

/** Piles are columns, seats are rows, the player at the bottom (FR-510 to FR-514). */
export function Battlefield({ table }: { table: TableModel }) {
  return (
    <table className={styles.field} aria-label={COPY.game.battlefield}>
      <thead>
        <tr>
          <td className={styles.corner} />
          {table.trumps.map((trump, pile) => (
            <th key={pile} scope="col" className={styles.pile}>
              <span>{COPY.game.pile(pile + 1)}</span>
              {trump === null ? (
                <span className={styles.noTrump}>{COPY.game.noTrump}</span>
              ) : (
                <span className={trump === 'H' || trump === 'D' ? styles.redTrump : styles.trump}>
                  <SuitIcon suit={trump} />
                </span>
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rowOrder(table).map((seat) => (
          <SeatRow key={seat.seat} seat={seat} table={table} />
        ))}
      </tbody>
    </table>
  );
}
