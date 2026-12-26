'use client';

import Link from 'next/link';
import { useEffect, useReducer, useRef, useState } from 'react';
import type { PlayerUpdate } from '@/src/domain/types';
import { Battlefield } from './battlefield';
import { COPY } from './copy';
import { useClientDeps, WithClientDeps } from './deps';
import styles from './game-page.module.css';
import { gameReducer, initialGameState } from './game-state';
import { Hand } from './hand';
import { takeKeptUpdate } from './kept-update';
import { loadGame } from './load-game';
import { StatusLine } from './status-line';

function Message({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <main className={styles.message}>
      <p role="alert">{text}</p>
      {onRetry === undefined ? (
        <Link href="/">{COPY.game.newGame}</Link>
      ) : (
        <button type="button" className="primary" onClick={onRetry}>
          {COPY.game.retry}
        </button>
      )}
    </main>
  );
}

function Game({ gameId }: { gameId: string }) {
  const deps = useClientDeps();
  const [state, dispatch] = useReducer(gameReducer, initialGameState);
  const [attempt, setAttempt] = useState(0);
  // Taken once per page: an effect that runs again (strict mode) must find the same update.
  const handedOver = useRef<PlayerUpdate | null | undefined>(undefined);

  // The storage is read after mount only (FR-532).
  useEffect(() => {
    let left = false;
    if (handedOver.current === undefined) handedOver.current = takeKeptUpdate(gameId);
    void loadGame(deps, gameId, handedOver.current).then((action) => {
      if (!left) dispatch(action);
    });
    return () => {
      left = true;
    };
  }, [deps, gameId, attempt]);

  function retry() {
    dispatch({ type: 'loading' });
    setAttempt((count) => count + 1);
  }

  const { load, table, update } = state;
  if (load.kind === 'no-access') return <Message text={COPY.game.noAccess} />;
  if (load.kind === 'lost') return <Message text={COPY.game.lost[load.status]} />;
  if (load.kind === 'failed') return <Message text={COPY.game.loadFailed} onRetry={retry} />;
  if (load.kind === 'loading' || table === null || update === null) {
    return (
      <main className={styles.message}>
        <p>{COPY.game.loading}</p>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.round}>
          {COPY.game.roundLine(table.round, table.rounds, table.cardsPerPlayer)}
        </h1>
        {update.view.phase !== 'game-over' && <Link href="/">{COPY.game.leave}</Link>}
      </header>
      <Battlefield table={table} />
      <StatusLine text="" />
      <Hand cards={table.hand} />
    </main>
  );
}

/** `/game/<id>`: the table of one game, with its load and error states. */
export function GamePage({ gameId }: { gameId: string }) {
  return (
    <WithClientDeps>
      <Game key={gameId} gameId={gameId} />
    </WithClientDeps>
  );
}
