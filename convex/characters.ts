export interface CharacterDef {
  id: string;
  name: string;
  short_name: string;
  power_name: string;
  power_desc: string;
  color: string;
  accent_color: string;
  sort_order: number;
  is_custom?: boolean;
  avatar_url?: string | null;
  portrait_url?: string | null;
  power_archetype?: string | null;
  power_param?: number | null;
  target_count?: number;
}

export const BUILT_IN_CHARACTER_IDS = [
  'giovanni',
  'elvira',
  'roberto',
  'angelo',
  'salvatore',
  'marco',
  'humberto',
  'bepi',
  'enzo',
] as const;

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'giovanni',
    name: 'GIOVANNI',
    short_name: 'Giovanni',
    power_name: 'Spirito del Fuoco Celeste. Vortice del Sangiovanniarchismo Totale',
    power_desc: 'Regala 10 punti PREMIO a 1 giocatore a scelta e ricarica 5 PREMIO + 7 MANA a sé stesso.',
    color: '#E63946',
    accent_color: '#FFB703',
    sort_order: 1,
    target_count: 1,
  },
  {
    id: 'elvira',
    name: 'ELVIRA',
    short_name: 'Elvira',
    power_name: "Extreme Hug Koala Violence: Estrapolazione dell'Anima Astrale",
    power_desc: 'Ruba fino a 10 punti PREMIO a 1 giocatore a scelta e ricarica 5 MANA a sé stessa.',
    color: '#C77DFF',
    accent_color: '#FF4D8D',
    sort_order: 2,
    target_count: 1,
  },
  {
    id: 'roberto',
    name: 'ROBERTO',
    short_name: 'Roberto',
    power_name: 'Freccia del Nulla Cosmico. Distruzione Totale dei Sogni',
    power_desc: 'Cancella fino a 10 punti PREMIO a 3 giocatori a scelta (o tutti gli avversari se meno) e guadagna 5 PREMIO + 5 MANA.',
    color: '#3A56D4',
    accent_color: '#7BDFF2',
    sort_order: 3,
    target_count: 3,
  },
  {
    id: 'angelo',
    name: 'ANGELO',
    short_name: 'Angelo',
    power_name: 'Poderoso Strangolamento del Sacro Nastro di Chiffon di Kathmandu',
    power_desc: 'Ruba fino a 2 punti PREMIO da ciascuno degli altri giocatori.',
    color: '#00A896',
    accent_color: '#F4D35E',
    sort_order: 4,
    target_count: 0,
  },
  {
    id: 'salvatore',
    name: 'SALVATORE',
    short_name: 'Salvatore',
    power_name: 'Energia Devastante di MacGyver del Delirio dei Mille Display Digitali',
    power_desc: 'Lancia un quiz single-shot difficilissimo: chi sbaglia perde fino a 3 PREMIO a favore di Salvatore; chi risponde giusto si difende senza perdere MANA (+1 MANA a Salvatore per sfidante corretto).',
    color: '#0096C7',
    accent_color: '#90E0EF',
    sort_order: 5,
    target_count: 0,
  },
  {
    id: 'marco',
    name: 'MARCO',
    short_name: 'Marco',
    power_name: 'Mega Esasperazione Globale della Posizione del Cane Sciolto Ululante sul Saluto del Sole',
    power_desc: 'Nella manche corrente o successiva gli altri hanno −5 s per domanda e Marco +5 s. Inoltre ricarica 5 MANA.',
    color: '#FB8500',
    accent_color: '#FFE66D',
    sort_order: 6,
    target_count: 0,
  },
  {
    id: 'humberto',
    name: 'HUMBERTO',
    short_name: 'Humberto',
    power_name: "Conversione Caraibica dell'Anca Ondulante del Barbuto Cubano",
    power_desc: 'Duplica a scelta uno degli altri poteri in partita applicando a sé tutti i bonus del potere copiato.',
    color: '#2A9D8F',
    accent_color: '#FF6B6B',
    sort_order: 7,
    target_count: 0,
  },
  {
    id: 'bepi',
    name: 'BEPI',
    short_name: 'Bepi',
    power_name: 'Deterioramento globale della soglia di tolleranza alchemica - erosione di Mariamangiafagiolinelbarattolo',
    power_desc: 'Preleva fino a 4 punti PREMIO ciascuno dai primi 2 avversari in classifica (fino a +8 🎁) e ricarica 5 MANA.',
    color: '#10B981',
    accent_color: '#E2E8F0',
    sort_order: 8,
    target_count: 0,
  },
  {
    id: 'enzo',
    name: 'ENZO',
    short_name: 'Enzo',
    power_name: 'Apoteosi totale del cacazzismo estremo - negazione finale del cameriere disperato. Cancellazione universale',
    power_desc: 'Cancella 14 punti PREMIO al 1° avversario in classifica e a scalare in percentuale agli altri, drena fino a 6 MANA da 3 avversari a scelta (fino a +4 ⚡) e ricarica 3 MANA.',
    color: '#DC2626',
    accent_color: '#FBBF24',
    sort_order: 9,
    target_count: 3,
  },
];

export const CHARACTER_MAP = new Map<string, CharacterDef>(CHARACTERS.map((c) => [c.id, c]));

export function targetCountForArchetype(archetype: string | null | undefined): number {
  if (archetype === 'steal_one' || archetype === 'gift_ally') return 1;
  if (archetype === 'erase_three') return 3;
  if (archetype === 'drain_mana') return 2;
  return 0;
}
