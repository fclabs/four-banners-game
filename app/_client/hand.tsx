import type { Card } from '@/src/domain/types';
import { CardFace } from './card-face';
import { cardLabel } from './cards';
import { COPY } from './copy';
import styles from './hand.module.css';

export interface HandProps {
  cards: readonly Card[];
  selected: Card | null;
  disabled: boolean;
  onPress: (card: Card) => void;
}

/** The player's cards; the selected one is pressed (FR-515, FR-517). */
export function Hand({ cards, selected, disabled, onPress }: HandProps) {
  return (
    <ul className={styles.hand} aria-label={COPY.game.hand}>
      {cards.map((card) => (
        <li key={card}>
          <button
            type="button"
            className={styles.card}
            aria-label={cardLabel(card).name}
            aria-pressed={card === selected}
            disabled={disabled}
            onClick={() => onPress(card)}
          >
            <CardFace card={card} />
          </button>
        </li>
      ))}
    </ul>
  );
}
