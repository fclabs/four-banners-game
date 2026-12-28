'use client';

import { useRef, useState } from 'react';
import { COPY } from './copy';
import { Dialog } from './dialog';

/** The `Cómo se juega` button and the dialog with the rules (FR-505). */
export function RulesDialog({ level = 'secondary' }: { level?: 'secondary' | 'tertiary' }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={opener} type="button" className={level} onClick={() => setOpen(true)}>
        {COPY.rules.button}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} opener={opener} title={COPY.rules.title}>
        {COPY.rules.sections.map(({ title, paragraphs }) => (
          <section key={title}>
            <h3>{title}</h3>
            {paragraphs.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </section>
        ))}
      </Dialog>
    </>
  );
}
