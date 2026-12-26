'use client';

import { useEffect, useState } from 'react';
import { COPY } from './copy';
import { useClientDeps } from './deps';
import { applyTheme, readTheme, THEME_CHOICES, type ThemeChoice, writeTheme } from './theme';
import styles from './theme-toggle.module.css';

/** `Claro / Oscuro / Sistema`. The stored choice is read after mount. */
export function ThemeToggle() {
  const deps = useClientDeps();
  const [choice, setChoice] = useState<ThemeChoice>('system');

  useEffect(() => {
    setChoice(readTheme(deps.storage()));
  }, [deps]);

  function pick(next: ThemeChoice) {
    setChoice(next);
    applyTheme(document.documentElement, next);
    writeTheme(deps.storage(), next);
  }

  return (
    <div role="group" aria-label={COPY.theme.label} className={styles.group}>
      {THEME_CHOICES.map((option) => (
        <button
          key={option}
          type="button"
          className={`tertiary ${styles.option}`}
          aria-pressed={choice === option}
          onClick={() => pick(option)}
        >
          {COPY.theme[option]}
        </button>
      ))}
    </div>
  );
}
