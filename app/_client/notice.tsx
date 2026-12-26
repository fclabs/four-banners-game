import styles from './notice.module.css';

/** A short message that goes away by itself. */
export function Notice({ text }: { text: string }) {
  return (
    <p role="alert" className={styles.notice}>
      {text}
    </p>
  );
}
