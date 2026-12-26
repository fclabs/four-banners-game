'use client';

import { useRef, useState } from 'react';
import { COPY } from './copy';
import { Dialog } from './dialog';
import type { RoundPoints } from './game-state';
import styles from './score-sheet.module.css';

export interface ScoreSheetProps {
  /** By seat. */
  names: readonly string[];
  /** The completed rounds. */
  rounds: RoundPoints;
  /** By seat, as the server counts them. */
  totals: readonly number[];
}

/** One row per completed round and the totals, one column per player (FR-529). */
export function ScoreSheet({ names, rounds, totals }: ScoreSheetProps) {
  const numbers = Object.keys(rounds)
    .map(Number)
    .sort((a, b) => a - b);
  return (
    <table className={styles.sheet} aria-label={COPY.sheet.title}>
      <thead>
        <tr>
          <th scope="col" className={styles.round}>
            {COPY.sheet.round}
          </th>
          {names.map((name, seat) => (
            <th key={seat} scope="col">
              <span className={styles.name}>{name}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {numbers.map((round) => (
          <tr key={round}>
            <th scope="row">{round}</th>
            {names.map((_, seat) => (
              <td key={seat}>{rounds[round]?.[seat] ?? 0}</td>
            ))}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">{COPY.sheet.total}</th>
          {names.map((_, seat) => (
            <td key={seat}>{totals[seat] ?? 0}</td>
          ))}
        </tr>
      </tfoot>
    </table>
  );
}

/** The `Planilla` button and the dialog with the score sheet. */
export function ScoreSheetDialog(props: ScoreSheetProps) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={opener} type="button" className="secondary" onClick={() => setOpen(true)}>
        {COPY.sheet.title}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} opener={opener} title={COPY.sheet.title}>
        <ScoreSheet {...props} />
      </Dialog>
    </>
  );
}
