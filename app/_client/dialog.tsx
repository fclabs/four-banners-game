'use client';

import { type ReactNode, type RefObject, useEffect, useId, useRef } from 'react';
import { COPY } from './copy';
import styles from './dialog.module.css';

export interface DialogProps {
  /** The `<dialog>` is in the document only while open. */
  open: boolean;
  /** Called once it has closed, by `Cerrar` or Escape: the owner sets `open` to false. */
  onClose: () => void;
  /** The button that opened it, which gets the focus back. */
  opener: RefObject<HTMLElement | null>;
  /** Heading, which also names the dialog. */
  title: string;
  children: ReactNode;
}

/** A native modal `<dialog>`: the browser traps the focus and closes it on Escape. */
export function Dialog({ open, onClose, opener, title, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && dialog !== null && !dialog.open) {
      dialog.showModal();
      // Otherwise `Cerrar`, the first control, takes the focus and scrolls a long text to its end.
      titleRef.current?.focus();
      dialog.scrollTop = 0;
    }
  }, [open]);

  if (!open) return null;
  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      onClose={() => {
        // Not left to the browser: Safari does not focus a button on click.
        opener.current?.focus();
        onClose();
      }}
    >
      <h2 ref={titleRef} id={titleId} tabIndex={-1}>
        {title}
      </h2>
      {children}
      <button
        type="button"
        className={`tertiary ${styles.close}`}
        onClick={() => ref.current?.close()}
      >
        {COPY.close}
      </button>
    </dialog>
  );
}
