import Link from 'next/link';
import type { RankingEntry } from '@/src/domain/types';
import { COPY } from './copy';
import styles from './game-over.module.css';
import { Pawn } from './pawn';
import { ScoreSheet, type ScoreSheetProps } from './score-sheet';
import { ThemeToggle } from './theme-toggle';

export interface GameOverProps extends ScoreSheetProps {
  /** The server's final ranking, in its order. */
  ranking: readonly RankingEntry[];
  /** The player's seat. */
  player: number;
}

function winnerLine(
  ranking: readonly RankingEntry[],
  names: readonly string[],
  player: number,
): string {
  const winners = ranking.filter(({ place }) => place === 1).map(({ seat }) => seat);
  if (winners.length > 1) return COPY.gameOver.tie(winners.map((seat) => names[seat] ?? ''));
  return winners[0] === player
    ? COPY.gameOver.youWon
    : COPY.gameOver.winner(names[winners[0] ?? 0] ?? '');
}

/** The final ranking, the winner and the score sheet, in place of the table (FR-530). */
export function GameOver({ ranking, player, ...sheet }: GameOverProps) {
  const { names } = sheet;
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <ThemeToggle />
      </header>
      <h1>{COPY.gameOver.title}</h1>
      <p className={styles.winner}>{winnerLine(ranking, names, player)}</p>
      <table className={styles.ranking} aria-label={COPY.gameOver.ranking}>
        <thead>
          <tr>
            <th scope="col" className={styles.number}>
              {COPY.gameOver.place}
            </th>
            <th scope="col">{COPY.gameOver.player}</th>
            <th scope="col" className={styles.number}>
              {COPY.gameOver.points}
            </th>
          </tr>
        </thead>
        <tbody>
          {ranking.map(({ seat, score, place }) => (
            <tr key={seat} className={place === 1 ? styles.first : undefined}>
              <td className={styles.number}>{place}</td>
              <td>
                <span className={styles.player}>
                  <span aria-hidden="true">
                    <Pawn seat={seat} name={names[seat] ?? ''} />
                  </span>
                  <span className={styles.name}>{names[seat]}</span>
                </span>
              </td>
              <td className={styles.number}>{score}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>{COPY.sheet.title}</h2>
      <ScoreSheet {...sheet} />
      <Link href="/" className="primary">
        {COPY.game.newGame}
      </Link>
    </main>
  );
}
