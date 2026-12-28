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
];

export interface MangaPowerSpec {
  kanji: string;
  onomatopoeia: string;
  cry: string;
  subCry: string;
  accentA: string;
  accentB: string;
  bgDark: string;
  motif: 'fire' | 'koala' | 'arrow' | 'ribbon' | 'digital' | 'sun' | 'tropical';
  targetCount: number;
  tagline: string;
}

export const MANGA_SPECS: Record<CharacterId, MangaPowerSpec> = {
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
};

export const avatarUrl = (id: CharacterId) => assetUrl(`avatars/${id}.webp`);
export const portraitUrl = (id: CharacterId) => assetUrl(`portraits/${id}.webp`);
export const splashUrl = (id: CharacterId) => assetUrl(`splash/${id}.webp`);
export const logoUrl = () => assetUrl('logo.webp');

export const buildJoinUrl = (code: string): string => {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://hassenzio.github.io';
  return `${origin}${base}#/join/${code.toUpperCase()}`;
};
