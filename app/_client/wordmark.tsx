import { COPY } from './copy';
import styles from './wordmark.module.css';

/** Where each banner's pole stands in the drawing. */
const POLES = [4, 40, 76, 112];

/** Four banners and the name of the game, on a band of felt. */
export function Wordmark() {
  return (
    <div className={styles.band}>
      <svg className={styles.banners} viewBox="0 0 144 56" aria-hidden="true" focusable="false">
        {POLES.map((x, index) => (
          <g key={x}>
            <path className={styles.pole} d={`M${x} 2V54`} />
            <path
              d={`M${x + 2} 6h26v32l-13-9-13 9z`}
              style={{ fill: `var(--pawn-${index})` }}
              className={styles.flag}
            />
          </g>
        ))}
      </svg>
      <h1 className={styles.name}>{COPY.newGame.title}</h1>
    </div>
  );
}
