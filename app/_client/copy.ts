// All user-visible text, in Spanish with voseo (BR-505). Components and tests import from here.
import type { Rank, Suit } from '@/src/domain/types';

const RANK_NAMES: Partial<Record<Rank, string>> = { A: 'As', K: 'Rey', Q: 'Reina', J: 'Jota' };

const SUIT_NAMES: Record<Suit, string> = {
  S: 'picas',
  H: 'corazones',
  D: 'diamantes',
  C: 'tréboles',
};

export const COPY = {
  close: 'Cerrar',
  theme: {
    label: 'Tema',
    light: 'Claro',
    dark: 'Oscuro',
    system: 'Sistema',
  },
  newGame: {
    title: 'Four Banners',
    nameLabel: 'Tu nombre',
    rivalsLabel: 'Rivales',
    lengthLabel: 'Partida',
    fullGame: 'Completa',
    shortGame: 'Corta',
    lengthHint: 'En la corta cada jugador reparte una sola vez. Con 5 rivales las dos son iguales.',
    play: 'Jugar',
    continueGame: 'Continuar partida',
    invalid: 'Revisá el nombre y la cantidad de rivales.',
    failed: 'No pudimos crear la partida. Probá de nuevo.',
    noStorage: 'Tu navegador no permite guardar la partida.',
  },
  game: {
    loading: 'Cargando…',
    noAccess: 'No tenés acceso a esta partida.',
    lost: {
      401: 'El acceso a esta partida ya no es válido.',
      404: 'Esta partida ya no existe.',
      410: 'Esta partida ya no se puede jugar en esta versión.',
    },
    loadFailed: 'No pudimos cargar la partida.',
    retry: 'Reintentar',
    newGame: 'Nueva partida',
    leave: 'Salir',
    roundLine: (round: number, rounds: number, cards: number): string =>
      `Ronda ${round} de ${rounds} · ${cards} cartas`,
    battlefield: 'Mesa',
    pile: (pile: number): string => `Pila ${pile}`,
    leads: 'Sale',
    seatLabel: (name: string, cards: number): string => `${name}, ${cards} cartas en mano`,
    dealer: 'Reparte',
    acting: 'Juega',
    emptyCell: 'Vacía',
    faceDown: (count: number): string => `Cartas boca abajo: ${count}`,
    placed: (position: number, card: string): string => `${position}: ${card}`,
    hand: 'Tu mano',
    placeHere: 'Colocar acá',
    placeHereIn: (pile: number): string => `Colocar acá, pila ${pile}`,
    chooseCard: 'Tu turno: elegí una carta',
    choosePile: 'Elegí una pila',
    rivalsPlaying: 'Juegan los rivales…',
    moveFailed: 'No se pudo enviar la jugada.',
    battle: (pile: number): string => `Batalla: pila ${pile}`,
    placedWon: (position: number, card: string, winner: string): string =>
      `${position}: ${card}, gana ${winner}`,
    result: (pile: number): string => `Resultado de la pila ${pile}`,
    leader: (name: string): string => `Sale: ${name}`,
    leadSuit: (suit: string): string => `Palo de salida: ${suit}`,
    trump: 'Triunfo',
    trumpFirst: (suit: string): string => `Triunfo: ${suit}. Tu turno: elegí una carta`,
    handCount: 'en mano',
    cardsWord: (count: number): string => (count === 1 ? 'carta' : 'cartas'),
    shortScore: (points: number): string => `${points} ${points === 1 ? 'pt' : 'pts'}`,
    pileFill: (count: number, max: number): string => `${count}/${max}`,
    pileFillLabel: (count: number, max: number): string => `tenés ${count} de ${max}`,
    pileFull: 'Llena',
    pileWaits: 'Primero las vacías',
    positionHint:
      'Se compara posición por posición: tu 1.ª carta de una pila contra la 1.ª de cada rival en esa pila.',
    positions: 'Por posición',
    positionWinner: (position: number, name: string): string => `${position}.ª: ${name} con`,
    byTrump: 'triunfo',
    byLeadSuit: 'palo de salida',
    loneCard: (position: number): string => `${position}.ª: nadie suma, hay una sola carta`,
    noSuit: (position: number): string =>
      `${position}.ª: nadie suma, no hay triunfo ni palo de salida`,
    roundOver: 'Ronda terminada',
    summary: (round: number): string => `Fin de la ronda ${round}`,
    summaryLine: (name: string, points: number, total: number): string =>
      `${name}: +${points} (total ${total})`,
    nextRound: 'Siguiente ronda',
    seeResult: 'Ver resultado',
    points: (name: string, points: number): string =>
      `${name}: ${points} ${points === 1 ? 'punto' : 'puntos'}`,
    nobodyScores: 'Nadie suma',
    scores: 'Puntos',
    notice: {
      advanced: 'La partida avanzó. Elegí de nuevo.',
      rejected: 'No se pudo jugar esa carta. Elegí de nuevo.',
    },
  },
  sheet: {
    title: 'Planilla',
    round: 'Ronda',
    total: 'Total',
  },
  gameOver: {
    title: 'Fin de la partida',
    ranking: 'Posiciones',
    place: 'Puesto',
    player: 'Jugador',
    points: 'Puntos',
    youWon: '¡Ganaste!',
    winner: (name: string): string => `Ganó ${name}`,
    tie: (names: readonly string[]): string =>
      `Empate entre ${new Intl.ListFormat('es').format(names)}`,
  },
  rules: {
    button: 'Cómo se juega',
    title: 'Cómo se juega',
    sections: [
      {
        title: 'Objetivo',
        paragraphs: [
          'Ganá la mayor cantidad de puntos. La primera ronda tiene 3 cartas por jugador.',
          'En la partida completa cada ronda suma una carta y todos reparten la misma cantidad de veces. La corta tiene una ronda por jugador, con manos cada vez más grandes.',
        ],
      },
      {
        title: 'Triunfo',
        paragraphs: [
          'En cada ronda hay un solo palo de triunfo para todas las pilas. Después de repartir se da vuelta al azar uno de los cuatro 2: su palo es el triunfo y no cambia hasta la ronda siguiente.',
          'Las demás cartas, de mayor a menor: As, Rey, Reina, Jota, 10, 9, 8, 7, 6, 5, 4 y 3.',
        ],
      },
      {
        title: 'Cómo colocar',
        paragraphs: [
          'Por turnos, empezando a la izquierda de quien reparte, cada jugador coloca una carta boca abajo en una de sus pilas, hasta quedarse sin cartas. La primera carta de una pila ocupa la posición 1, la siguiente la posición 2, y así. Una carta colocada no se mueve.',
          'Toda pila tiene que terminar con al menos una carta.',
          'Con 3 cartas hay 2 pilas de hasta 2 cartas. Con 4, 3 pilas de hasta 2. Con 5 o 6, 3 pilas de hasta 3. Con 7 u 8, 4 pilas de hasta 4. Con 9 o 10, 5 pilas de hasta 5. Con 11 o 12, 6 pilas de hasta 6.',
        ],
      },
      {
        title: 'Batalla',
        paragraphs: [
          'Las pilas se resuelven en orden. Todos dan vuelta sus cartas y se comparan posición por posición. La primera carta de quien sale en la pila fija el palo de salida de toda la pila.',
          'En cada posición gana el triunfo más alto. Si no hay triunfo, gana la carta más alta del palo de salida. Si no hay ninguno de los dos, nadie suma. Quien no tiene carta en esa posición la pierde. Solo se suma si la carta ganadora le gana a otra: si un solo jugador tiene carta en una posición, nadie suma.',
        ],
      },
      {
        title: 'Cartas sin rival',
        paragraphs: [
          'Una carta puesta más abajo que todas las de tus rivales en esa pila no puede sumar: no hay a quién ganarle. Apilar mucho en un lugar gasta cartas.',
        ],
      },
      {
        title: 'Ejemplo',
        paragraphs: [
          'El triunfo es corazones y sale Ana.',
          '1.ª posición: Ana 9 de picas, Beto reina de picas, Caro as de diamantes. Picas es el palo de salida: suma Beto.',
          '2.ª posición: Ana 4 de corazones, Beto as de picas, Caro 7 de corazones. Suma Caro, con el triunfo más alto.',
          '3.ª posición: Ana rey de tréboles, Caro 5 de tréboles, Beto no tiene carta. Nadie suma: no hay triunfo ni picas.',
          'Beto y Caro empatan 1 a 1. Caro ganó la posición más tardía, así que sale en la pila siguiente.',
        ],
      },
      {
        title: 'Quién sale',
        paragraphs: [
          'En la pila 1 sale quien está a la izquierda de quien reparte. En cada pila siguiente sale quien ganó más puntos en la anterior; si hay empate, quien ganó la última posición entre los empatados.',
        ],
      },
      {
        title: 'Puntaje',
        paragraphs: [
          'Cada posición ganada a otra carta vale 1 punto. No hay premio extra por ganar la pila. Gana quien sume más puntos al final de la última ronda; si hay empate, comparten la victoria.',
        ],
      },
    ],
  },
  suitName: (suit: Suit): string => SUIT_NAMES[suit],
  cardName: (rank: Rank, suit: Suit): string =>
    `${RANK_NAMES[rank] ?? rank} de ${SUIT_NAMES[suit]}`,
};
