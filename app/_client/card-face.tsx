import type { Card } from '@/src/domain/types';
import styles from './card-face.module.css';
import { cardLabel } from './cards';
import { SuitIcon } from './suit-icon';

/** Rank and suit of a card. The element around it carries the accessible name. */
export function CardFace({ card }: { card: Card }) {
  const { rank, suit, colour } = cardLabel(card);
  return (
    <span className={colour === 'red' ? styles.red : styles.black} aria-hidden="true">
      {rank}
      <SuitIcon suit={suit} decorative />
    </span>
  );
}
