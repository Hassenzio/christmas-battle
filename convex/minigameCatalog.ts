export type MinigameType =
  | 'trova_differenza'
  | 'sudoku'
  | 'sequenza'
  | 'indovina_chi'
  | 'uno'
  | 'puzzle'
  | 'impiccato'
  | 'crucipuzzle';

export interface MinigameCatalogEntry {
  id: string;
  type: MinigameType;
  title: string;
  emoji: string;
  durations: { basic: number; medium: number; advanced: number };
}

export const MINIGAME_TYPES: MinigameType[] = [
  'trova_differenza',
  'sudoku',
  'sequenza',
  'indovina_chi',
  'uno',
  'puzzle',
  'impiccato',
  'crucipuzzle',
];

export const MINIGAME_TYPE_META: Record<MinigameType, { label: string; emoji: string; color: string }> = {
  trova_differenza: { label: 'Trova la differenza', emoji: '🔍', color: '#E63946' },
  sudoku: { label: 'Sudoku 4×4', emoji: '🔢', color: '#1D6FD6' },
  sequenza: { label: 'Sequenza corretta', emoji: '📶', color: '#F4A261' },
  indovina_chi: { label: 'Indovina Chi', emoji: '🕵️', color: '#9D4EDD' },
  uno: { label: 'UNO Natalizio', emoji: '🃏', color: '#D62839' },
  puzzle: { label: 'Ricomponi il Puzzle', emoji: '🧩', color: '#2A9D8F' },
  impiccato: { label: "L'Impiccato", emoji: '🪢', color: '#FB8500' },
  crucipuzzle: { label: 'Crucipuzzle', emoji: '🔤', color: '#0096C7' },
};

// 8 tipologie × 6 contenuti = 48 mini-game (base temporale ≥ 30 s, scala per complessità/difficoltà)
export const MINIGAME_CATALOG: MinigameCatalogEntry[] = [
  // 1. TROVA LA DIFFERENZA (30 / 40 / 50 s)
  { id: 'diff-1', type: 'trova_differenza', title: 'Albero di Babbo Natale', emoji: '🔍', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'diff-2', type: 'trova_differenza', title: 'Camino delle Calze', emoji: '🔍', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'diff-3', type: 'trova_differenza', title: 'Slitta nella Notte', emoji: '🔍', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'diff-4', type: 'trova_differenza', title: 'Pupazzo di Neve', emoji: '🔍', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'diff-5', type: 'trova_differenza', title: 'Tavola di Natale', emoji: '🔍', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'diff-6', type: 'trova_differenza', title: 'Baita Innevata', emoji: '🔍', durations: { basic: 30, medium: 40, advanced: 50 } },

  // 2. SUDOKU 4x4 (35 / 50 / 65 s)
  { id: 'sudo-1', type: 'sudoku', title: 'Sudoku dei Doni', emoji: '🔢', durations: { basic: 35, medium: 50, advanced: 65 } },
  { id: 'sudo-2', type: 'sudoku', title: 'Sudoku dell’Aurora', emoji: '🔢', durations: { basic: 35, medium: 50, advanced: 65 } },
  { id: 'sudo-3', type: 'sudoku', title: 'Sudoku dei Fiocchi', emoji: '🔢', durations: { basic: 35, medium: 50, advanced: 65 } },
  { id: 'sudo-4', type: 'sudoku', title: 'Sudoku delle Renne', emoji: '🔢', durations: { basic: 35, medium: 50, advanced: 65 } },
  { id: 'sudo-5', type: 'sudoku', title: 'Sudoku della Cometa', emoji: '🔢', durations: { basic: 35, medium: 50, advanced: 65 } },
  { id: 'sudo-6', type: 'sudoku', title: 'Sudoku dei Pandori', emoji: '🔢', durations: { basic: 35, medium: 50, advanced: 65 } },

  // 3. RICOSTRUISCI SEQUENZA (30 / 40 / 50 s)
  { id: 'seq-1', type: 'sequenza', title: 'Timeline Natale', emoji: '📶', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'seq-2', type: 'sequenza', title: 'Ordina gli Anni Pop', emoji: '📶', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'seq-3', type: 'sequenza', title: 'Serie TV Cult', emoji: '📶', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'seq-4', type: 'sequenza', title: 'Preparare il Cenone', emoji: '📶', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'seq-5', type: 'sequenza', title: 'Notte della Slitta', emoji: '📶', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'seq-6', type: 'sequenza', title: 'Evoluzione Cartoni', emoji: '📶', durations: { basic: 30, medium: 40, advanced: 50 } },

  // 4. INDOVINA CHI (30 / 40 / 50 s)
  { id: 'who-1', type: 'indovina_chi', title: 'Chi si nasconde?', emoji: '🕵️', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'who-2', type: 'indovina_chi', title: 'Profilo Segreto', emoji: '🕵️', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'who-3', type: 'indovina_chi', title: 'Identikit Funko', emoji: '🕵️', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'who-4', type: 'indovina_chi', title: 'Missione Potere', emoji: '🕵️', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'who-5', type: 'indovina_chi', title: 'Allarme in Pista', emoji: '🕵️', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'who-6', type: 'indovina_chi', title: 'Ombra del Polo Nord', emoji: '🕵️', durations: { basic: 30, medium: 40, advanced: 50 } },

  // 5. UNO NATALIZIO (30 / 40 / 50 s)
  { id: 'uno-1', type: 'uno', title: 'Sfida UNO Rossa', emoji: '🃏', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'uno-2', type: 'uno', title: 'Sfida UNO Oro', emoji: '🃏', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'uno-3', type: 'uno', title: 'Sfida UNO Verde', emoji: '🃏', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'uno-4', type: 'uno', title: 'Sfida UNO Blu', emoji: '🃏', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'uno-5', type: 'uno', title: 'Sfida UNO +2!', emoji: '🃏', durations: { basic: 30, medium: 40, advanced: 50 } },
  { id: 'uno-6', type: 'uno', title: 'Sfida UNO Finale', emoji: '🃏', durations: { basic: 30, medium: 40, advanced: 50 } },

  // 6. RICOMPONI IL PUZZLE (30 / 45 / 65 s)
  { id: 'puz-1', type: 'puzzle', title: 'Puzzle Villaggio', emoji: '🧩', durations: { basic: 30, medium: 45, advanced: 65 } },
  { id: 'puz-2', type: 'puzzle', title: 'Puzzle Foresta', emoji: '🧩', durations: { basic: 30, medium: 45, advanced: 65 } },
  { id: 'puz-3', type: 'puzzle', title: 'Puzzle Lago Ghiacciato', emoji: '🧩', durations: { basic: 30, medium: 45, advanced: 65 } },
  { id: 'puz-4', type: 'puzzle', title: 'Puzzle Fabbrica', emoji: '🧩', durations: { basic: 30, medium: 45, advanced: 65 } },
  { id: 'puz-5', type: 'puzzle', title: 'Puzzle Aurora', emoji: '🧩', durations: { basic: 30, medium: 45, advanced: 65 } },
  { id: 'puz-6', type: 'puzzle', title: 'Puzzle Stella Cometa', emoji: '🧩', durations: { basic: 30, medium: 45, advanced: 65 } },

  // 7. L'IMPICCATO (35 / 45 / 55 s)
  { id: 'hang-1', type: 'impiccato', title: 'Impiccato Natalizio', emoji: '🪢', durations: { basic: 35, medium: 45, advanced: 55 } },
  { id: 'hang-2', type: 'impiccato', title: 'Impiccato Sigle TV', emoji: '🪢', durations: { basic: 35, medium: 45, advanced: 55 } },
  { id: 'hang-3', type: 'impiccato', title: 'Impiccato Serie Cult', emoji: '🪢', durations: { basic: 35, medium: 45, advanced: 55 } },
  { id: 'hang-4', type: 'impiccato', title: 'Impiccato Napoli', emoji: '🪢', durations: { basic: 35, medium: 45, advanced: 55 } },
  { id: 'hang-5', type: 'impiccato', title: 'Impiccato Pop Star', emoji: '🪢', durations: { basic: 35, medium: 45, advanced: 55 } },
  { id: 'hang-6', type: 'impiccato', title: 'Impiccato Star Trek', emoji: '🪢', durations: { basic: 35, medium: 45, advanced: 55 } },

  // 8. CRUCIPUZZLE (35 / 50 / 65 s)
  { id: 'word-1', type: 'crucipuzzle', title: 'Crucipuzzle Feste', emoji: '🔤', durations: { basic: 35, medium: 50, advanced: 65 } },
  { id: 'word-2', type: 'crucipuzzle', title: 'Crucipuzzle Tavola', emoji: '🔤', durations: { basic: 35, medium: 50, advanced: 65 } },
  { id: 'word-3', type: 'crucipuzzle', title: 'Crucipuzzle Regali', emoji: '🔤', durations: { basic: 35, medium: 50, advanced: 65 } },
  { id: 'word-4', type: 'crucipuzzle', title: 'Crucipuzzle Polo Nord', emoji: '🔤', durations: { basic: 35, medium: 50, advanced: 65 } },
  { id: 'word-5', type: 'crucipuzzle', title: 'Crucipuzzle Musica', emoji: '🔤', durations: { basic: 35, medium: 50, advanced: 65 } },
  { id: 'word-6', type: 'crucipuzzle', title: 'Crucipuzzle Battle', emoji: '🔤', durations: { basic: 35, medium: 50, advanced: 65 } },
];

export const MINIGAME_BY_ID: Record<string, MinigameCatalogEntry> = Object.fromEntries(
  MINIGAME_CATALOG.map((m) => [m.id, m]),
);
