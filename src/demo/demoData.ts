import type { Character, GamePhase, Player, Snapshot } from '../lib/types';

export const DEMO_CHARS: Character[] = [
  { id: 'giovanni', name: 'GIOVANNI', short_name: 'Giovanni', power_name: 'Spirito del Fuoco Celeste. Vortice del Sangiovanniarchismo Totale', power_desc: 'Regala 10 PREMIO a 1 giocatore e ricarica 5 PREMIO + 7 MANA.', color: '#E63946', accent_color: '#FFB703', sort_order: 1 },
  { id: 'elvira', name: 'ELVIRA', short_name: 'Elvira', power_name: "Extreme Hug Koala Violence: Estrapolazione dell'Anima Astrale", power_desc: 'Ruba fino a 10 PREMIO a 1 giocatore e ricarica 5 MANA.', color: '#C77DFF', accent_color: '#FF4D8D', sort_order: 2 },
  { id: 'roberto', name: 'ROBERTO', short_name: 'Roberto', power_name: 'Freccia del Nulla Cosmico. Distruzione Totale dei Sogni', power_desc: 'Cancella fino a 10 PREMIO a 3 giocatori e guadagna 5 PREMIO + 5 MANA.', color: '#3A56D4', accent_color: '#7BDFF2', sort_order: 3 },
  { id: 'angelo', name: 'ANGELO', short_name: 'Angelo', power_name: 'Poderoso Strangolamento del Sacro Nastro di Chiffon di Kathmandu', power_desc: 'Ruba fino a 2 PREMIO da tutti gli altri giocatori.', color: '#00A896', accent_color: '#F4D35E', sort_order: 4 },
  { id: 'salvatore', name: 'SALVATORE', short_name: 'Salvatore', power_name: 'Energia Devastante di MacGyver del Delirio dei Mille Display Digitali', power_desc: 'Quiz single-shot difficilissimo: chi sbaglia cede 3 PREMIO.', color: '#0096C7', accent_color: '#90E0EF', sort_order: 5 },
  { id: 'marco', name: 'MARCO', short_name: 'Marco', power_name: 'Mega Esasperazione Globale della Posizione del Cane Sciolto Ululante sul Saluto del Sole', power_desc: 'Prossima manche: 15 s per lui, 5 s per gli altri + 5 MANA.', color: '#FB8500', accent_color: '#FFE66D', sort_order: 6 },
  { id: 'humberto', name: 'HUMBERTO', short_name: 'Humberto', power_name: "Conversione Caraibica dell'Anca Ondulante del Barbuto Cubano", power_desc: 'Duplica un potere a scelta e si ricarica per usarlo subito.', color: '#2A9D8F', accent_color: '#FF6B6B', sort_order: 7 },
];

const DEMO_PLAYERS: Player[] = DEMO_CHARS.map((c, idx) => ({
  id: `p-${c.id}`,
  game_id: 'demo-game',
  character_id: c.id,
  premio: [42, 39, 34, 28, 25, 22, 19][idx],
  mana: [12, 10, 7, 14, 5, 9, 11][idx],
  connected: true,
  last_seen: new Date().toISOString(),
  power_used_window: null,
  answered_qkey: null,
  chosen_level_qkey: null,
}));

export function buildDemoSnapshot(screen: string): Snapshot {
  const now = new Date();
  const future = (s: number) => new Date(now.getTime() + s * 1000).toISOString();

  let phase: GamePhase = 'round_intro';
  let revealStep = 0;
  let revealKind: 'round' | 'overall' | 'final' | null = null;
  let liveQ: Snapshot['live_question'] = null;
  let powers: Snapshot['power_events'] = [];
  let currentPowerId: string | null = null;

  if (screen === 'lobby' || screen === 'join') phase = 'lobby';
  if (screen === 'prep') {
    phase = 'question_prep';
    liveQ = { game_id: 'demo-game', qkey: '2-3-2', kind: 'normal', theme: 'friends', variants: null, correct_reveal: null, updated_at: now.toISOString() };
  }
  if (screen === 'quiz') {
    phase = 'question_live';
    liveQ = {
      game_id: 'demo-game',
      qkey: '2-3-2',
      kind: 'normal',
      theme: 'friends',
      variants: {
        medium: {
          text: 'Come si chiama il caffè dove si ritrovano sempre i sei amici di Friends?',
          options: ['Central Perk', 'Monk’s Café', 'MacLaren’s Pub', 'Luke’s Diner'],
        },
      },
      correct_reveal: null,
      updated_at: now.toISOString(),
    };
  }
  if (screen === 'reveal') {
    phase = 'round_results';
    revealKind = 'round';
    revealStep = 3;
  }
  if (screen === 'winner') {
    phase = 'round_results';
    revealKind = 'round';
    revealStep = 7;
  }
  if (screen === 'podium') {
    phase = 'final_ceremony';
    revealKind = 'final';
    revealStep = 7;
  }
  if (screen === 'manga' || screen === 'manga-elvira') {
    phase = 'power_playing';
    currentPowerId = 'ev-demo';
    powers = [
      {
        id: 'ev-demo',
        game_id: 'demo-game',
        caster_id: 'p-elvira',
        power_id: 'elvira',
        copied_power: null,
        targets: ['p-marco'],
        status: 'playing',
        result: {
          effective_power: 'elvira',
          summary: 'Ruba 10 PREMIO a Marco e ricarica +5 MANA!',
          deltas: {
            'p-marco': { premio: -10, mana: 0 },
            'p-elvira': { premio: 10, mana: 5 },
          },
        },
        created_at: now.toISOString(),
      },
    ];
  }
  if (screen === 'power') {
    phase = 'mana_window';
  }

  return {
    server_time: now.toISOString(),
    role: screen === 'master' ? 'master' : 'player',
    game: {
      id: 'demo-game',
      code: 'XMAS26',
      phase,
      stage: screen === 'podium' ? 6 : 2,
      round: screen === 'podium' ? 1 : 3,
      q_index: 2,
      q_kind: 'normal',
      qkey: '2-3-2',
      shot_seq: 0,
      q_prep_deadline: future(5),
      q_opened_at: new Date(now.getTime() - 2500).toISOString(),
      q_deadline: future(7.5),
      reveal_kind: revealKind,
      reveal_step: revealStep,
      mana_window_seq: 1,
      mana_window_until: future(24),
      last_mana_round_key: null,
      boost_player_id: null,
      boost_round_key: null,
      current_power_event_id: currentPowerId,
      paused: false,
      paused_at: null,
      completed_rounds: screen === 'podium' ? 26 : 8,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    },
    characters: DEMO_CHARS,
    players: DEMO_PLAYERS,
    live_question: liveQ,
    round_stats: DEMO_PLAYERS.map((p, idx) => ({
      game_id: 'demo-game',
      player_id: p.id,
      stage: 2,
      round: 3,
      minidoni: [11, 9, 7, 5, 4, 2, 1][idx],
      total_ms: [14200, 12100, 16800, 15500, 18900, 11000, 29000][idx],
      answered: 5,
      rank: idx + 1,
      speed_rank: idx < 5 ? idx + 1 : null,
      premio_gain: 7 - idx,
      mana_gain: idx < 5 ? 7 - idx : 0,
    })),
    power_events: powers,
    events: [
      { id: 'ev-1', game_id: 'demo-game', type: 'mana_window_opened', payload: { seconds: 30 }, created_at: now.toISOString() },
      { id: 'ev-2', game_id: 'demo-game', type: 'round_finished', payload: { stage: 2, round: 2, multiplier: 1 }, created_at: now.toISOString() },
    ],
    answered_count: 4,
    me: {
      id: 'p-giovanni',
      character_id: 'giovanni',
      premio: 42,
      mana: 12,
      allowed_ms: 10000,
      chosen_level: 'medium',
      answer: null,
    },
    master_preview: screen === 'master' ? {
      qkey: '2-3-2',
      kind: 'normal',
      theme: 'friends',
      variants: { medium: { text: 'Come si chiama il caffè di Friends?', options: ['Central Perk', 'Monk’s', 'MacLaren’s', 'Luke’s'] } },
      correct: { medium: 0 },
    } : null,
  };
}
