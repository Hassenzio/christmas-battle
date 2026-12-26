export interface OpeningPuzzleTile {
  idx: number;
  emoji: string;
  label_it: string;
  label_en: string;
}

export interface OpeningPuzzle {
  id: string;
  emoji: string;
  title_it: string;
  title_en: string;
  prompt_it: string;
  prompt_en: string;
  tiles: [OpeningPuzzleTile, OpeningPuzzleTile, OpeningPuzzleTile, OpeningPuzzleTile];
}

export const OPENING_PUZZLES: OpeningPuzzle[] = [
  {
    id: 'sleigh_takeoff',
    emoji: '🛷',
    title_it: 'Sequenza di Decollo',
    title_en: 'Takeoff Sequence',
    prompt_it: "Tocca i 4 comandi nell'ordine giusto per far partire la slitta!",
    prompt_en: "Tap the 4 steps in order to launch Santa's sleigh!",
    tiles: [
      { idx: 0, emoji: '📜', label_it: 'Lista dei buoni', label_en: 'Nice List' },
      { idx: 1, emoji: '🎁', label_it: 'Carica i regali', label_en: 'Load Gift Sack' },
      { idx: 2, emoji: '🦌', label_it: 'Aggancia le renne', label_en: 'Harness Reindeer' },
      { idx: 3, emoji: '🌟', label_it: 'Decollo in cielo!', label_en: 'Launch into Sky!' },
    ],
  },
  {
    id: 'sleigh_thrusters',
    emoji: '🔥',
    title_it: 'Potenza dei 4 Reattori',
    title_en: '4 Thruster Power',
    prompt_it: 'Attiva i motori dal risultato PIÙ PICCOLO al PIÙ GRANDE!',
    prompt_en: 'Ignite thrusters from SMALLEST to LARGEST result!',
    tiles: [
      { idx: 0, emoji: '❄️', label_it: '2 + 1', label_en: '2 + 1' },
      { idx: 1, emoji: '🔔', label_it: '9 − 4', label_en: '9 − 4' },
      { idx: 2, emoji: '🦌', label_it: '4 × 2', label_en: '4 × 2' },
      { idx: 3, emoji: '⭐', label_it: '6 + 5', label_en: '6 + 5' },
    ],
  },
  {
    id: 'sleigh_route',
    emoji: '🗺️',
    title_it: 'Rotta della Vigilia',
    title_en: 'Christmas Eve Route',
    prompt_it: 'Traccia il viaggio di Babbo Natale dalla partenza alla consegna!',
    prompt_en: "Chart Santa's journey from departure to gift delivery!",
    tiles: [
      { idx: 0, emoji: '🧊', label_it: 'Polo Nord', label_en: 'North Pole' },
      { idx: 1, emoji: '☁️', label_it: 'Cielo Stellato', label_en: 'Starry Sky' },
      { idx: 2, emoji: '🧱', label_it: 'Giù dal Camino', label_en: 'Down the Chimney' },
      { idx: 3, emoji: '🎄', label_it: "Sotto l'Albero", label_en: 'Under the Tree' },
    ],
  },
  {
    id: 'sleigh_riddle',
    emoji: '🔴',
    title_it: 'Codice di Rudolph',
    title_en: "Rudolph's Cipher",
    prompt_it: 'Segui gli indizi: 1° naso rosso · 2° vola sulla neve · 3° ingresso sul tetto · 4° sorpresa col fiocco!',
    prompt_en: 'Follow clues: 1st red nose · 2nd flies over snow · 3rd roof entry · 4th ribbon surprise!',
    tiles: [
      { idx: 0, emoji: '🦌', label_it: 'Rudolph', label_en: 'Rudolph' },
      { idx: 1, emoji: '🛷', label_it: 'Slitta', label_en: 'Sleigh' },
      { idx: 2, emoji: '🏠', label_it: 'Camino', label_en: 'Chimney' },
      { idx: 3, emoji: '🎁', label_it: 'Regalo', label_en: 'Gift' },
    ],
  },
  {
    id: 'sleigh_chimes',
    emoji: '🔔',
    title_it: 'Rintocchi Magici 1→4',
    title_en: 'Magic Chimes 1→4',
    prompt_it: 'Tocca le tessere dal valore 1 fino al valore 4!',
    prompt_en: 'Tap the tiles in order from value 1 to value 4!',
    tiles: [
      { idx: 0, emoji: '🕯️', label_it: '6 − 5', label_en: '6 − 5' },
      { idx: 1, emoji: '🧤', label_it: 'Paio di guanti (2)', label_en: 'Pair of mittens (2)' },
      { idx: 2, emoji: '⛄', label_it: '9 ÷ 3', label_en: '9 ÷ 3' },
      { idx: 3, emoji: '🌟', label_it: '2 × 2', label_en: '2 × 2' },
    ],
  },
  {
    id: 'sleigh_midnight',
    emoji: '⏰',
    title_it: 'Conto alla Rovescia di Natale',
    title_en: 'Countdown to Midnight',
    prompt_it: 'Ordina gli orari della Vigilia dal PRIMO fino a Mezzanotte!',
    prompt_en: 'Order Christmas Eve times from EARLIEST to Midnight!',
    tiles: [
      { idx: 0, emoji: '🌆', label_it: '18:30', label_en: '6:30 PM' },
      { idx: 1, emoji: '🍽️', label_it: '20:45', label_en: '8:45 PM' },
      { idx: 2, emoji: '🍪', label_it: '22:30', label_en: '10:30 PM' },
      { idx: 3, emoji: '🎅', label_it: '00:00', label_en: '12:00 AM' },
    ],
  },
];

export const OPENING_PUZZLE_BY_ID: Record<string, OpeningPuzzle> = Object.fromEntries(
  OPENING_PUZZLES.map((p) => [p.id, p]),
);
