import type { AnyMinigameDef } from './minigames';
import type { QuizLevel } from '../lib/types';

type MiniOverride =
  | { title: string; labels?: Record<string, string> }
  | { title: string; prompt?: string; items?: Record<QuizLevel, string[]> }
  | { title: string; clues?: Record<QuizLevel, string[]> }
  | { title: string; label?: string }
  | { title: string; words?: Record<QuizLevel, { word: string; hint: string; maxErrors: number }> }
  | { title: string; searchWords?: Record<QuizLevel, { size: number; list: string[] }> };

const EN_MINIGAMES: Record<string, MiniOverride> = {
  // 1. Spot the Difference
  'diff-1': { title: "Santa's Tree", labels: { a: 'Topper', b: 'Left bauble', c: 'Right gift', d: 'Bell', e: 'Candy cane' } },
  'diff-2': { title: 'Stocking Fireplace', labels: { a: 'Left stocking', b: 'Candle', c: 'Wreath', d: 'Cookie', e: 'Milk' } },
  'diff-3': { title: 'Night Sleigh', labels: { a: 'Moon', b: 'Reindeer', c: 'Santa', d: 'Gift sack', e: 'Star' } },
  'diff-4': { title: 'Frosty Snowman', labels: { a: 'Hat', b: 'Scarf', c: 'Sky', d: 'Right pine', e: 'Broom' } },
  'diff-5': { title: 'Christmas Table', labels: { a: 'Cake', b: 'Toast', c: 'Candle', d: 'Gift', e: 'Star' } },
  'diff-6': { title: 'Snowy Cabin', labels: { a: 'Sky', b: 'Left tree', c: 'Right deer', d: 'Heart', e: 'Sleigh' } },

  // 2. Sudoku
  'sudo-1': { title: 'Gift Sudoku' },
  'sudo-2': { title: 'Aurora Sudoku' },
  'sudo-3': { title: 'Snowflake Sudoku' },
  'sudo-4': { title: 'Reindeer Sudoku' },
  'sudo-5': { title: 'Comet Sudoku' },
  'sudo-6': { title: 'Sweet Sudoku' },

  // 3. Sequence
  'seq-1': {
    title: 'Holiday Timeline',
    prompt: 'Put the holiday dates in order (earliest → latest)',
    items: {
      basic: ['Dec 1', 'Christmas Eve (Dec 24)', 'Christmas Day (Dec 25)', "New Year's Day (Jan 1)"],
      medium: ['Dec 8 (Immaculate)', 'Christmas Eve (Dec 24)', 'Christmas Day (Dec 25)', 'Dec 26 (Boxing Day)', 'Epiphany (Jan 6)'],
      advanced: ['Dec 8 (Immaculate)', 'St. Lucia (Dec 13)', 'Christmas Eve (Dec 24)', 'Christmas Day (Dec 25)', 'Dec 26 (Boxing Day)', 'Epiphany (Jan 6)'],
    },
  },
  'seq-2': {
    title: 'Order the Pop Eras',
    prompt: 'From earliest debut to most recent!',
    items: {
      basic: ['Raffaella Carrà (1960)', 'Madonna (1982)', 'Beyoncé (1997)', 'Taylor Swift (2006)'],
      medium: ['Raffaella Carrà (1960)', 'Heather Parisi (1979)', 'Madonna (1982)', 'Mariah Carey (1990)', 'Lady Gaga (2008)'],
      advanced: ['Raffaella Carrà (1960)', 'Heather Parisi (1979)', 'Lorella Cuccarini (1985)', 'Mariah Carey (1990)', 'Rihanna (2005)', 'Lady Gaga (2008)'],
    },
  },
  'seq-3': {
    title: 'Cult TV Timeline',
    prompt: 'Order by original TV premiere (oldest → newest)',
    items: {
      basic: ['Star Trek (1966)', 'Friends (1994)', 'The Big Bang Theory (2007)', 'Modern Family (2009)'],
      medium: ['Star Trek (1966)', 'Star Trek TNG (1987)', 'Friends (1994)', 'The Big Bang Theory (2007)', 'Glee (2009)'],
      advanced: ['Star Trek (1966)', 'Star Trek TNG (1987)', 'Friends (1994)', 'The Big Bang Theory (2007)', 'Glee (May 2009)', 'Modern Family (Sep 2009)'],
    },
  },
  'seq-4': {
    title: 'Holiday Feast Order',
    prompt: 'Order the dinner courses from start to finish',
    items: {
      basic: ['Appetizer', 'First course (pasta)', 'Main & sides', 'Panettone cake'],
      medium: ['Aperitivo', 'Appetizer', 'First course', 'Main dish', 'Dessert & Espresso'],
      advanced: ['Aperitivo', 'Appetizer', 'First course', 'Main & sides', 'Nuts & dried fruit', 'Dessert & Toast'],
    },
  },
  'seq-5': {
    title: "Santa's Sleigh Night",
    prompt: "Follow Santa's Christmas Eve journey!",
    items: {
      basic: ['Load the gifts', 'Launch the sleigh', 'Climb down chimney', 'Leave the presents'],
      medium: ['Read the letters', 'Load the sleigh', 'Take off with reindeer', 'Slide down chimney', 'Eat the cookies'],
      advanced: ['Read the letters', 'Wrap the gifts', 'Harness the reindeer', 'Fly into the night', 'Slide down chimney', 'Drink milk & cookies'],
    },
  },
  'seq-6': {
    title: 'Classic Cartoons',
    prompt: 'Order by original TV debut',
    items: {
      basic: ['Heidi (1974)', 'Grendizer (1975)', 'The Smurfs (1981)', 'Pokémon (1997)'],
      medium: ['Heidi (1974)', 'Grendizer (1975)', 'Candy Candy (1976)', 'The Smurfs (1981)', 'Sailor Moon (1992)'],
      advanced: ['Heidi (1974)', 'Grendizer (1975)', 'Candy Candy (1976)', 'Attacker You! (1984)', 'Dragon Ball Z (1989)', 'Sailor Moon (1992)'],
    },
  },

  // 4. Guess Who
  'who-1': {
    title: 'Who Is Hiding?',
    clues: {
      basic: ['His power summons celestial fire', 'Gifts 10 PRIZE points to another player', 'His name starts with G'],
      medium: ['Unleashes the Sangiovanniarchism vortex', 'Very generous with his power', 'Restores +5 PRIZE to himself'],
      advanced: ['Manga cry glows with celestial fire', 'Boosts a chosen ally', 'Takes the red lane on the track'],
    },
  },
  'who-2': {
    title: 'Secret Profile',
    clues: {
      basic: ['Has a koala-themed power!', 'Steals up to 10 PRIZE from 1 target', 'Only woman in the cast'],
      medium: ['Extracts the astral soul', 'Wears a bow on her Funko head', 'Takes points from one rival'],
      advanced: ['Extreme koala hug power', 'Targets strictly 1 opponent', 'Takes the purple lane on the track'],
    },
  },
  'who-3': {
    title: 'Funko Sketch',
    clues: {
      basic: ['Fires the Arrow of Cosmic Void', 'Hits up to 3 opponents', 'Erases 10 PRIZE from rivals'],
      medium: ['Total destruction of dreams', 'Only power picking 3 different targets', 'Also gains +5 PRIZE for himself'],
      advanced: ['Erases rather than steals points', 'Brutal against runaway leaders', 'Takes the blue lane on the track'],
    },
  },
  'who-4': {
    title: 'Power Mission',
    clues: {
      basic: ['Wields the Sacred Chiffon Ribbon', 'Hits ALL other players', 'Steals 2 points from each'],
      medium: ['Mentions the city of Kathmandu', 'Needs zero target picks', 'More players = bigger haul!'],
      advanced: ['Zero MANA refund from his power', 'Steady area-of-effect steal', 'Takes the emerald lane on the track'],
    },
  },
  'who-5': {
    title: 'Track Alert',
    clues: {
      basic: ['Calls on MacGyver & digital screens', 'Launches an extreme single-shot quiz', 'Wrong answers lose 3 PRIZE'],
      medium: ['Only power that triggers a live question!', 'Does not answer his own quiz', 'Right answers gift him 1 MANA'],
      advanced: ['Thousand-display overload', 'Extreme difficulty question', 'Takes the cyan lane on the track'],
    },
  },
  'who-6': {
    title: 'North Pole Shadow',
    clues: {
      basic: ['Caribbean Cuban power theme', 'Can duplicate any other power!', 'His name starts with H'],
      medium: ['Known as the Bearded Cuban', 'Picks among the other 6 powers', 'Applies all personal bonuses to himself'],
      advanced: ['Swaying hip high-strategy move', 'Only chameleon power in the game', 'Outer lane on the track'],
    },
  },

  // 5. UNO
  'uno-1': { title: 'Red UNO Rush' },
  'uno-2': { title: 'Gold UNO Rush' },
  'uno-3': { title: 'Green UNO Rush' },
  'uno-4': { title: 'Blue UNO Rush' },
  'uno-5': { title: '+2 UNO Rush!' },
  'uno-6': { title: 'Finale UNO Rush' },

  // 6. Puzzle
  'puz-1': { title: 'Village Puzzle', label: "Santa's Village" },
  'puz-2': { title: 'Forest Puzzle', label: 'Snowy Forest' },
  'puz-3': { title: 'Frozen Lake Puzzle', label: 'Frozen Lake' },
  'puz-4': { title: 'Factory Puzzle', label: 'Toy Factory' },
  'puz-5': { title: 'Aurora Puzzle', label: 'Northern Lights' },
  'puz-6': { title: 'Comet Star Puzzle', label: 'Finale Guiding Star' },

  // 7. Hangman
  'hang-1': {
    title: 'Holiday Hangman',
    words: {
      basic: { word: 'SLEIGH', hint: "Santa's flying ride", maxErrors: 6 },
      medium: { word: 'MISTLETOE', hint: 'Kiss underneath it at Christmas', maxErrors: 5 },
      advanced: { word: 'NORTH STAR', hint: 'Bright guide in the winter sky', maxErrors: 5 },
    },
  },
  'hang-2': {
    title: 'TV Themes Hangman',
    words: {
      basic: { word: 'SMURFS', hint: 'Little blue forest friends', maxErrors: 6 },
      medium: { word: 'GRENDIZER', hint: 'Giant retro anime robot', maxErrors: 5 },
      advanced: { word: 'SAILOR MOON', hint: 'Magical guardian of the moon', maxErrors: 5 },
    },
  },
  'hang-3': {
    title: 'Cult TV Hangman',
    words: {
      basic: { word: 'FRIENDS', hint: 'Six pals at Central Perk', maxErrors: 6 },
      medium: { word: 'SHELDON', hint: 'Genius physicist saying Bazinga', maxErrors: 5 },
      advanced: { word: 'CENTRAL PERK', hint: 'Coffee shop with the orange couch', maxErrors: 5 },
    },
  },
  'hang-4': {
    title: 'Naples Hangman',
    words: {
      basic: { word: 'NAPLES', hint: 'Home of Pizza Margherita', maxErrors: 6 },
      medium: { word: 'MANDOLIN', hint: 'Classic Neapolitan string instrument', maxErrors: 5 },
      advanced: { word: 'SANTA LUCIA', hint: 'Famous Neapolitan harbor song', maxErrors: 5 },
    },
  },
  'hang-5': {
    title: 'Pop Star Hangman',
    words: {
      basic: { word: 'MADONNA', hint: '80s Queen of Pop', maxErrors: 6 },
      medium: { word: 'BEYONCE', hint: 'Voice of Single Ladies', maxErrors: 5 },
      advanced: { word: 'LADY GAGA', hint: 'Stefani Germanotta stage name', maxErrors: 5 },
    },
  },
  'hang-6': {
    title: 'Star Trek Hangman',
    words: {
      basic: { word: 'SPOCK', hint: 'Vulcan with pointed ears', maxErrors: 6 },
      medium: { word: 'ENTERPRISE', hint: 'Iconic Starfleet vessel', maxErrors: 5 },
      advanced: { word: 'HOLODECK', hint: '3D simulation room on board', maxErrors: 5 },
    },
  },

  // 8. Word Search
  'word-1': {
    title: 'Holiday Word Search',
    searchWords: {
      basic: { size: 5, list: ['SNOW', 'GIFT'] },
      medium: { size: 6, list: ['SNOW', 'TREE', 'GIFT'] },
      advanced: { size: 7, list: ['SANTA', 'TREE', 'STAR', 'SNOW'] },
    },
  },
  'word-2': {
    title: 'Feast Word Search',
    searchWords: {
      basic: { size: 5, list: ['CAKE', 'WINE'] },
      medium: { size: 6, list: ['PIE', 'WINE', 'FEAST'] },
      advanced: { size: 7, list: ['COOKIES', 'PIE', 'TOAST', 'WINE'] },
    },
  },
  'word-3': {
    title: 'Gifts Word Search',
    searchWords: {
      basic: { size: 5, list: ['GIFT', 'BOW'] },
      medium: { size: 6, list: ['TOYS', 'RIBBON', 'BOX'] },
      advanced: { size: 7, list: ['PRESENT', 'BOW', 'TOYS', 'BOX'] },
    },
  },
  'word-4': {
    title: 'North Pole Search',
    searchWords: {
      basic: { size: 5, list: ['DEER', 'ELF'] },
      medium: { size: 6, list: ['SLEIGH', 'DEER', 'ELF'] },
      advanced: { size: 7, list: ['SLEIGH', 'DEER', 'FROST', 'ELF'] },
    },
  },
  'word-5': {
    title: 'Music Word Search',
    searchWords: {
      basic: { size: 5, list: ['SONG', 'NOTE'] },
      medium: { size: 6, list: ['CAROL', 'NOTE', 'BELL'] },
      advanced: { size: 7, list: ['CAROLS', 'MUSIC', 'BELLS', 'NOTE'] },
    },
  },
  'word-6': {
    title: 'Battle Word Search',
    searchWords: {
      basic: { size: 5, list: ['RACE', 'MANA'] },
      medium: { size: 6, list: ['TRACK', 'MANA', 'PRIZE'] },
      advanced: { size: 7, list: ['BATTLE', 'POWER', 'PRIZE', 'TRACK'] },
    },
  },
};

export function localizeMinigame(def: AnyMinigameDef, lang: 'it' | 'en'): AnyMinigameDef {
  if (lang !== 'en') return def;
  const ov = EN_MINIGAMES[def.id];
  if (!ov) return def;

  if (def.type === 'trova_differenza' && 'labels' in ov && ov.labels) {
    return {
      ...def,
      title: ov.title,
      items: def.items.map((it) => ({ ...it, label: ov.labels?.[it.id] ?? it.label })),
    };
  }
  if (def.type === 'sequenza' && 'items' in ov && ov.items) {
    return { ...def, title: ov.title, prompt: ov.prompt ?? def.prompt, items: ov.items };
  }
  if (def.type === 'indovina_chi' && 'clues' in ov && ov.clues) {
    return { ...def, title: ov.title, clues: ov.clues };
  }
  if (def.type === 'puzzle' && 'label' in ov) {
    return { ...def, title: ov.title, label: ov.label ?? def.label };
  }
  if (def.type === 'impiccato' && 'words' in ov && ov.words) {
    return { ...def, title: ov.title, words: ov.words };
  }
  if (def.type === 'crucipuzzle' && 'searchWords' in ov && ov.searchWords) {
    return { ...def, title: ov.title, words: ov.searchWords };
  }
  return { ...def, title: ov.title };
}
