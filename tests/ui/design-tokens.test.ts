// @vitest-environment node
// VC-621: every row of the NFR-601 table, computed from app/globals.css in all three palettes.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const CSS = readFileSync(path.resolve(__dirname, '../../app/globals.css'), 'utf8');

/** The custom properties of the first block that starts at `header`. */
function declarations(header: string): Record<string, string> {
  const start = CSS.indexOf(header);
  if (start < 0) throw new Error(`no block ${header}`);
  const open = CSS.indexOf('{', start);
  const body = CSS.slice(open + 1, CSS.indexOf('}', open));
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]),
  );
}

const light = declarations(':root {');
const darkSystem = declarations(":root:not([data-theme='light'])");
const darkForced = declarations(":root[data-theme='dark']");

const PALETTES: [string, Record<string, string>][] = [
  ['light', light],
  ['dark (system)', { ...light, ...darkSystem }],
  ['dark (forced)', { ...light, ...darkForced }],
];

const THEMED = [
  '--bg',
  '--surface',
  '--text',
  '--muted',
  '--border',
  '--accent',
  '--accent-text',
  '--danger',
  '--highlight',
  '--leader',
  '--leader-edge',
  '--felt',
  '--felt-edge',
  '--card-face',
  '--card-back',
  '--shadow',
  '--disabled-bg',
  '--disabled-text',
  '--pawn-outline',
];

const SEATS = [0, 1, 2, 3, 4, 5];
const PAWN_COLOURS = ['#f2b705', '#3d7be0', '#d9480f', '#f4f1ea', '#8e4ec6', '#1c1c1c'];

function luminance(hex: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`not a colour: ${hex}`);
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
}

/** [foreground, background, ratio] */
const PAIRS: [string, string, number][] = [
  ...['--text', '--muted', '--danger'].flatMap((fg): [string, string, number][] => [
    [fg, '--bg', 4.5],
    [fg, '--surface', 4.5],
  ]),
  ['--text', '--highlight', 4.5],
  ['--accent-text', '--accent', 4.5],
  ['--card-red', '--card-face', 4.5],
  ['--card-black', '--card-face', 4.5],
  ['--card-face', '--felt', 4.5],
  ['--border', '--bg', 3],
  ['--border', '--surface', 3],
  ['--accent', '--bg', 3],
  ['--accent', '--surface', 3],
  ['--felt-edge', '--bg', 3],
  ['--pawn-outline', '--bg', 3],
  ['--pawn-outline', '--felt', 3],
  // Focus ring: the card face on the felt (accent elsewhere, covered above).
  ['--card-face', '--felt', 3],
];

describe('design tokens', () => {
  it('defines the themed tokens in every palette, the two dark ones alike', () => {
    for (const block of [light, darkSystem, darkForced]) {
      for (const token of THEMED) expect(block[token], token).toBeTruthy();
    }
    expect(darkSystem).toEqual(darkForced);
  });

  it('keeps the pawn colours in both themes', () => {
    for (const [, palette] of PALETTES) {
      expect(SEATS.map((seat) => palette[`--pawn-${seat}`])).toEqual(PAWN_COLOURS);
    }
  });

  it('outlines the pawns in #1c1c1c in light and #fffdf8 in dark', () => {
    expect(light['--pawn-outline']).toBe('#1c1c1c');
    expect(darkForced['--pawn-outline']).toBe('#fffdf8');
  });
});

describe.each(PALETTES)('VC-621: contrast in the %s palette', (_, palette) => {
  const ratio = (fg: string, bg: string) => contrast(palette[fg]!, palette[bg]!);

  it.each(PAIRS)('%s on %s is at least %s:1', (fg, bg, minimum) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(minimum);
  });

  it.each(['--card-face', '--bg', '--highlight', '--felt'])(
    'the leader mark on %s is at least 3:1',
    (bg) => {
      expect(Math.max(ratio('--leader', bg), ratio('--leader-edge', bg))).toBeGreaterThanOrEqual(3);
    },
  );

  it.each(SEATS)('pawn %s has a black or white initial at 4.5:1', (seat) => {
    expect(['#000000', '#ffffff']).toContain(palette[`--pawn-${seat}-ink`]);
    expect(ratio(`--pawn-${seat}-ink`, `--pawn-${seat}`)).toBeGreaterThanOrEqual(4.5);
  });
});
