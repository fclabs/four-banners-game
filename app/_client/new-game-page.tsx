'use client';

import Link from 'next/link';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { createGame } from './api';
import { COPY } from './copy';
import { useClientDeps, WithClientDeps } from './deps';
import { keepUpdate } from './kept-update';
import styles from './new-game-page.module.css';
import { RulesDialog } from './rules-dialog';
import { readSlot, writeSlot } from './slot';
import { ThemeToggle } from './theme-toggle';
import { Wordmark } from './wordmark';

const AI_COUNTS = [1, 2, 3, 4, 5];
const DEFAULT_AI_COUNT = 3;
const MAX_NAME_LENGTH = 40;

function NewGame() {
  const deps = useClientDeps();
  const [name, setName] = useState('');
  const [aiCount, setAiCount] = useState(DEFAULT_AI_COUNT);
  const [length, setLength] = useState<'full' | 'short'>('full');
  const [busy, setBusy] = useState(false);
  const [alert, setAlert] = useState<string | null>(null);
  const [continueId, setContinueId] = useState<string | null>(null);
  // `busy` is not yet rendered when a second press follows at once.
  const inFlight = useRef(false);
  const trimmed = name.trim();

  // The storage is read after mount only (FR-532).
  useEffect(() => {
    const slot = readSlot(deps.storage());
    setContinueId(slot !== null && !slot.finished ? slot.gameId : null);
  }, [deps]);

  function fail(message: string) {
    inFlight.current = false;
    setBusy(false);
    setAlert(message);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (trimmed === '' || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setAlert(null);

    const result = await createGame(deps, { humanName: trimmed, aiCount, length });
    if (result.kind !== 'ok') {
      const invalid = result.kind === 'error' && result.status === 400;
      return fail(invalid ? COPY.newGame.invalid : COPY.newGame.failed);
    }
    const { gameId, seatToken, update } = result.body;
    if (!writeSlot(deps.storage(), { gameId, seatToken, finished: false })) {
      return fail(COPY.newGame.noStorage);
    }
    keepUpdate(gameId, update);
    deps.navigate(`/game/${encodeURIComponent(gameId)}`);
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <ThemeToggle />
      </header>
      <Wordmark />
      {continueId !== null && (
        <Link
          className={`secondary ${styles.continue}`}
          href={`/game/${encodeURIComponent(continueId)}`}
        >
          {COPY.newGame.continueGame}
        </Link>
      )}
      <form className={styles.form} onSubmit={(event) => void submit(event)}>
        <label className={styles.field}>
          {COPY.newGame.nameLabel}
          <input
            type="text"
            autoComplete="off"
            maxLength={MAX_NAME_LENGTH}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className={styles.field}>
          {COPY.newGame.rivalsLabel}
          <select value={aiCount} onChange={(event) => setAiCount(Number(event.target.value))}>
            {AI_COUNTS.map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          {COPY.newGame.lengthLabel}
          <select
            value={length}
            aria-describedby="length-hint"
            onChange={(event) => setLength(event.target.value === 'short' ? 'short' : 'full')}
          >
            <option value="full">{COPY.newGame.fullGame}</option>
            <option value="short">{COPY.newGame.shortGame}</option>
          </select>
        </label>
        <p id="length-hint" className={styles.hint}>
          {COPY.newGame.lengthHint}
        </p>
        <button type="submit" className="primary" disabled={trimmed === '' || busy}>
          {COPY.newGame.play}
        </button>
        {alert !== null && (
          <p role="alert" className={styles.alert}>
            {alert}
          </p>
        )}
      </form>
      <RulesDialog />
    </main>
  );
}

/** `/`: the new-game form, the continue link and the rules (FR-501 to FR-505). */
export function NewGamePage() {
  return (
    <WithClientDeps>
      <NewGame />
    </WithClientDeps>
  );
}
