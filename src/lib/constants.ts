import type { CharacterId, QuizLevel } from './types';

export interface StageMeta {
  stage: number;
  name: string;
  corner: string;
  color: string;
  accent: string;
  emoji: string;
  backdrop: string;
}

const base = import.meta.env.BASE_URL;

export const assetUrl = (path: string): string => `${base}assets/${path}`;

export const STAGES: StageMeta[] = [
  {
    stage: 1,
    name: 'Villaggio di Babbo Natale',
    corner: 'Partenza & Cassetta del Polo',
    color: '#D62839',
    accent: '#FFE066',
    emoji: '🎅',
    backdrop: assetUrl('backdrops/stage1.webp'),
  },
  {
    stage: 2,
    name: 'Foresta Innevata',
    corner: 'Rifugio degli Elfi',
    color: '#1E5631',
    accent: '#A8E6CF',
    emoji: '🌲',
    backdrop: assetUrl('backdrops/stage2.webp'),
  },
  {
    stage: 3,
    name: 'Lago Ghiacciato',
    corner: 'Pista di Pattinaggio',
    color: '#0077B6',
    accent: '#90E0EF',
    emoji: '❄️',
    backdrop: assetUrl('backdrops/stage3.webp'),
  },
  {
    stage: 4,
    name: 'Fabbrica dei Giocattoli',
    corner: 'Nastro Trasportatore',
    color: '#E76F51',
    accent: '#FFD166',
    emoji: '🎁',
    backdrop: assetUrl('backdrops/stage4.webp'),
  },
  {
    stage: 5,
    name: 'Aurora Boreale',
    corner: 'Slitta di Rudolph',
    color: '#5A189A',
    accent: '#72EFDD',
    emoji: '🌌',
    backdrop: assetUrl('backdrops/stage5.webp'),
  },
  {
    stage: 6,
    name: 'FINALE — Stella Cometa',
    corner: 'Podio del Traguardo',
    color: '#C99700',
    accent: '#FFF3B0',
    emoji: '⭐',
    backdrop: assetUrl('backdrops/stage6.webp'),
  },
];

export const getStageMeta = (stage: number): StageMeta =>
  STAGES[Math.max(0, Math.min(STAGES.length - 1, stage - 1))];

export const THEME_META: Record<string, { label: string; emoji: string; color: string }> = {
  cartoni_80_90: { label: 'Cartoni anni 80-90', emoji: '📺', color: '#FF6B6B' },
  sigle_tv: { label: 'Sigle TV', emoji: '🎵', color: '#F77F00' },
  cantanti_usa: { label: 'Cantanti USA', emoji: '🎤', color: '#E040FB' },
  cuccarini_parisi_carra: { label: 'Cuccarini · Parisi · Carrà', emoji: '💃', color: '#FF4D8D' },
  friends: { label: 'Friends', emoji: '☕', color: '#7B2CBF' },
  glee: { label: 'Glee', emoji: '🎶', color: '#00B4D8' },
  modern_family: { label: 'Modern Family', emoji: '🏠', color: '#2A9D8F' },
  star_trek: { label: 'Star Trek', emoji: '🖖', color: '#3A56D4' },
  big_bang_theory: { label: 'The Big Bang Theory', emoji: '⚛️', color: '#E63946' },
  classici_napoletani: { label: 'Classici Napoletani', emoji: '🎸', color: '#F4A261' },
  cocktail_alcolici: { label: 'Cocktail e Alcolici', emoji: '🍸', color: '#00BFA5' },
  cucina_italiana: { label: 'Cucina Italiana', emoji: '🍝', color: '#2A9D5C' },
  cucina_cubana: { label: 'Cucina Cubana', emoji: '🇨🇺', color: '#F77F00' },
  musical: { label: 'Musical', emoji: '🎭', color: '#9D4EDD' },
  citta_usa: { label: 'Città USA', emoji: '🗽', color: '#1D6FD6' },
  storia_arte: { label: "Storia dell'arte", emoji: '🎨', color: '#FF4D8D' },
  harry_potter: { label: 'Harry Potter', emoji: '⚡', color: '#7F1D1D' },
  barbie: { label: 'Barbie', emoji: '💖', color: '#EC4899' },
  logica: { label: 'Logica', emoji: '🧠', color: '#0EA5E9' },
  matematica: { label: 'Matematica', emoji: '➗', color: '#2563EB' },
  grammatica: { label: 'Grammatica', emoji: '📖', color: '#059669' },
  fantozzi: { label: 'Fantozzi', emoji: '☁️', color: '#D97706' },
  cartoni_tristi: { label: 'Cartoni Tristi', emoji: '🥹', color: '#6366F1' },
};

export const getThemeMeta = (theme: string) =>
  THEME_META[theme] ?? { label: theme.replaceAll('_', ' '), emoji: '❓', color: '#3A56D4' };

export const LEVEL_META: Record<QuizLevel, { label: string; points: string; color: string; desc: string }> = {
  basic: { label: 'BASIC', points: '+2 🎁', color: '#2A9D8F', desc: '+2 PREMIO + bonus velocità' },
  medium: { label: 'MEDIUM', points: '+4 🎁', color: '#F4A261', desc: '+4 PREMIO + bonus velocità' },
  advanced: { label: 'ADVANCED', points: '+7 🎁', color: '#E63946', desc: '+7 PREMIO + bonus velocità' },
};

export const CHARACTER_ORDER: CharacterId[] = [
  'giovanni',
  'elvira',
  'roberto',
  'angelo',
  'salvatore',
  'marco',
  'humberto',
  'bepi',
  'enzo',
];

export interface MangaPowerSpec {
  kanji: string;
  onomatopoeia: string;
  cry: string;
  subCry: string;
  accentA: string;
  accentB: string;
  bgDark: string;
  motif: 'fire' | 'koala' | 'arrow' | 'ribbon' | 'digital' | 'sun' | 'tropical' | 'alchemy' | 'cosmic';
  targetCount: number;
  tagline: string;
}

export const MANGA_SPECS: Record<string, MangaPowerSpec> = {
  giovanni: {
    kanji: '炎龍',
    onomatopoeia: 'FOOOOM!!',
    cry: '🔥 CHE ARDA IL FUOCO CELESTE!! 🔥',
    subCry: 'VORTEX FOOOOM!!',
    accentA: '#FF5722',
    accentB: '#FFD166',
    bgDark: '#2B0909',
    motif: 'fire',
    targetCount: 1,
    tagline: 'FUOCO CELESTE',
  },
  elvira: {
    kanji: '抱撃',
    onomatopoeia: 'GYUUU!!',
    cry: '🐨 ABBRACCIO ASTRALE… NON SCAPPI!! 💜',
    subCry: 'CRUSH GYUUU!!',
    accentA: '#E040FB',
    accentB: '#FF4D8D',
    bgDark: '#220636',
    motif: 'koala',
    targetCount: 1,
    tagline: 'ABBRACCIO ASTRALE',
  },
  roberto: {
    kanji: '虚矢',
    onomatopoeia: 'ZDOOOOM!!',
    cry: '🏹 FRECCIA DEL NULLA… FINE DEI SOGNI!! 🌌',
    subCry: 'PIERCE ZDOOOOM!!',
    accentA: '#3A56D4',
    accentB: '#7BDFF2',
    bgDark: '#060D2A',
    motif: 'arrow',
    targetCount: 3,
    tagline: 'NULLA COSMICO',
  },
  angelo: {
    kanji: '絹縛',
    onomatopoeia: 'SHUUT!!',
    cry: '🎀 SACRO NASTRO DI KATHMANDU… AVVOLGI TUTTI!! ✨',
    subCry: 'SWISH SHUUT!!',
    accentA: '#00BFA5',
    accentB: '#F4D35E',
    bgDark: '#042724',
    motif: 'ribbon',
    targetCount: 0,
    tagline: 'NASTRO DI CHIFFON',
  },
  salvatore: {
    kanji: '電脳',
    onomatopoeia: 'BZZZZT!!',
    cry: '💻 OVERLOAD DEI MILLE DISPLAY… QUIZ ESTREMO!! ⚡',
    subCry: 'GLITCH BZZZZT!!',
    accentA: '#00B0FF',
    accentB: '#90E0EF',
    bgDark: '#04192E',
    motif: 'digital',
    targetCount: 0,
    tagline: 'SINGLE-SHOT EXTREME',
  },
  marco: {
    kanji: '太陽',
    onomatopoeia: 'AWOOOOO!!',
    cry: '🐺 SALUTO AL SOLE… VI RUBO IL TEMPO!! ☀️',
    subCry: 'ULULO AWOOOOO!!',
    accentA: '#FFB300',
    accentB: '#FFE66D',
    bgDark: '#2C1700',
    motif: 'sun',
    targetCount: 0,
    tagline: 'FURTO DI TEMPO',
  },
  humberto: {
    kanji: '南風',
    onomatopoeia: 'CHA-CHA!!',
    cry: '🌴 RITMO CARAIBICO… COPIO IL TUO POTERE!! 💃',
    subCry: 'SALSA CHA-CHA!!',
    accentA: '#26A69A',
    accentB: '#FF6B6B',
    bgDark: '#062624',
    motif: 'tropical',
    targetCount: 0,
    tagline: 'COPIA CARAIBICA',
  },
  bepi: {
    kanji: '錬金',
    onomatopoeia: 'GLUB-FZZZ!!',
    cry: '🧪 EROSIONE ALCHEMICA… MARIAMANGIAFAGIOLINELBARATTOLO!! ✨',
    subCry: 'EROSION FZZZ!!',
    accentA: '#10B981',
    accentB: '#E2E8F0',
    bgDark: '#022C22',
    motif: 'alchemy',
    targetCount: 0,
    tagline: 'EROSIONE ALCHEMICA',
  },
  enzo: {
    kanji: '消去',
    onomatopoeia: 'BAAAANG!!',
    cry: '🍽️ CAMERIERE DISPERATO… CANCELLAZIONE UNIVERSALE!! 💥',
    subCry: 'ERASE BAAAANG!!',
    accentA: '#DC2626',
    accentB: '#FBBF24',
    bgDark: '#2B0606',
    motif: 'cosmic',
    targetCount: 3,
    tagline: 'CANCELLAZIONE UNIVERSALE',
  },
};

const CUSTOM_AVATAR_CACHE = new Map<string, string>();
const CUSTOM_PORTRAIT_CACHE = new Map<string, string>();

export function registerCustomCharacterUrls(
  chars: Array<{ id: string; avatar_url?: string | null; portrait_url?: string | null }>,
) {
  for (const c of chars) {
    if (c.avatar_url) CUSTOM_AVATAR_CACHE.set(c.id, c.avatar_url);
    if (c.portrait_url) CUSTOM_PORTRAIT_CACHE.set(c.id, c.portrait_url);
    else if (c.avatar_url) CUSTOM_PORTRAIT_CACHE.set(c.id, c.avatar_url);
  }
}

export const avatarUrl = (id: CharacterId, char?: { avatar_url?: string | null }) =>
  char?.avatar_url ?? CUSTOM_AVATAR_CACHE.get(id) ?? assetUrl(`avatars/${id}.webp`);
export const portraitUrl = (id: CharacterId, char?: { portrait_url?: string | null; avatar_url?: string | null }) =>
  char?.portrait_url ??
  char?.avatar_url ??
  CUSTOM_PORTRAIT_CACHE.get(id) ??
  CUSTOM_AVATAR_CACHE.get(id) ??
  assetUrl(`portraits/${id}.webp`);
export const splashUrl = (id: CharacterId, char?: { avatar_url?: string | null }) =>
  id.startsWith('custom_') ? avatarUrl(id, char) : assetUrl(`splash/${id}.webp`);
export const logoUrl = () => assetUrl('logo.webp');

export const MILESTONE_KIND_META: Record<
  'one_vs_one' | 'team_vs_team' | 'gold',
  { emoji: string; labelIt: string; labelEn: string; color: string; bg: string }
> = {
  one_vs_one: { emoji: '🥊', labelIt: '1 VS 1', labelEn: '1 VS 1', color: '#FF6B6B', bg: '#7F1D1D' },
  team_vs_team: { emoji: '🛡️', labelIt: 'TEAM', labelEn: 'TEAM', color: '#38BDF8', bg: '#0C4A6E' },
  gold: { emoji: '👑', labelIt: 'GOLD', labelEn: 'GOLD', color: '#FDE047', bg: '#713F12' },
};

export const GAUNTLET_GAME_META: Record<
  'topo' | 'wizard' | 'taboo' | 'ostacoli',
  { emoji: string; nameIt: string; nameEn: string; descIt: string; descEn: string; color: string }
> = {
  topo: {
    emoji: '🐭',
    nameIt: 'Cattura il Topo',
    nameEn: 'Catch the Mouse',
    descIt: 'Colpisci i topi dalla gruviera! Dopo metà gara partono doppi spawn, trappole frequenti e topi d’oro +5.',
    descEn: 'Tap mice popping from Swiss cheese! Past halfway: double spawns, frequent traps & +5 gold mice.',
    color: '#F59E0B',
  },
  wizard: {
    emoji: '🪄',
    nameIt: 'HP Funky Wizard',
    nameEn: 'HP Funky Wizard',
    descIt: 'Traccia le rune col dito! Dopo metà gara solo sigilli avanzati, timer incantesimo e punti ×1.5/×2.',
    descEn: 'Trace runes with your finger! Past halfway: advanced spells only, spell countdown & ×1.5/×2 pts.',
    color: '#8B5CF6',
  },
  taboo: {
    emoji: '🚨',
    nameIt: 'Tabù Time',
    nameEn: 'Taboo Time',
    descIt: 'Tabellone 8 caselle, carte bilingue e buzzer! Dopo metà gara fase lampo: clessidra 20s → 15s.',
    descEn: '8-tile board, bilingual cards & buzzer! Past halfway: blitz rounds with 20s → 15s turns.',
    color: '#EF4444',
  },
  ostacoli: {
    emoji: '🏃',
    nameIt: 'Corsa ad Ostacoli / Staffetta',
    nameEn: 'Hurdle Race / Relay',
    descIt: 'Corri e salta! Dopo metà gara gli ostacoli accelerano forte e gli urti fanno arretrare. In Team: STAFFETTA.',
    descEn: 'Run & jump! Past halfway: fierce hurdle speed & knockback stumbles. Team mode: baton RELAY.',
    color: '#10B981',
  },
};

export const buildJoinUrl = (code: string): string => {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://hassenzio.github.io';
  return `${origin}${base}#/join/${code.toUpperCase()}`;
};
