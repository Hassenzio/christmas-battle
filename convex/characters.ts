export interface CharacterDef {
  id:
    | 'giovanni'
    | 'elvira'
    | 'roberto'
    | 'angelo'
    | 'salvatore'
    | 'marco'
    | 'humberto';
  name: string;
  short_name: string;
  power_name: string;
  power_desc: string;
  color: string;
  accent_color: string;
  sort_order: number;
}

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
  },
  {
    id: 'humberto',
    name: 'HUMBERTO',
    short_name: 'Humberto',
    power_name: "Conversione Caraibica dell'Anca Ondulante del Barbuto Cubano",
    power_desc: 'Duplica a scelta uno degli altri 6 poteri applicando a sé tutti i bonus del potere copiato.',
    color: '#2A9D8F',
    accent_color: '#FF6B6B',
    sort_order: 7,
  },
];

export const CHARACTER_MAP = new Map<string, CharacterDef>(CHARACTERS.map((c) => [c.id, c]));
