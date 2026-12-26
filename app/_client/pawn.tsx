import styles from './pawn.module.css';

/** The first letter of a name, as printed on its pawn. */
export function initialOf(name: string): string {
  return (Array.from(name.trim())[0] ?? '').toLocaleUpperCase('es');
}

/** A seat's marker: its colour and the player's initial, so colour is not the only cue. */
export function Pawn({ seat, name }: { seat: number; name: string }) {
  return (
    <span className={styles.pawn} data-seat={seat} style={{ background: `var(--pawn-${seat})` }}>
      {initialOf(name)}
    </span>
  );
}
