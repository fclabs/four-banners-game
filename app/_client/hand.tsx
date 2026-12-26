import type { Card } from '@/src/domain/types';
import { CardFace } from './card-face';
import { cardLabel } from './cards';
import { COPY } from './copy';
import styles from './hand.module.css';

/** The player's cards. They cannot be pressed yet. */
export function Hand({ cards }: { cards: readonly Card[] }) {
  return (
    <ul className={styles.hand} aria-label={COPY.game.hand}>
      {cards.map((card) => (
        <li key={card}>
          <button type="button" className={styles.card} aria-label={cardLabel(card).name} disabled>
            <CardFace card={card} />
          </button>
        </li>
      ))}
    </ul>
  );
}
