import styles from './status-line.module.css';

/** What is going on, announced when it changes. */
export function StatusLine({ text }: { text: string }) {
  return (
    <p role="status" className={styles.status}>
      {text}
    </p>
  );
}
