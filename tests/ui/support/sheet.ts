// Reads the score sheet and the ranking off the screen.
import { screen, within } from '@testing-library/react';

/** The text of every row of a table, header row left out, as lists of cells. */
function bodyRows(name: string): string[][] {
  return within(screen.getByRole('table', { name }))
    .getAllByRole('row')
    .slice(1)
    .map((row) => Array.from(row.children, (cell) => cell.textContent ?? ''));
}

/** Rows of the score sheet: one per round, then `Total`. */
export const sheetRows = () => bodyRows('Planilla');

/** Rows of the final ranking: place, player (pawn initial and name) and points. */
export const rankingRows = () => bodyRows('Posiciones');
