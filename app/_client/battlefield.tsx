import styles from './battlefield.module.css';
import { CardFace } from './card-face';
import { cardLabel } from './cards';
import { COPY } from './copy';
import { Pawn } from './pawn';
import { SuitIcon } from './suit-icon';
import { type Cell, rowOrder, type TableModel, type TableSeat } from './table-model';

/**
 * `winners` is by position: who won each, as far as the pile is resolved. The marks below start
 * the animations: they are set only during a replay.
 */
function PileCell({
  cell,
  winners,
  seat,
  entering,
  flipping,
  popping,
}: {
  cell: Cell;
  winners: readonly (number | null)[];
  seat: TableSeat;
  /** The last card of the cell was just placed. */
  entering: boolean;
  /** A rival's cards just turned face up. */
  flipping: boolean;
  /** The winners' pawns just appeared. */
  popping: boolean;
}) {
  if (cell.count === 0) {
    return <div className={styles.empty} role="img" aria-label={COPY.game.emptyCell} />;
  }
  if (cell.faces === null) {
    return (
      // A new element for each count, so that the back slides in again on every placement.
      <div
        key={cell.count}
        className={styles.back}
        data-entering={entering || undefined}
        role="img"
        aria-label={COPY.game.faceDown(cell.count)}
      >
        {cell.count}
      </div>
    );
  }
  return (
    <ol className={styles.faces}>
      {cell.faces.map((card, index) => {
        const won = winners[index] === seat.seat;
        const { name } = cardLabel(card);
        return (
          <li
            key={card}
            className={styles.face}
            data-entering={(entering && index === cell.count - 1) || undefined}
            data-flipping={flipping || undefined}
            aria-label={
              won
                ? COPY.game.placedWon(index + 1, name, seat.name)
                : COPY.game.placed(index + 1, name)
            }
          >
            <span className={styles.position} aria-hidden="true">
              {index + 1}
            </span>
            <CardFace card={card} />
            {won && (
              <span
                className={styles.winner}
                data-popping={popping || undefined}
                aria-hidden="true"
              >
                <Pawn seat={seat.seat} name={seat.name} />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Offers to place the selected card in the pile, from 1. */
export interface Placing {
  piles: readonly number[];
  onPlace: (pile: number) => void;
}

function SeatRow({
  seat,
  table,
  placing,
}: {
  seat: TableSeat;
  table: TableModel;
  placing: Placing | null;
}) {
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
      {seat.cells.map((cell, pile) => {
        const resolving = table.battle?.pile === pile + 1;
        return (
          <td key={pile} className={styles.cell} data-resolving={resolving || undefined}>
            <PileCell
              cell={cell}
              winners={table.winners[pile] ?? []}
              seat={seat}
              entering={table.entering?.seat === seat.seat && table.entering.pile === pile + 1}
              flipping={resolving && seat.seat !== table.player}
              popping={resolving}
            />
            {resolving && table.battle?.leader === seat.seat && (
              <span className={styles.leads}>{COPY.game.leads}</span>
            )}
            {placing?.piles.includes(pile + 1) === true && (
              <button
                type="button"
                className={styles.place}
                aria-label={COPY.game.placeHereIn(pile + 1)}
                onClick={() => placing.onPlace(pile + 1)}
              >
                {COPY.game.placeHere}
              </button>
            )}
          </td>
        );
      })}
    </tr>
  );
}

/** Piles are columns, seats are rows, the player at the bottom (FR-510 to FR-514). */
export function Battlefield({ table, placing }: { table: TableModel; placing: Placing }) {
  return (
    <table className={styles.field} aria-label={COPY.game.battlefield}>
      <thead>
        <tr>
          <td className={styles.corner} />
          {Array.from({ length: table.pileCount }, (_, pile) => (
            <th
              key={pile}
              scope="col"
              className={styles.pile}
              data-resolving={table.battle?.pile === pile + 1 || undefined}
            >
              <span>{COPY.game.pile(pile + 1)}</span>
              {table.trump !== null && (
                <span
                  className={
                    table.trump === 'H' || table.trump === 'D' ? styles.redTrump : styles.trump
                  }
                >
                  <SuitIcon suit={table.trump} />
                </span>
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rowOrder(table).map((seat) => (
          <SeatRow
            key={seat.seat}
            seat={seat}
            table={table}
            placing={seat.seat === table.player ? placing : null}
          />
        ))}
      </tbody>
    </table>
  );
}
