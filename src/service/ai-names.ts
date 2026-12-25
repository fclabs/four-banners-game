// Spanish first names for the AI seats. A game takes distinct names from this list, chosen from
// its seed, so the same seed always gives the same names.
import { createHash } from 'node:crypto';

export const AI_NAMES: readonly string[] = Object.freeze([
  'Alejandro',
  'Valentina',
  'Mateo',
  'Camila',
  'Santiago',
  'Lucía',
  'Joaquín',
  'Sofía',
  'Nicolás',
  'Martina',
  'Facundo',
  'Julieta',
  'Tomás',
  'Agustina',
  'Ignacio',
  'Florencia',
  'Bautista',
  'Catalina',
  'Lautaro',
  'Milagros',
  'Emiliano',
  'Rocío',
  'Gonzalo',
  'Carolina',
  'Rodrigo',
  'Paula',
  'Federico',
  'Mariana',
  'Ramiro',
  'Inés',
]);

/** `count` distinct names, ordered by `seed`, none equal to `taken` ignoring case. */
export function pickAiNames(seed: string, count: number, taken: string): string[] {
  const takenKey = taken.trim().toLowerCase();
  return AI_NAMES.filter((name) => name.toLowerCase() !== takenKey)
    .map((name) => ({ name, key: createHash('sha256').update(`${seed}:${name}`).digest('hex') }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .slice(0, count)
    .map(({ name }) => name);
}
