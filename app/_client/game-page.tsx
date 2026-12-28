'use client';

import Link from 'next/link';
import { useEffect, useReducer, useRef, useState } from 'react';
import type { Card, PlayerUpdate } from '@/src/domain/types';
import { Battlefield } from './battlefield';
import { COPY } from './copy';
import { useClientDeps, WithClientDeps } from './deps';
import styles from './game-page.module.css';
import { GameOver } from './game-over';
import {
  canAct,
  gameReducer,
  type GameState,
  initialGameState,
  legalPiles,
  type PendingMove,
} from './game-state';
import { Hand } from './hand';
import { newRequestId } from './ids';
import { takeKeptUpdate } from './kept-update';
import { loadGame, readGame } from './load-game';
import { Notice } from './notice';
import { RulesDialog } from './rules-dialog';
import { ScoreSheetDialog } from './score-sheet';
import { SidePanel } from './side-panel';
import { RETRY_DELAYS_MS, sendMove } from './send-move';
import { finishSlot, readSlot } from './slot';
import { StatusLine } from './status-line';
import { SuitIcon } from './suit-icon';
import { ThemeToggle } from './theme-toggle';

/** The header of the states that have no table. */
function ThemeHeader() {
  return (
    <header>
      <ThemeToggle />
    </header>
  );
}

function Message({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <main className={styles.message}>
      <ThemeHeader />
      <p role="alert">{text}</p>
      {onRetry === undefined ? (
        <Link href="/" className="primary">
          {COPY.game.newGame}
        </Link>
      ) : (
        <button type="button" className="primary" onClick={onRetry}>
          {COPY.game.retry}
        </button>
      )}
    </main>
  );
}

export const NOTICE_MS = 4_000;

function statusText(state: GameState): string {
  if (state.move !== null) {
    if (state.move.stage === 'failed') return COPY.game.moveFailed;
    return state.move.stage === 'reading' ? COPY.game.loading : COPY.game.rivalsPlaying;
  }
  if (state.replay !== null) {
    if (state.table?.summary) return COPY.game.roundOver;
    const battle = state.table?.battle;
    return battle ? COPY.game.battle(battle.pile) : COPY.game.rivalsPlaying;
  }
  if (!canAct(state)) return '';
  if (state.selected !== null) return COPY.game.choosePile;
  const { table } = state;
  const fresh = table?.seats[table.player]?.cells.every((cell) => cell.count === 0);
  return fresh && table?.trump
    ? COPY.game.trumpFirst(COPY.suitName(table.trump))
    : COPY.game.chooseCard;
}

function Game({ gameId }: { gameId: string }) {
  const deps = useClientDeps();
  const [state, dispatch] = useReducer(gameReducer, initialGameState);
  const [attempt, setAttempt] = useState(0);
  // Taken once per page: an effect that runs again (strict mode) must find the same update.
  const handedOver = useRef<PlayerUpdate | null | undefined>(undefined);
  // Kept from the load: the slot may hold another game by the time a move is sent (FR-508).
  const seatToken = useRef('');
  // Set while a send runs, so two presses in one batch send once.
  const sending = useRef(false);
  const left = useRef(false);

  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);

  // The storage is read after mount only (FR-532).
  useEffect(() => {
    let stale = false;
    if (handedOver.current === undefined) handedOver.current = takeKeptUpdate(gameId);
    const slot = readSlot(deps.storage());
    if (slot?.gameId === gameId) seatToken.current = slot.seatToken;
    void loadGame(deps, gameId, handedOver.current).then((action) => {
      if (!stale) dispatch(action);
    });
    return () => {
      stale = true;
    };
  }, [deps, gameId, attempt]);

  useEffect(() => {
    if (state.notice === null) return;
    const { setTimeout, clearTimeout } = deps;
    const timer = setTimeout(() => dispatch({ type: 'notice-expired' }), NOTICE_MS);
    return () => clearTimeout(timer as never);
  }, [deps, state.notice]);

  // Each step of the replay is a new object, so each one gets its own hold.
  useEffect(() => {
    // A round's summary waits for its button.
    if (state.replay === null || state.replay.hold === Infinity) return;
    const { setTimeout, clearTimeout } = deps;
    const timer = setTimeout(() => dispatch({ type: 'replay-advance' }), state.replay.hold);
    return () => clearTimeout(timer as never);
  }, [deps, state.replay]);

  // Once the last replay has ended, or at once on a load (FR-530).
  const over =
    state.load.kind === 'ready' &&
    state.update?.view.phase === 'game-over' &&
    state.replay === null;

  useEffect(() => {
    if (over) finishSlot(deps.storage(), gameId);
  }, [deps, gameId, over]);

  /** Reads the game again after a rejected move (FR-522). */
  async function recover() {
    const action = await readGame(deps, gameId, seatToken.current);
    if (left.current) return;
    dispatch(action.type === 'adopt' ? { ...action, source: 'recovery' } : action);
  }

  async function send(
    { body, card }: Pick<PendingMove, 'body' | 'card'>,
    delays: readonly number[],
  ) {
    sending.current = true;
    const outcome = await sendMove(deps, gameId, seatToken.current, body, {
      delays,
      stopped: () => left.current,
    });
    sending.current = false;
    if (outcome === null || left.current) return;
    switch (outcome.kind) {
      case 'accepted':
        dispatch({ type: 'adopt', update: outcome.update, source: 'move', card });
        break;
      case 'conflict':
        dispatch({ type: 'adopt', update: outcome.update, source: 'conflict' });
        break;
      case 'lost':
        dispatch({ type: 'lost', status: outcome.status });
        break;
      case 'failed':
        dispatch({ type: 'send-failed' });
        break;
      case 'rejected':
        dispatch({ type: 'move-rejected' });
        await recover();
    }
  }

  function place(card: Card, pile: number) {
    const { update } = state;
    const legal = update?.legalMoves.find((move) => move.card === card && move.pile === pile);
    if (sending.current || update === null || legal === undefined) return;
    const body = { version: update.version, moveId: legal.id, clientRequestId: newRequestId() };
    dispatch({ type: 'send', body, card });
    void send({ body, card }, RETRY_DELAYS_MS);
  }

  function resend(move: PendingMove) {
    if (sending.current) return;
    dispatch({ type: 'resend' });
    void send(move, []);
  }

  function retry() {
    dispatch({ type: 'loading' });
    // After a rejected move the read to repeat is the recovery, which keeps its notice.
    if (state.move?.stage === 'reading') void recover();
    else setAttempt((count) => count + 1);
  }

  const { load, table, update, selected, move, notice } = state;
  if (load.kind === 'no-access') return <Message text={COPY.game.noAccess} />;
  if (load.kind === 'lost') return <Message text={COPY.game.lost[load.status]} />;
  if (load.kind === 'failed') return <Message text={COPY.game.loadFailed} onRetry={retry} />;
  if (load.kind === 'loading' || table === null || update === null) {
    return (
      <main className={styles.message}>
        <ThemeHeader />
        <p>{COPY.game.loading}</p>
      </main>
    );
  }

  const sheet = {
    names: table.seats.map(({ name }) => name),
    rounds: state.roundPoints,
    totals: table.scores,
  };
  if (over) {
    return <GameOver {...sheet} ranking={update.view.finalRanking ?? []} player={table.player} />;
  }

  const acting = canAct(state);
  const placing = {
    choosing: acting && selected !== null,
    piles: acting ? legalPiles(update, selected) : [],
    onPlace: (pile: number) => {
      if (selected !== null) place(selected, pile);
    },
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <h1 className={styles.round}>
            {COPY.game.roundLine(table.round, table.rounds, table.cardsPerPlayer)}
          </h1>
          {table.trump !== null && (
            <p className={styles.trump} data-suit={table.trump}>
              {COPY.game.trump}: <SuitIcon suit={table.trump} decorative />{' '}
              {COPY.suitName(table.trump)}
            </p>
          )}
        </div>
        <div className={styles.actions}>
          <ScoreSheetDialog {...sheet} />
          <RulesDialog level="tertiary" />
          {update.view.phase !== 'game-over' && (
            <Link href="/" className="tertiary">
              {COPY.game.leave}
            </Link>
          )}
          <ThemeToggle />
        </div>
      </header>
      <Battlefield table={table} placing={placing} />
      <div className={styles.statusRow}>
        <StatusLine text={statusText(state)} />
        {move?.stage === 'failed' && (
          <button type="button" className="primary" onClick={() => resend(move)}>
            {COPY.game.retry}
          </button>
        )}
        {state.replay !== null && table.summary !== null && (
          <button
            type="button"
            className="primary"
            onClick={() => dispatch({ type: 'replay-advance' })}
          >
            {table.summary.round === table.rounds ? COPY.game.seeResult : COPY.game.nextRound}
          </button>
        )}
        {notice !== null && <Notice text={COPY.game.notice[notice.kind]} />}
      </div>
      {table.round === 1 && table.battle === null && (
        <p className={styles.hint}>{COPY.game.positionHint}</p>
      )}
      <SidePanel table={table} />
      <Hand
        cards={table.hand}
        selected={selected}
        disabled={!acting}
        onPress={(card) => dispatch({ type: 'select', card })}
      />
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
