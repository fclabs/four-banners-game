import type { Suit } from '@/src/domain/types';
import { COPY } from './copy';

const PATHS: Record<Suit, string> = {
  S: 'M12 2C9 7 3 9.5 3 14a4.5 4.5 0 0 0 7.8 3L9 22h6l-1.800-5A4.500 4.500 0 0 0 21 14c0-4.500-6-7-9-12Z',
  H: 'M12 21C6 16 2 12.500 2 8.500a5 5 0 0 1 10-1.500 5 5 0 0 1 10 1.500c0 4-4 7.500-10 12.500Z',
  D: 'M12 2l8 10-8 10-8-10Z',
  C: 'M12 2a4.500 4.500 0 0 0-3.500 7.300A4.500 4.500 0 1 0 11 16l-2 6h6l-2-6a4.500 4.500 0 1 0 2.500-6.700A4.500 4.500 0 0 0 12 2Z',
};

/** A suit's shape in the text colour, named for assistive technology unless `decorative`. */
export function SuitIcon({ suit, decorative = false }: { suit: Suit; decorative?: boolean }) {
  const naming = decorative
    ? { 'aria-hidden': true }
    : { role: 'img', 'aria-label': COPY.suitName(suit) };
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="currentColor"
      data-suit={suit}
      {...naming}
    >
      <path d={PATHS[suit]} />
    </svg>
  );
}
