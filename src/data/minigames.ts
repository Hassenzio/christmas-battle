import type { MinigameType } from '../../convex/minigameCatalog';
import type { CharacterId, QuizLevel } from '../lib/types';

export interface DiffItem {
  id: string;
  label: string;
  x: number; // % 0..100 inside 200x140 SVG
  y: number;
  base: string; // emoji shown on original
  alt: string; // emoji shown on modified
  size?: number;
}

export interface TrovaDiffDef {
  id: string;
  type: 'trova_differenza';
  title: string;
  bg: string;
  sceneEmoji: string;
  items: DiffItem[]; // 6 fixed slots; first N differ per level (basic=2, medium=3, advanced=4)
  decoy: Array<{ emoji: string; x: number; y: number; size?: number }>;
}

export interface SudokuDef {
  id: string;
  type: 'sudoku';
  title: string;
  symbols: [string, string, string, string];
  solution: number[][]; // 4x4 valid (values 0..3)
  blanks: Record<QuizLevel, Array<[number, number]>>;
}

export interface SequenzaDef {
  id: string;
  type: 'sequenza';
  title: string;
  prompt: string;
  items: Record<QuizLevel, string[]>; // in CORRECT order (shuffled at render)
}

export interface IndovinaChiDef {
  id: string;
  type: 'indovina_chi';
  title: string;
  answer: CharacterId;
  clues: Record<QuizLevel, string[]>;
}

export type UnoColor = 'red' | 'green' | 'blue' | 'gold';
export interface UnoCard {
  color: UnoColor;
  value: string; // '0'..'9' | '⊘' | '⇄' | '+2'
}

export interface UnoDef {
  id: string;
  type: 'uno';
  title: string;
  topCard: UnoCard;
  hand: UnoCard[];
  needPlays: Record<QuizLevel, number>;
}

export interface PuzzleDef {
  id: string;
  type: 'puzzle';
  title: string;
  image: string; // path relative to public/assets/
  label: string;
}

export interface ImpiccatoDef {
  id: string;
  type: 'impiccato';
  title: string;
  words: Record<QuizLevel, { word: string; hint: string; maxErrors: number }>;
}

export interface CrucipuzzleDef {
  id: string;
  type: 'crucipuzzle';
  title: string;
  words: Record<QuizLevel, { size: number; list: string[] }>;
  seed: number;
}

export type AnyMinigameDef =
  | TrovaDiffDef
  | SudokuDef
  | SequenzaDef
  | IndovinaChiDef
  | UnoDef
  | PuzzleDef
  | ImpiccatoDef
  | CrucipuzzleDef;

// ================= 1. TROVA LA DIFFERENZA (6) =================
const DIFF_GAMES: TrovaDiffDef[] = [
  {
    id: 'diff-1',
    type: 'trova_differenza',
    title: 'Albero di Babbo Natale',
    bg: 'linear-gradient(180deg, #0d2b4e 0%, #1d5e3a 100%)',
    sceneEmoji: '🎄',
    decoy: [
      { emoji: '❄️', x: 16, y: 20, size: 22 },
      { emoji: '❄️', x: 84, y: 22, size: 20 },
      { emoji: '🎄', x: 50, y: 52, size: 68 },
    ],
    items: [
      { id: 'a', label: 'Puntale', x: 50, y: 18, base: '⭐', alt: '🌟', size: 24 },
      { id: 'b', label: 'Pallina sx', x: 32, y: 52, base: '🔴', alt: '🔵', size: 22 },
      { id: 'c', label: 'Regalo dx', x: 76, y: 78, base: '🎁', alt: '🎀', size: 26 },
      { id: 'd', label: 'Campana', x: 66, y: 42, base: '🔔', alt: '🕯️', size: 22 },
      { id: 'e', label: 'Bastoncino', x: 24, y: 78, base: '🍬', alt: '🍪', size: 24 },
    ],
  },
  {
    id: 'diff-2',
    type: 'trova_differenza',
    title: 'Camino delle Calze',
    bg: 'linear-gradient(180deg, #3b1912 0%, #7a2c1c 100%)',
    sceneEmoji: '🔥',
    decoy: [
      { emoji: '🧱', x: 20, y: 25, size: 24 },
      { emoji: '🧱', x: 80, y: 25, size: 24 },
      { emoji: '🔥', x: 50, y: 74, size: 48 },
    ],
    items: [
      { id: 'a', label: 'Calza sx', x: 28, y: 46, base: '🧦', alt: '🧤', size: 26 },
      { id: 'b', label: 'Candela', x: 50, y: 24, base: '🕯️', alt: '💡', size: 24 },
      { id: 'c', label: 'Ghirlanda', x: 74, y: 46, base: '🎀', alt: '🎗️', size: 24 },
      { id: 'd', label: 'Biscotto', x: 20, y: 78, base: '🍪', alt: '🍩', size: 24 },
      { id: 'e', label: 'Latte', x: 80, y: 78, base: '🥛', alt: '☕', size: 24 },
    ],
  },
  {
    id: 'diff-3',
    type: 'trova_differenza',
    title: 'Slitta nella Notte',
    bg: 'linear-gradient(180deg, #07102a 0%, #1c3266 100%)',
    sceneEmoji: '🛷',
    decoy: [
      { emoji: '✨', x: 18, y: 24, size: 18 },
      { emoji: '✨', x: 76, y: 18, size: 18 },
      { emoji: '☁️', x: 50, y: 80, size: 44 },
    ],
    items: [
      { id: 'a', label: 'Luna', x: 80, y: 26, base: '🌙', alt: '🌕', size: 28 },
      { id: 'b', label: 'Renna', x: 26, y: 48, base: '🦌', alt: '🐎', size: 28 },
      { id: 'c', label: 'Babbo', x: 58, y: 46, base: '🎅', alt: '🤶', size: 28 },
      { id: 'd', label: 'Sacco', x: 76, y: 60, base: '🎁', alt: '💰', size: 24 },
      { id: 'e', label: 'Stella', x: 20, y: 22, base: '⭐', alt: '💫', size: 22 },
    ],
  },
  {
    id: 'diff-4',
    type: 'trova_differenza',
    title: 'Pupazzo di Neve',
    bg: 'linear-gradient(180deg, #1b4d78 0%, #5ea3d1 100%)',
    sceneEmoji: '⛄',
    decoy: [
      { emoji: '❄️', x: 22, y: 18, size: 20 },
      { emoji: '🌲', x: 16, y: 72, size: 36 },
      { emoji: '⛄', x: 50, y: 58, size: 62 },
    ],
    items: [
      { id: 'a', label: 'Cappello', x: 50, y: 22, base: '🎩', alt: '🧢', size: 26 },
      { id: 'b', label: 'Sciarpa', x: 80, y: 44, base: '🧣', alt: '🎀', size: 24 },
      { id: 'c', label: 'Sole', x: 82, y: 20, base: '❄️', alt: '☀️', size: 24 },
      { id: 'd', label: 'Pino dx', x: 82, y: 74, base: '🌲', alt: '🌴', size: 28 },
      { id: 'e', label: 'Scopa', x: 24, y: 46, base: '🧹', alt: '🪓', size: 24 },
    ],
  },
  {
    id: 'diff-5',
    type: 'trova_differenza',
    title: 'Tavola di Natale',
    bg: 'linear-gradient(180deg, #561626 0%, #8c263d 100%)',
    sceneEmoji: '🍽️',
    decoy: [
      { emoji: '✨', x: 50, y: 18, size: 20 },
      { emoji: '🍽️', x: 50, y: 56, size: 42 },
      { emoji: '🌿', x: 18, y: 24, size: 22 },
    ],
    items: [
      { id: 'a', label: 'Dolce', x: 24, y: 56, base: '🍰', alt: '🧁', size: 26 },
      { id: 'b', label: 'Brindisi', x: 78, y: 54, base: '🥂', alt: '🍷', size: 26 },
      { id: 'c', label: 'Candela', x: 50, y: 28, base: '🕯️', alt: '🔥', size: 24 },
      { id: 'd', label: 'Regalo', x: 24, y: 80, base: '🎁', alt: '🎈', size: 24 },
      { id: 'e', label: 'Stella', x: 76, y: 80, base: '⭐', alt: '💎', size: 24 },
    ],
  },
  {
    id: 'diff-6',
    type: 'trova_differenza',
    title: 'Baita Innevata',
    bg: 'linear-gradient(180deg, #102a43 0%, #334e68 100%)',
    sceneEmoji: '🏠',
    decoy: [
      { emoji: '🏔️', x: 22, y: 36, size: 38 },
      { emoji: '🏔️', x: 80, y: 36, size: 38 },
      { emoji: '🏠', x: 50, y: 60, size: 54 },
    ],
    items: [
      { id: 'a', label: 'Cielo', x: 50, y: 20, base: '🌕', alt: '🌤️', size: 26 },
      { id: 'b', label: 'Albero sx', x: 20, y: 72, base: '🎄', alt: '🌲', size: 26 },
      { id: 'c', label: 'Renna dx', x: 80, y: 72, base: '🦌', alt: '🦊', size: 26 },
      { id: 'd', label: 'Cuore', x: 50, y: 40, base: '❤️', alt: '💚', size: 20 },
      { id: 'e', label: 'Slitta', x: 76, y: 22, base: '🛷', alt: '🚀', size: 24 },
    ],
  },
];

// ================= 2. SUDOKU 4x4 (6 valid Latin squares with 2x2 boxes!) =================
const SUDO_SOL_A = [
  [0, 1, 2, 3],
  [2, 3, 0, 1],
  [1, 0, 3, 2],
  [3, 2, 1, 0],
];
const SUDO_SOL_B = [
  [1, 2, 3, 0],
  [3, 0, 1, 2],
  [0, 3, 2, 1],
  [2, 1, 0, 3],
];
const SUDO_SOL_C = [
  [2, 0, 1, 3],
  [1, 3, 2, 0],
  [3, 2, 0, 1],
  [0, 1, 3, 2],
];

const SUDOKU_GAMES: SudokuDef[] = [
  {
    id: 'sudo-1', type: 'sudoku', title: 'Sudoku dei Doni',
    symbols: ['🎁', '🎄', '⭐', '🔔'],
    solution: SUDO_SOL_A,
    blanks: {
      basic: [[0, 1], [1, 2], [2, 0], [3, 3]],
      medium: [[0, 1], [0, 3], [1, 2], [2, 0], [2, 2], [3, 3]],
      advanced: [[0, 1], [0, 3], [1, 0], [1, 2], [2, 0], [2, 3], [3, 1], [3, 2]],
    },
  },
  {
    id: 'sudo-2', type: 'sudoku', title: 'Sudoku dell’Aurora',
    symbols: ['❄️', '🌙', '✨', '🦌'],
    solution: SUDO_SOL_B,
    blanks: {
      basic: [[0, 0], [1, 3], [2, 1], [3, 2]],
      medium: [[0, 0], [0, 2], [1, 1], [1, 3], [2, 2], [3, 0]],
      advanced: [[0, 0], [0, 3], [1, 1], [1, 2], [2, 0], [2, 3], [3, 1], [3, 2]],
    },
  },
  {
    id: 'sudo-3', type: 'sudoku', title: 'Sudoku dei Fiocchi',
    symbols: ['⛄', '🧣', '🧤', '🎩'],
    solution: SUDO_SOL_C,
    blanks: {
      basic: [[0, 2], [1, 1], [2, 3], [3, 0]],
      medium: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 3], [3, 2]],
      advanced: [[0, 1], [0, 2], [1, 0], [1, 3], [2, 1], [2, 2], [3, 0], [3, 3]],
    },
  },
  {
    id: 'sudo-4', type: 'sudoku', title: 'Sudoku delle Renne',
    symbols: ['🎅', '🦌', '🛷', '🍪'],
    solution: SUDO_SOL_A,
    blanks: {
      basic: [[0, 2], [1, 0], [2, 3], [3, 1]],
      medium: [[0, 0], [0, 2], [1, 3], [2, 1], [3, 0], [3, 2]],
      advanced: [[0, 0], [0, 3], [1, 1], [1, 2], [2, 1], [2, 2], [3, 0], [3, 3]],
    },
  },
  {
    id: 'sudo-5', type: 'sudoku', title: 'Sudoku della Cometa',
    symbols: ['1', '2', '3', '4'],
    solution: SUDO_SOL_B,
    blanks: {
      basic: [[0, 1], [1, 2], [2, 0], [3, 3]],
      medium: [[0, 1], [0, 3], [1, 0], [2, 2], [3, 1], [3, 3]],
      advanced: [[0, 0], [0, 2], [1, 1], [1, 3], [2, 0], [2, 2], [3, 1], [3, 3]],
    },
  },
  {
    id: 'sudo-6', type: 'sudoku', title: 'Sudoku dei Pandori',
    symbols: ['🍰', '☕', '🍬', '🕯️'],
    solution: SUDO_SOL_C,
    blanks: {
      basic: [[0, 3], [1, 0], [2, 2], [3, 1]],
      medium: [[0, 1], [0, 3], [1, 2], [2, 0], [3, 1], [3, 3]],
      advanced: [[0, 0], [0, 3], [1, 1], [1, 2], [2, 0], [2, 3], [3, 1], [3, 2]],
    },
  },
];

// ================= 3. RICOSTRUISCI SEQUENZA CORRETTA (6) =================
const SEQ_GAMES: SequenzaDef[] = [
  {
    id: 'seq-1', type: 'sequenza', title: 'Timeline Natale',
    prompt: 'Metti in ordine cronologico le feste (prima → dopo)',
    items: {
      basic: ['1 Dicembre', 'Vigilia (24 Dic)', 'Natale (25 Dic)', 'Capodanno (1 Gen)'],
      medium: ['Immacolata (8 Dic)', 'Vigilia (24 Dic)', 'Natale (25 Dic)', 'Santo Stefano (26 Dic)', 'Epifania (6 Gen)'],
      advanced: ['Immacolata (8 Dic)', 'Santa Lucia (13 Dic)', 'Vigilia (24 Dic)', 'Natale (25 Dic)', 'Santo Stefano (26 Dic)', 'Epifania (6 Gen)'],
    },
  },
  {
    id: 'seq-2', type: 'sequenza', title: 'Ordina gli Anni Pop',
    prompt: 'Dal debutto più vecchio al più recente!',
    items: {
      basic: ['Raffaella Carrà (1960)', 'Madonna (1982)', 'Beyoncé (1997)', 'Taylor Swift (2006)'],
      medium: ['Raffaella Carrà (1960)', 'Heather Parisi (1979)', 'Madonna (1982)', 'Mariah Carey (1990)', 'Lady Gaga (2008)'],
      advanced: ['Raffaella Carrà (1960)', 'Heather Parisi (1979)', 'Lorella Cuccarini (1985)', 'Mariah Carey (1990)', 'Rihanna (2005)', 'Lady Gaga (2008)'],
    },
  },
  {
    id: 'seq-3', type: 'sequenza', title: 'Serie TV Cult',
    prompt: 'Ordina per prima messa in onda (vecchia → nuova)',
    items: {
      basic: ['Star Trek (1966)', 'Friends (1994)', 'The Big Bang Theory (2007)', 'Modern Family (2009)'],
      medium: ['Star Trek (1966)', 'Star Trek TNG (1987)', 'Friends (1994)', 'The Big Bang Theory (2007)', 'Glee (2009)'],
      advanced: ['Star Trek (1966)', 'Star Trek TNG (1987)', 'Friends (1994)', 'The Big Bang Theory (2007)', 'Glee (Maggio 2009)', 'Modern Family (Sett 2009)'],
    },
  },
  {
    id: 'seq-4', type: 'sequenza', title: 'Preparare il Cenone',
    prompt: 'Ordina le portate dall’inizio alla fine',
    items: {
      basic: ['Antipasto', 'Primo piatto', 'Secondo e contorno', 'Panettone'],
      medium: ['Aperitivo', 'Antipasto', 'Primo piatto', 'Secondo', 'Dolce & Caffè'],
      advanced: ['Aperitivo', 'Antipasto', 'Primo piatto', 'Secondo & contorno', 'Frutta secca', 'Dolce & Brindisi'],
    },
  },
  {
    id: 'seq-5', type: 'sequenza', title: 'Notte della Slitta',
    prompt: 'Segui il viaggio di Babbo Natale!',
    items: {
      basic: ['Carica i regali', 'Decolla la slitta', 'Scende nel camino', 'Lascia i doni'],
      medium: ['Legge le letterine', 'Carica la slitta', 'Decolla con le renne', 'Scende nel camino', 'Mangia i biscotti'],
      advanced: ['Legge le letterine', 'Prepara i pacchi', 'Aggancia le renne', 'Decolla nel cielo', 'Scende nel camino', 'Mangia latte e biscotti'],
    },
  },
  {
    id: 'seq-6', type: 'sequenza', title: 'Evoluzione Cartoni',
    prompt: 'Ordina per prima trasmissione TV',
    items: {
      basic: ['Heidi (1974)', 'Goldrake (1975)', 'I Puffi (1981)', 'Pokémon (1997)'],
      medium: ['Heidi (1974)', 'Goldrake (1975)', 'Candy Candy (1976)', 'I Puffi (1981)', 'Sailor Moon (1992)'],
      advanced: ['Heidi (1974)', 'Goldrake (1975)', 'Candy Candy (1976)', 'Mila e Shiro (1984)', 'Dragon Ball Z (1989)', 'Sailor Moon (1992)'],
    },
  },
];

// ================= 4. INDOVINA CHI (6) =================
const WHO_GAMES: IndovinaChiDef[] = [
  {
    id: 'who-1', type: 'indovina_chi', title: 'Chi si nasconde?',
    answer: 'giovanni',
    clues: {
      basic: ['Il suo potere evoca il fuoco celeste', 'Regala 10 punti a un altro giocatore', 'Inizia con la lettera G'],
      medium: ['Ha il vortice del Sangiovannarchismo', 'È molto generoso col suo potere', 'Si ricarica di +5 PREMIO'],
      advanced: ['Il suo nome manga ha energia celeste', 'Alza il punteggio di un alleato scelto', 'Sulla pista ha la corsia rossa'],
    },
  },
  {
    id: 'who-2', type: 'indovina_chi', title: 'Profilo Segreto',
    answer: 'elvira',
    clues: {
      basic: ['Ha un potere a tema koala!', 'Ruba fino a 10 punti a un bersaglio', 'Unica donna del cast'],
      medium: ['Estrapola l’anima astrale', 'Ha un fiocco sulla testa Funko', 'Prende punti da un avversario'],
      advanced: ['Abbraccio estremo e violento', 'Bersaglia esattamente 1 rivale', 'Corsia viola sulla pista'],
    },
  },
  {
    id: 'who-3', type: 'indovina_chi', title: 'Identikit Funko',
    answer: 'roberto',
    clues: {
      basic: ['Lancia la Freccia del Nulla Cosmico', 'Colpisce fino a 3 avversari', 'Cancella 10 punti ai rivali'],
      medium: ['Distruzione totale dei sogni', 'Unico a scegliere 3 bersagli diversi', 'Guadagna anche +5 PREMIO per sé'],
      advanced: ['Non ruba ma cancella punti', 'Terribile contro i leader in fuga', 'Corsia blu sulla pista'],
    },
  },
  {
    id: 'who-4', type: 'indovina_chi', title: 'Missione Potere',
    answer: 'angelo',
    clues: {
      basic: ['Usa il Sacro Nastro di Chiffon', 'Colpisce TUTTI gli altri giocatori', 'Ruba 2 punti a testa'],
      medium: ['Nomina la città di Kathmandu', 'Non deve scegliere nessun bersaglio', 'Più giocatori ci sono, più ruba!'],
      advanced: ['Zero ricarica MANA dal suo potere', 'Attacco ad area molto costante', 'Corsia verde smeraldo sulla pista'],
    },
  },
  {
    id: 'who-5', type: 'indovina_chi', title: 'Allarme in Pista',
    answer: 'salvatore',
    clues: {
      basic: ['Richiama MacGyver e i display digitali', 'Lancia un quiz Single-Shot difficilissimo', 'Chi sbaglia perde 3 PREMIO'],
      medium: ['È l’unico potere che fa partire una domanda!', 'Non risponde al proprio quiz', 'Chi indovina gli regala 1 MANA'],
      advanced: ['Energia devastante dei mille display', 'Domanda di livello Extreme', 'Corsia azzurra sulla pista'],
    },
  },
  {
    id: 'who-6', type: 'indovina_chi', title: 'Ombra del Polo Nord',
    answer: 'humberto',
    clues: {
      basic: ['Ha la conversione caraibica cubana', 'Può duplicare qualsiasi altro potere!', 'Il suo nome inizia con la H'],
      medium: ['Parla del barbuto cubano', 'Sceglie tra gli altri 6 poteri', 'Ottiene i bonus personali su se stesso'],
      advanced: ['Anca ondulante ad alta strategia', 'Unico potere camaleonte della partita', 'Ultima corsia esterna della pista'],
    },
  },
];

// ================= 5. UNO NATALIZIO (6) =================
const UNO_GAMES: UnoDef[] = [
  {
    id: 'uno-1', type: 'uno', title: 'Sfida UNO Rossa',
    topCard: { color: 'red', value: '5' },
    hand: [
      { color: 'red', value: '2' },
      { color: 'blue', value: '5' },
      { color: 'green', value: '8' },
      { color: 'green', value: '2' },
      { color: 'red', value: '+2' },
      { color: 'blue', value: '3' },
      { color: 'gold', value: '1' },
      { color: 'green', value: '5' },
    ],
    needPlays: { basic: 2, medium: 3, advanced: 4 },
  },
  {
    id: 'uno-2', type: 'uno', title: 'Sfida UNO Oro',
    topCard: { color: 'gold', value: '7' },
    hand: [
      { color: 'gold', value: '4' },
      { color: 'red', value: '7' },
      { color: 'blue', value: '2' },
      { color: 'green', value: '7' },
      { color: 'gold', value: '⇄' },
      { color: 'red', value: '3' },
      { color: 'red', value: '8' },
      { color: 'gold', value: '8' },
    ],
    needPlays: { basic: 2, medium: 3, advanced: 4 },
  },
  {
    id: 'uno-3', type: 'uno', title: 'Sfida UNO Verde',
    topCard: { color: 'green', value: '3' },
    hand: [
      { color: 'green', value: '6' },
      { color: 'blue', value: '3' },
      { color: 'red', value: '1' },
      { color: 'gold', value: '3' },
      { color: 'green', value: '⊘' },
      { color: 'gold', value: '9' },
      { color: 'green', value: '9' },
      { color: 'gold', value: '4' },
    ],
    needPlays: { basic: 2, medium: 3, advanced: 4 },
  },
  {
    id: 'uno-4', type: 'uno', title: 'Sfida UNO Blu',
    topCard: { color: 'blue', value: '9' },
    hand: [
      { color: 'blue', value: '1' },
      { color: 'gold', value: '9' },
      { color: 'red', value: '9' },
      { color: 'gold', value: '1' },
      { color: 'blue', value: '+2' },
      { color: 'gold', value: '6' },
      { color: 'blue', value: '4' },
      { color: 'red', value: '0' },
    ],
    needPlays: { basic: 2, medium: 3, advanced: 4 },
  },
  {
    id: 'uno-5', type: 'uno', title: 'Sfida UNO +2!',
    topCard: { color: 'red', value: '+2' },
    hand: [
      { color: 'red', value: '4' },
      { color: 'blue', value: '+2' },
      { color: 'green', value: '+2' },
      { color: 'gold', value: '2' },
      { color: 'red', value: '9' },
      { color: 'blue', value: '7' },
      { color: 'gold', value: '+2' },
      { color: 'green', value: '5' },
    ],
    needPlays: { basic: 2, medium: 3, advanced: 4 },
  },
  {
    id: 'uno-6', type: 'uno', title: 'Sfida UNO Finale',
    topCard: { color: 'gold', value: '⇄' },
    hand: [
      { color: 'gold', value: '5' },
      { color: 'red', value: '⇄' },
      { color: 'blue', value: '⇄' },
      { color: 'green', value: '⇄' },
      { color: 'red', value: '2' },
      { color: 'blue', value: '8' },
      { color: 'gold', value: '3' },
      { color: 'green', value: '1' },
    ],
    needPlays: { basic: 2, medium: 3, advanced: 4 },
  },
];

// ================= 6. RICOMPONI IL PUZZLE (6 — real assets!) =================
const PUZZLE_GAMES: PuzzleDef[] = [
  { id: 'puz-1', type: 'puzzle', title: 'Puzzle Villaggio', image: 'backdrops/stage1.webp', label: 'Villaggio di Babbo Natale' },
  { id: 'puz-2', type: 'puzzle', title: 'Puzzle Foresta', image: 'backdrops/stage2.webp', label: 'Foresta Innevata' },
  { id: 'puz-3', type: 'puzzle', title: 'Puzzle Lago Ghiacciato', image: 'backdrops/stage3.webp', label: 'Lago Ghiacciato' },
  { id: 'puz-4', type: 'puzzle', title: 'Puzzle Fabbrica', image: 'backdrops/stage4.webp', label: 'Fabbrica dei Giocattoli' },
  { id: 'puz-5', type: 'puzzle', title: 'Puzzle Aurora', image: 'backdrops/stage5.webp', label: 'Aurora Boreale' },
  { id: 'puz-6', type: 'puzzle', title: 'Puzzle Stella Cometa', image: 'backdrops/stage6.webp', label: 'Finale Stella Cometa' },
];

// ================= 7. L'IMPICCATO (6) =================
const HANG_GAMES: ImpiccatoDef[] = [
  {
    id: 'hang-1', type: 'impiccato', title: 'Impiccato Natalizio',
    words: {
      basic: { word: 'SLITTA', hint: 'Mezzo volante di Babbo Natale', maxErrors: 6 },
      medium: { word: 'PANETTONE', hint: 'Dolce tipico milanese di Natale', maxErrors: 5 },
      advanced: { word: 'STELLA COMETA', hint: 'Guida i Re Magi nel cielo', maxErrors: 5 },
    },
  },
  {
    id: 'hang-2', type: 'impiccato', title: 'Impiccato Sigle TV',
    words: {
      basic: { word: 'PUFFI', hint: 'Piccoli ometti blu nel bosco', maxErrors: 6 },
      medium: { word: 'GOLDRAKE', hint: 'Robot gigante di Actarus', maxErrors: 5 },
      advanced: { word: 'MILA E SHIRO', hint: 'Due cuori nella pallavolo', maxErrors: 5 },
    },
  },
  {
    id: 'hang-3', type: 'impiccato', title: 'Impiccato Serie Cult',
    words: {
      basic: { word: 'FRIENDS', hint: 'Sei amici al Central Perk', maxErrors: 6 },
      medium: { word: 'SHELDON', hint: 'Fisico geniale di Big Bang Theory', maxErrors: 5 },
      advanced: { word: 'CENTRAL PERK', hint: 'Il bar del divano arancione', maxErrors: 5 },
    },
  },
  {
    id: 'hang-4', type: 'impiccato', title: 'Impiccato Napoli',
    words: {
      basic: { word: 'SOLE', hint: "'O ___ mio!", maxErrors: 6 },
      medium: { word: 'FUNICULI', hint: 'Canzone per salire sul Vesuvio', maxErrors: 5 },
      advanced: { word: 'SANTA LUCIA', hint: 'Celebre barcarola napoletana', maxErrors: 5 },
    },
  },
  {
    id: 'hang-5', type: 'impiccato', title: 'Impiccato Pop Star',
    words: {
      basic: { word: 'MADONNA', hint: 'Regina del pop anni 80', maxErrors: 6 },
      medium: { word: 'RAFFAELLA', hint: 'Icona del Tuca Tuca', maxErrors: 5 },
      advanced: { word: 'BEYONCE', hint: 'Voce potente di Single Ladies', maxErrors: 5 },
    },
  },
  {
    id: 'hang-6', type: 'impiccato', title: 'Impiccato Star Trek',
    words: {
      basic: { word: 'SPOCK', hint: 'Vulcaniano con orecchie a punta', maxErrors: 6 },
      medium: { word: 'ENTERPRISE', hint: 'La celebre astronave della flotta', maxErrors: 5 },
      advanced: { word: 'TELETRASPORTO', hint: 'Energia, capitano!', maxErrors: 5 },
    },
  },
];

// ================= 8. CRUCIPUZZLE (6) =================
const WORD_GAMES: CrucipuzzleDef[] = [
  {
    id: 'word-1', type: 'crucipuzzle', title: 'Crucipuzzle Feste', seed: 11,
    words: {
      basic: { size: 5, list: ['NEVE', 'DONO'] },
      medium: { size: 6, list: ['NEVE', 'ALBERO', 'DONO'] },
      advanced: { size: 7, list: ['NATALE', 'ALBERO', 'STELLA', 'NEVE'] },
    },
  },
  {
    id: 'word-2', type: 'crucipuzzle', title: 'Crucipuzzle Tavola', seed: 23,
    words: {
      basic: { size: 5, list: ['TORTE', 'VINO'] },
      medium: { size: 6, list: ['DOLCE', 'CENA', 'TORTA'] },
      advanced: { size: 7, list: ['PANDORO', 'TORRONE', 'BRINDI', 'CENA'] },
    },
  },
  {
    id: 'word-3', type: 'crucipuzzle', title: 'Crucipuzzle Regali', seed: 37,
    words: {
      basic: { size: 5, list: ['PACCO', 'NODO'] },
      medium: { size: 6, list: ['FIOCCO', 'PACCO', 'GIOCO'] },
      advanced: { size: 7, list: ['REGALO', 'NASTRO', 'SCATOLA', 'GIOCO'] },
    },
  },
  {
    id: 'word-4', type: 'crucipuzzle', title: 'Crucipuzzle Polo Nord', seed: 41,
    words: {
      basic: { size: 5, list: ['RENNA', 'ELFO'] },
      medium: { size: 6, list: ['SLITTA', 'RENNA', 'ELFO'] },
      advanced: { size: 7, list: ['SLITTA', 'RENNA', 'NEVICA', 'ELFO'] },
    },
  },
  {
    id: 'word-5', type: 'crucipuzzle', title: 'Crucipuzzle Musica', seed: 53,
    words: {
      basic: { size: 5, list: ['CORO', 'NOTA'] },
      medium: { size: 6, list: ['CANTO', 'NOTA', 'FESTA'] },
      advanced: { size: 7, list: ['MUSICA', 'CANTO', 'CAMPANA', 'NOTA'] },
    },
  },
  {
    id: 'word-6', type: 'crucipuzzle', title: 'Crucipuzzle Battle', seed: 67,
    words: {
      basic: { size: 5, list: ['GARA', 'MANA'] },
      medium: { size: 6, list: ['PISTA', 'MANA', 'PREMIO'] },
      advanced: { size: 7, list: ['BATTLE', 'POTERE', 'PREMIO', 'PISTA'] },
    },
  },
];

export const ALL_MINIGAMES: Record<string, AnyMinigameDef> = Object.fromEntries(
  [
    ...DIFF_GAMES,
    ...SUDOKU_GAMES,
    ...SEQ_GAMES,
    ...WHO_GAMES,
    ...UNO_GAMES,
    ...PUZZLE_GAMES,
    ...HANG_GAMES,
    ...WORD_GAMES,
  ].map((g) => [g.id, g]),
);

export function getMinigamesByType(type: MinigameType): AnyMinigameDef[] {
  return Object.values(ALL_MINIGAMES).filter((g) => g.type === type);
}

export { localizeMinigame } from './minigamesEn';
