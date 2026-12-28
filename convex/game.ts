import { mutationGeneric, queryGeneric, type GenericMutationCtx, type GenericQueryCtx } from 'convex/server';
import { ConvexError, v, type GenericId } from 'convex/values';
import { CHARACTERS, CHARACTER_MAP, targetCountForArchetype, type CharacterDef } from './characters';
import { MINIGAME_BY_ID, MINIGAME_CATALOG, MINIGAME_TYPES } from './minigameCatalog';
import { OPENING_PUZZLES, OPENING_PUZZLE_BY_ID } from './openingCatalog';
import { QUIZ_BANK, QUIZ_BY_ID, type QuizQuestion } from './quizBank';
import { TABOO_BY_ID, TABOO_CATALOG } from './tabooCatalog';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDoc = Record<string, any>;
type QCtx = GenericQueryCtx<any>;
type MCtx = GenericMutationCtx<any>;
type Doc<_T extends string> = AnyDoc;
type Id<T extends string> = GenericId<T>;

const THEMES = [
  'cartoni_80_90',
  'sigle_tv',
  'cantanti_usa',
  'cuccarini_parisi_carra',
  'friends',
  'glee',
  'modern_family',
  'star_trek',
  'big_bang_theory',
  'classici_napoletani',
  'cocktail_alcolici',
  'cucina_italiana',
  'cucina_cubana',
  'musical',
  'citta_usa',
  'storia_arte',
  'harry_potter',
  'barbie',
  'logica',
  'matematica',
  'grammatica',
  'fantozzi',
  'cartoni_tristi',
];

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// ===================== HELPERS =====================

async function hashPin(salt: string, pin: string): Promise<string> {
  const bytes = new TextEncoder().encode(salt + pin);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function stableHash(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest).slice(0, 8))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomCode(): string {
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += CODE_CHARS[arr[i] % CODE_CHARS.length];
  }
  return out;
}

function shuffle4(): number[] {
  const arr = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function nonTrivialShuffle4(): number[] {
  const arr = shuffle4();
  if (arr[0] === 0 && arr[1] === 1 && arr[2] === 2 && arr[3] === 3) {
    return [1, 0, 2, 3];
  }
  return arr;
}

function applyOrder(options: [string, string, string, string], order: number[]): [string, string, string, string] {
  return [options[order[0]], options[order[1]], options[order[2]], options[order[3]]];
}

function mappedCorrect(correct: number, order: number[]): number {
  return order.indexOf(correct);
}

function roundKey(stage: number, round: number): string {
  return `${stage}-${round}`;
}

function getGameConfig(g: Doc<'games'>) {
  const stagesCount = Math.max(1, Math.min(5, Math.floor(g.stages_count ?? 5)));
  const roundsPerStage = Math.max(1, Math.min(5, Math.floor(g.rounds_per_stage ?? 5)));
  const quizzesPerRound = Math.max(1, Math.min(5, Math.floor(g.quizzes_per_round ?? 5)));
  const includeFinal = g.include_final ?? true;
  const manaThreshold = Math.max(6, Math.min(25, Math.floor(g.mana_threshold ?? 10)));
  const roundTimeSec = Math.max(5, Math.min(120, Math.floor(g.round_time_sec ?? 10)));
  const includeMinigame = g.include_minigame ?? true;
  const grStepPct = Math.max(10, Math.min(100, Math.floor(g.gr_step_pct ?? 25)));
  const giftReverseT1 = Math.max(2, Math.min(30, Math.floor(g.gift_reverse_threshold ?? 4)));
  const giftReverseT2 = Math.max(giftReverseT1 + 1, Math.min(35, Math.floor(g.gift_reverse_t2 ?? Math.max(giftReverseT1 + 1, 8))));
  const giftReverseT3 = Math.max(giftReverseT2 + 1, Math.min(40, Math.floor(g.gift_reverse_t3 ?? Math.max(giftReverseT2 + 1, 12))));
  return {
    stagesCount,
    roundsPerStage,
    quizzesPerRound,
    includeFinal,
    manaThreshold,
    roundTimeSec,
    includeMinigame,
    grStepPct,
    giftReverseThreshold: giftReverseT1,
    giftReverseT1,
    giftReverseT2,
    giftReverseT3,
    slotsPerRound: quizzesPerRound + (includeMinigame ? 1 : 0),
    totalRounds: stagesCount * roundsPerStage + (includeFinal ? 1 : 0),
  };
}

// Scala proporzionalmente la ricarica MANA alla soglia configurata dal Master
// impedendo loop infiniti (ricarica massima = threshold - 2).
function scaledManaRefund(baseRefund: number, threshold: number): number {
  if (baseRefund <= 0) return 0;
  const scaled = Math.round((baseRefund * threshold) / 10);
  return Math.max(1, Math.min(scaled, threshold - 2));
}

function nextRoundKey(g: Doc<'games'>): string | null {
  const cfg = getGameConfig(g);
  if (g.stage >= 6) return null;
  if (g.round < cfg.roundsPerStage) return `${g.stage}-${g.round + 1}`;
  if (g.stage < cfg.stagesCount) return `${g.stage + 1}-1`;
  return cfg.includeFinal ? '6-1' : null;
}

function allowedMsFor(
  game: Doc<'games'>,
  playerId: Id<'players'>,
  chosenLevel?: string | null,
  minigameDurations?: { basic: number; medium: number; advanced: number } | null,
): number {
  if (game.q_kind === 'shot') return 10000;
  if (game.q_kind === 'minigame') {
    const effLvl = (game.stage === 6 ? 'advanced' : chosenLevel ?? 'basic') as 'basic' | 'medium' | 'advanced';
    if (minigameDurations && minigameDurations[effLvl]) {
      return minigameDurations[effLvl] * 1000;
    }
    return game.q_duration_ms ?? 35000;
  }
  const baseMs = Math.max(5, Math.min(120, Math.floor(game.round_time_sec ?? 10))) * 1000;
  const boostIds: string[] = Array.isArray(game.boost_player_ids) && game.boost_player_ids.length > 0
    ? game.boost_player_ids
    : game.boost_player_id
      ? [game.boost_player_id]
      : [];
  if (
    game.boost_round_key &&
    game.boost_round_key === roundKey(game.stage, game.round) &&
    boostIds.length > 0
  ) {
    return boostIds.includes(playerId) ? baseMs + 5000 : Math.max(3000, baseMs - 5000);
  }
  return baseMs;
}

function basePremioForLevel(level: string): number {
  if (level === 'advanced') return 7;
  if (level === 'medium') return 4;
  if (level === 'basic') return 2;
  return 0;
}

function speedBonusPremio(speedRank: number, effectivePlayers = 7, customMode = false): number {
  if (!customMode) {
    if (speedRank === 1) return 3;
    if (speedRank === 2) return 2;
    if (speedRank === 3) return 1;
    return 0;
  }
  if (effectivePlayers <= 3) {
    if (speedRank === 1) return 3;
    if (speedRank === 2) return 1;
    return 0;
  }
  const podium = Math.max(3, Math.round(effectivePlayers * 0.45));
  if (speedRank > podium) return 0;
  if (speedRank === 1) return effectivePlayers >= 9 ? 4 : 3;
  if (speedRank === 2) return effectivePlayers >= 9 ? 3 : 2;
  if (speedRank === 3) return effectivePlayers >= 9 ? 2 : 1;
  return 1;
}

function manaForSpeedRank(speedRank: number, effectivePlayers = 7, customMode = false): number {
  if (!customMode) {
    if (speedRank === 1) return 4;
    if (speedRank === 2) return 3;
    if (speedRank === 3) return 2;
    return 1;
  }
  if (effectivePlayers <= 3) {
    if (speedRank === 1) return 4;
    if (speedRank === 2) return 2;
    return 1;
  }
  const podium = Math.max(3, Math.round(effectivePlayers * 0.45));
  if (speedRank === 1) return effectivePlayers >= 9 ? 5 : 4;
  if (speedRank === 2) return effectivePlayers >= 9 ? 4 : 3;
  if (speedRank === 3) return effectivePlayers >= 9 ? 3 : 2;
  if (speedRank <= podium) return 2;
  return 1;
}

// ===================== v6.0 MILESTONES, TRACK & CUSTOM ROSTER =====================

export type MilestoneKind = 'one_vs_one' | 'team_vs_team' | 'gold';
export interface MilestoneDef {
  id: string;
  tile: number;
  kind: MilestoneKind;
  triggered: boolean;
  triggered_by: string | null;
}

const DEFAULT_MILESTONES: MilestoneDef[] = [
  { id: 'm1', tile: 10, kind: 'one_vs_one', triggered: false, triggered_by: null },
  { id: 'm2', tile: 18, kind: 'team_vs_team', triggered: false, triggered_by: null },
  { id: 'm3', tile: 26, kind: 'gold', triggered: false, triggered_by: null },
  { id: 'm4', tile: 34, kind: 'one_vs_one', triggered: false, triggered_by: null },
  { id: 'm5', tile: 42, kind: 'team_vs_team', triggered: false, triggered_by: null },
  { id: 'm6', tile: 50, kind: 'gold', triggered: false, triggered_by: null },
];

function getMilestones(g: Doc<'games'>): MilestoneDef[] {
  if (Array.isArray(g.milestones) && g.milestones.length === 6) {
    return g.milestones.map((m: AnyDoc) => ({
      id: String(m.id),
      tile: Math.max(1, Math.min(58, Math.floor(Number(m.tile)))),
      kind: (m.kind === 'team_vs_team' || m.kind === 'gold' ? m.kind : 'one_vs_one') as MilestoneKind,
      triggered: Boolean(m.triggered),
      triggered_by: m.triggered_by ? String(m.triggered_by) : null,
    }));
  }
  return DEFAULT_MILESTONES.map((m) => ({ ...m }));
}

function validateMilestonesInput(
  input: Array<{ id: string; tile: number; kind: MilestoneKind }>,
  existing?: MilestoneDef[],
): MilestoneDef[] {
  if (input.length !== 6) throw new ConvexError('Servono esattamente 6 traguardi intermedi');
  const counts: Record<MilestoneKind, number> = { one_vs_one: 0, team_vs_team: 0, gold: 0 };
  const tiles = new Set<number>();
  const existingMap = new Map<string, MilestoneDef>((existing ?? []).map((m) => [m.id, m]));
  const out: MilestoneDef[] = [];
  for (const m of input) {
    const tile = Math.floor(Number(m.tile));
    if (!Number.isFinite(tile) || tile < 1 || tile > 58) {
      throw new ConvexError('Ogni traguardo deve essere tra la casella 1 e la 58');
    }
    if (tiles.has(tile)) {
      throw new ConvexError(`Casella ${tile} duplicata: ogni traguardo deve essere su una casella diversa`);
    }
    tiles.add(tile);
    counts[m.kind] += 1;
    const prev = existingMap.get(m.id);
    out.push({
      id: m.id,
      tile,
      kind: m.kind,
      triggered: prev ? prev.triggered : false,
      triggered_by: prev ? prev.triggered_by : null,
    });
  }
  if (counts.one_vs_one !== 2 || counts.team_vs_team !== 2 || counts.gold !== 2) {
    throw new ConvexError('Servono 2 traguardi 1v1, 2 Team vs Team e 2 Gold Challenge');
  }
  return out.sort((a, b) => a.tile - b.tile);
}

const TOTAL_TILES_SERVER = 60;
function computeBoardPositionsServer(
  players: Doc<'players'>[],
  completedRounds: number,
  totalRounds: number,
): Record<string, number> {
  const result: Record<string, number> = {};
  if (players.length === 0) return result;
  const maxPremio = Math.max(0, ...players.map((p) => p.premio));
  const safeTotal = Math.max(1, totalRounds);
  const leaderTile =
    completedRounds > 0
      ? Math.min(TOTAL_TILES_SERVER - 1, Math.max(5, Math.round((completedRounds / safeTotal) * (TOTAL_TILES_SERVER - 1))))
      : maxPremio > 0
        ? Math.min(4, Math.max(1, Math.round(maxPremio)))
        : 0;
  for (const p of players) {
    if (maxPremio <= 0 || p.premio <= 0) {
      result[p._id] = 0;
    } else {
      const rawTile = Math.round(leaderTile * (p.premio / maxPremio));
      result[p._id] = Math.min(TOTAL_TILES_SERVER - 1, Math.max(1, rawTile));
    }
  }
  return result;
}

async function getGameRoster(ctx: QCtx | MCtx, game: Doc<'games'>, includeAllCustom = false): Promise<CharacterDef[]> {
  const customRows = await ctx.db
    .query('custom_characters')
    .withIndex('by_game', (q: any) => q.eq('game_id', game._id))
    .collect();
  const customDefs: CharacterDef[] = [];
  for (const row of customRows) {
    let avatarUrl: string | null = row.avatar_data_url ?? null;
    let portraitUrl: string | null = row.avatar_data_url ?? null;
    if (row.avatar_storage_id) {
      try {
        avatarUrl = await ctx.storage.getUrl(row.avatar_storage_id);
      } catch {
        /* keep fallback */
      }
    }
    if (row.portrait_storage_id) {
      try {
        portraitUrl = await ctx.storage.getUrl(row.portrait_storage_id);
      } catch {
        portraitUrl = avatarUrl;
      }
    } else {
      portraitUrl = avatarUrl;
    }
    customDefs.push({
      id: row.char_id,
      name: row.name,
      short_name: row.short_name,
      power_name: row.power_name,
      power_desc: row.power_desc,
      color: row.color,
      accent_color: row.accent_color,
      sort_order: row.sort_order,
      is_custom: true,
      avatar_url: avatarUrl,
      portrait_url: portraitUrl,
      power_archetype: row.power_archetype,
      power_param: row.power_param,
      target_count: targetCountForArchetype(row.power_archetype),
    });
  }
  customDefs.sort((a, b) => a.sort_order - b.sort_order);
  const fullRoster: CharacterDef[] = [...CHARACTERS, ...customDefs];
  if (
    !includeAllCustom &&
    game.custom_mode &&
    Array.isArray(game.enabled_character_ids) &&
    game.enabled_character_ids.length >= 2
  ) {
    const enabled = new Set<string>(game.enabled_character_ids);
    const joined = await ctx.db
      .query('players')
      .withIndex('by_game', (q: any) => q.eq('game_id', game._id))
      .collect();
    for (const p of joined) enabled.add(p.character_id);
    const filtered = fullRoster.filter((c) => enabled.has(c.id));
    if (filtered.length >= 2) return filtered;
  }
  return fullRoster;
}

function pickNextTabooCard(usedIds: string[]): string {
  const used = new Set(usedIds);
  const pool = TABOO_CATALOG.filter((c) => !used.has(c.id));
  const list = pool.length > 0 ? pool : TABOO_CATALOG;
  return list[Math.floor(Math.random() * list.length)].id;
}

function sanitizeActiveGauntlet(ag: AnyDoc | null | undefined) {
  if (!ag) return null;
  return {
    ...ag,
    tutorial_deadline: ag.tutorial_deadline ? new Date(ag.tutorial_deadline).toISOString() : null,
    started_at: ag.started_at ? new Date(ag.started_at).toISOString() : null,
    deadline: ag.deadline ? new Date(ag.deadline).toISOString() : null,
    taboo_state: ag.taboo_state
      ? {
          ...ag.taboo_state,
          turn_started_at: ag.taboo_state.turn_started_at ? new Date(ag.taboo_state.turn_started_at).toISOString() : null,
          turn_deadline: ag.taboo_state.turn_deadline ? new Date(ag.taboo_state.turn_deadline).toISOString() : null,
        }
      : null,
  };
}

function giftReverseMaxSteal(tier: number, resource: 'premio' | 'mana'): number {
  if (resource === 'premio') {
    return tier >= 3 ? 15 : tier === 2 ? 10 : 5;
  }
  return tier >= 3 ? 10 : tier === 2 ? 7 : 4;
}

function levelWeight(level: string): number {
  if (level === 'advanced') return 3;
  if (level === 'medium') return 2;
  return 1;
}

function determinePoolPicker(game: Doc<'games'>, players: Doc<'players'>[]): string | null {
  if (players.length === 0) return null;
  if (game.stage === 1 && game.round === 1 && game.completed_rounds === 0 && game.opening_winner_id) {
    const found = players.find((p) => p._id === game.opening_winner_id);
    if (found) return found._id;
  }
  const sorted = [...players].sort(
    (a, b) =>
      b.premio - a.premio ||
      b.mana - a.mana ||
      (b.gift_reverse ?? 0) - (a.gift_reverse ?? 0) ||
      String(a._id).localeCompare(String(b._id)),
  );
  return sorted[0]?._id ?? null;
}

function levelPoints(level: string): number {
  if (level === 'basic') return 0.5;
  if (level === 'medium') return 1;
  if (level === 'advanced') return 3;
  return 0;
}

function sanitizeGame(g: Doc<'games'>) {
  const cfg = getGameConfig(g);
  return {
    id: g._id,
    code: g.code,
    phase: g.phase,
    stage: g.stage,
    round: g.round,
    q_index: g.q_index,
    q_kind: g.q_kind,
    qkey: g.qkey,
    shot_seq: g.shot_seq,
    q_prep_deadline: g.q_prep_deadline ? new Date(g.q_prep_deadline).toISOString() : null,
    q_opened_at: g.q_opened_at ? new Date(g.q_opened_at).toISOString() : null,
    q_deadline: g.q_deadline ? new Date(g.q_deadline).toISOString() : null,
    q_closed_deadline: g.q_closed_deadline ? new Date(g.q_closed_deadline).toISOString() : null,
    reveal_kind: g.reveal_kind,
    reveal_step: g.reveal_step,
    reveal_order: g.reveal_order ?? 'bottom_up',
    revealed_player_ids: g.revealed_player_ids ?? [],
    mana_window_seq: g.mana_window_seq,
    mana_window_until: g.mana_window_until ? new Date(g.mana_window_until).toISOString() : null,
    last_mana_round_key: g.last_mana_round_key,
    boost_player_id: g.boost_player_id,
    boost_player_ids: Array.isArray(g.boost_player_ids) && g.boost_player_ids.length > 0
      ? g.boost_player_ids
      : g.boost_player_id
        ? [g.boost_player_id]
        : [],
    boost_round_key: g.boost_round_key,
    current_power_event_id: g.current_power_event_id,
    prev_phase: g.prev_phase,
    paused: g.paused,
    paused_at: g.paused_at ? new Date(g.paused_at).toISOString() : null,
    completed_rounds: g.completed_rounds,
    stages_count: cfg.stagesCount,
    rounds_per_stage: cfg.roundsPerStage,
    quizzes_per_round: cfg.quizzesPerRound,
    include_final: cfg.includeFinal,
    mana_threshold: cfg.manaThreshold,
    round_time_sec: cfg.roundTimeSec,
    include_minigame: cfg.includeMinigame,
    last_question_winner_id: g.last_question_winner_id ?? null,
    topic_picker_player_id: g.topic_picker_player_id ?? null,
    topic_pick_deadline: g.topic_pick_deadline ? new Date(g.topic_pick_deadline).toISOString() : null,
    topic_pick_kind: g.topic_pick_kind ?? null,
    gift_reverse_threshold: cfg.giftReverseT1,
    gift_reverse_t2: cfg.giftReverseT2,
    gift_reverse_t3: cfg.giftReverseT3,
    gift_reverse_tier: g.gift_reverse_tier ?? null,
    gift_reverse_targets: g.gift_reverse_targets ?? [],
    gift_reverse_caster_id: g.gift_reverse_caster_id ?? null,
    gift_reverse_started_at: g.gift_reverse_started_at ? new Date(g.gift_reverse_started_at).toISOString() : null,
    gift_reverse_resource: g.gift_reverse_resource ?? null,
    gift_reverse_stolen: g.gift_reverse_stolen ?? null,
    gr_step_pct: cfg.grStepPct,
    opening_winner_id: g.opening_winner_id ?? null,
    round_topic_pool: g.round_topic_pool ?? [],
    round_used_topics: g.round_used_topics ?? [],
    pool_picker_player_id: g.pool_picker_player_id ?? null,
    pool_pick_deadline: g.pool_pick_deadline ? new Date(g.pool_pick_deadline).toISOString() : null,
    minigame_tutorial_deadline: g.minigame_tutorial_deadline ? new Date(g.minigame_tutorial_deadline).toISOString() : null,
    opening_puzzle_id: g.opening_puzzle_id ?? null,
    opening_started_at: g.opening_started_at ? new Date(g.opening_started_at).toISOString() : null,
    opening_deadline: g.opening_deadline ? new Date(g.opening_deadline).toISOString() : null,
    opening_results: g.opening_results ?? null,
    custom_mode: Boolean(g.custom_mode),
    declared_players_count: g.declared_players_count ?? 9,
    enabled_character_ids: Array.isArray(g.enabled_character_ids) ? g.enabled_character_ids : CHARACTERS.map((c) => c.id),
    milestones: getMilestones(g),
    gauntlet_duration_sec: Math.max(30, Math.min(300, Math.floor(g.gauntlet_duration_sec ?? 120))),
    active_gauntlet: sanitizeActiveGauntlet(g.active_gauntlet),
    slots_per_round: cfg.slotsPerRound,
    total_rounds: cfg.totalRounds,
    created_at: new Date(g.created_at).toISOString(),
    updated_at: new Date(g.updated_at).toISOString(),
  };
}

function sanitizePlayer(p: Doc<'players'>, now: number) {
  return {
    id: p._id,
    game_id: p.game_id,
    character_id: p.character_id,
    premio: p.premio,
    mana: p.mana,
    gift_reverse: p.gift_reverse ?? 0,
    gr_streak: p.gr_streak ?? 0,
    connected: p.connected && p.last_seen > now - 60000,
    last_seen: new Date(p.last_seen).toISOString(),
    power_used_window: p.power_used_window,
    power_used_round_key: p.power_used_round_key ?? null,
    answered_qkey: p.answered_qkey,
    chosen_level_qkey: p.chosen_level_qkey,
  };
}

async function assertMaster(ctx: MCtx | QCtx, masterToken: string): Promise<Doc<'games'>> {
  if (!masterToken) throw new ConvexError('Token Master mancante');
  const game = await ctx.db
    .query('games')
    .withIndex('by_master_token', (q: any) => q.eq('master_token', masterToken))
    .unique();
  if (!game) throw new ConvexError('Sessione Master non valida o scaduta');
  return game;
}

async function assertPlayer(ctx: MCtx | QCtx, token: string): Promise<Doc<'players'>> {
  if (!token) throw new ConvexError('Token giocatore mancante');
  const player = await ctx.db
    .query('players')
    .withIndex('by_token', (q: any) => q.eq('token', token))
    .unique();
  if (!player) throw new ConvexError('Sessione giocatore non valida o resettata');
  return player;
}

async function logEvent(ctx: MCtx, gameId: Id<'games'>, type: string, payload: Record<string, unknown> = {}) {
  await ctx.db.insert('event_log', {
    game_id: gameId,
    type,
    payload,
    created_at: Date.now(),
  });
}

function pickQuestion(theme: string, level: 'basic' | 'medium' | 'advanced', used: Set<string>): QuizQuestion {
  const poolThemeUnused = QUIZ_BANK.filter((q) => q.theme === theme && q.level === level && !used.has(q.id));
  const poolThemeAll = QUIZ_BANK.filter((q) => q.theme === theme && q.level === level);
  const poolAny = QUIZ_BANK.filter((q) => q.level === level);
  const pool = poolThemeUnused.length > 0 ? poolThemeUnused : poolThemeAll.length > 0 ? poolThemeAll : poolAny;
  if (pool.length === 0) throw new ConvexError(`Nessuna domanda disponibile per ${theme}/${level}`);
  const picked = pool[Math.floor(Math.random() * pool.length)];
  used.add(picked.id);
  return picked;
}

async function generateMinigamePlan(
  ctx: MCtx,
  gameId: Id<'games'>,
  cfg: { stagesCount: number; roundsPerStage: number; includeFinal: boolean },
) {
  const usedIds = new Set<string>();
  let typeIdx = Math.floor(Math.random() * MINIGAME_TYPES.length);
  const pickForRound = async (stage: number, round: number) => {
    const t = MINIGAME_TYPES[typeIdx % MINIGAME_TYPES.length];
    typeIdx += 1;
    const unused = MINIGAME_CATALOG.filter((m) => m.type === t && !usedIds.has(m.id));
    const pool = unused.length > 0 ? unused : MINIGAME_CATALOG.filter((m) => m.type === t);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    usedIds.add(chosen.id);
    await ctx.db.insert('minigame_plan', {
      game_id: gameId,
      stage,
      round,
      minigame_id: chosen.id,
      minigame_type: chosen.type,
    });
  };
  for (let stage = 1; stage <= cfg.stagesCount; stage++) {
    for (let round = 1; round <= cfg.roundsPerStage; round++) {
      await pickForRound(stage, round);
    }
  }
  if (cfg.includeFinal) {
    await pickForRound(6, 1);
  }
}

async function getCurrentMinigameMeta(ctx: QCtx | MCtx, game: Doc<'games'>) {
  const plan = await ctx.db
    .query('minigame_plan')
    .withIndex('by_game_round', (q: any) =>
      q.eq('game_id', game._id).eq('stage', game.stage).eq('round', game.round),
    )
    .unique();
  if (!plan) return null;
  return MINIGAME_BY_ID[plan.minigame_id] ?? null;
}

async function generateRoundPlan(
  ctx: MCtx,
  gameId: Id<'games'>,
  cfg: { stagesCount: number; roundsPerStage: number; quizzesPerRound: number; includeFinal: boolean },
) {
  const used = new Set<string>();
  let roundSeq = 0;
  for (let stage = 1; stage <= cfg.stagesCount; stage++) {
    for (let round = 1; round <= cfg.roundsPerStage; round++) {
      const offset = (roundSeq * cfg.quizzesPerRound) % THEMES.length;
      roundSeq += 1;
      for (let qIndex = 1; qIndex <= cfg.quizzesPerRound; qIndex++) {
        const theme = THEMES[(offset + qIndex - 1) % THEMES.length];
        const qb = pickQuestion(theme, 'basic', used);
        const qm = pickQuestion(theme, 'medium', used);
        const qa = pickQuestion(theme, 'advanced', used);
        await ctx.db.insert('round_plan', {
          game_id: gameId,
          stage,
          round,
          q_index: qIndex,
          theme,
          q_basic: qb.id,
          q_medium: qm.id,
          q_advanced: qa.id,
          opt_order_basic: shuffle4(),
          opt_order_medium: shuffle4(),
          opt_order_advanced: shuffle4(),
        });
      }
    }
  }
  if (cfg.includeFinal) {
    const offset = (roundSeq * cfg.quizzesPerRound) % THEMES.length;
    for (let qIndex = 1; qIndex <= cfg.quizzesPerRound; qIndex++) {
      const theme = THEMES[(offset + qIndex - 1) % THEMES.length];
      const qb = pickQuestion(theme, 'basic', used);
      const qm = pickQuestion(theme, 'medium', used);
      const qa = pickQuestion(theme, 'advanced', used);
      await ctx.db.insert('round_plan', {
        game_id: gameId,
        stage: 6,
        round: 1,
        q_index: qIndex,
        theme,
        q_basic: qb.id,
        q_medium: qm.id,
        q_advanced: qa.id,
        opt_order_basic: shuffle4(),
        opt_order_medium: shuffle4(),
        opt_order_advanced: shuffle4(),
      });
    }
  }
}

async function buildNormalVariants(ctx: QCtx | MCtx, gameId: Id<'games'>, stage: number, round: number, qIndex: number) {
  const plan = await ctx.db
    .query('round_plan')
    .withIndex('by_game_slot', (q: any) => q.eq('game_id', gameId).eq('stage', stage).eq('round', round).eq('q_index', qIndex))
    .unique();
  if (!plan) throw new ConvexError('Piano domande mancante per questa manche');

  const qb = QUIZ_BY_ID[plan.q_basic];
  const qm = QUIZ_BY_ID[plan.q_medium];
  const qa = QUIZ_BY_ID[plan.q_advanced];

  if (stage === 6) {
    return {
      theme: plan.theme,
      variants: {
        advanced: {
          text: qa.text,
          options: applyOrder(qa.options, plan.opt_order_advanced),
          text_en: qa.text_en,
          options_en: applyOrder(qa.options_en, plan.opt_order_advanced),
        },
      },
      correct: {
        advanced: mappedCorrect(qa.correct, plan.opt_order_advanced),
      },
    };
  }
  return {
    theme: plan.theme,
    variants: {
      basic: {
        text: qb.text,
        options: applyOrder(qb.options, plan.opt_order_basic),
        text_en: qb.text_en,
        options_en: applyOrder(qb.options_en, plan.opt_order_basic),
      },
      medium: {
        text: qm.text,
        options: applyOrder(qm.options, plan.opt_order_medium),
        text_en: qm.text_en,
        options_en: applyOrder(qm.options_en, plan.opt_order_medium),
      },
      advanced: {
        text: qa.text,
        options: applyOrder(qa.options, plan.opt_order_advanced),
        text_en: qa.text_en,
        options_en: applyOrder(qa.options_en, plan.opt_order_advanced),
      },
    },
    correct: {
      basic: mappedCorrect(qb.correct, plan.opt_order_basic),
      medium: mappedCorrect(qm.correct, plan.opt_order_medium),
      advanced: mappedCorrect(qa.correct, plan.opt_order_advanced),
    },
  };
}

async function recomputeRoundStats(ctx: MCtx, gameId: Id<'games'>, stage: number, round: number) {
  const players = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', gameId)).collect();
  const answers = await ctx.db
    .query('answers')
    .withIndex('by_game_round', (q: any) => q.eq('game_id', gameId).eq('stage', stage).eq('round', round))
    .collect();

  for (const p of players) {
    // Esclude i quiz Single-Shot di Salvatore dalle statistiche e dai tempi della manche!
    const pAns = answers.filter(
      (a) => a.player_id === p._id && a.level !== 'extreme' && !String(a.qkey).startsWith('shot-'),
    );
    const premioGain = pAns.reduce((acc, a) => acc + (a.premio_awarded ?? a.minidoni ?? 0), 0);
    const manaGain = pAns.reduce((acc, a) => acc + (a.mana_awarded ?? 0), 0);
    const correctCount = pAns.filter((a) => a.correct).length;
    const totalMs = pAns.filter((a) => a.correct).reduce((acc, a) => acc + a.elapsed_ms, 0);
    const existing = await ctx.db
      .query('round_stats')
      .withIndex('by_game_player_round', (q: any) =>
        q.eq('game_id', gameId).eq('player_id', p._id).eq('stage', stage).eq('round', round),
      )
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, {
        minidoni: premioGain,
        premio_gain: premioGain,
        mana_gain: manaGain,
        total_ms: totalMs,
        answered: pAns.length,
        correct_count: correctCount,
      });
    } else {
      await ctx.db.insert('round_stats', {
        game_id: gameId,
        player_id: p._id,
        stage,
        round,
        minidoni: premioGain,
        total_ms: totalMs,
        answered: pAns.length,
        correct_count: correctCount,
        rank: null,
        speed_rank: null,
        premio_gain: premioGain,
        mana_gain: manaGain,
      });
    }
  }
}

async function upsertLiveQuestion(
  ctx: MCtx,
  gameId: Id<'games'>,
  data: {
    qkey: string;
    kind: 'normal' | 'shot' | 'minigame';
    theme: string;
    variants: unknown;
    correct_reveal: unknown;
  },
) {
  const existing = await ctx.db.query('live_question').withIndex('by_game', (q: any) => q.eq('game_id', gameId)).unique();
  const payload = { ...data, updated_at: Date.now() };
  if (existing) {
    await ctx.db.patch(existing._id, payload);
  } else {
    await ctx.db.insert('live_question', { game_id: gameId, ...payload });
  }
}

function addDelta(
  deltas: Record<string, { premio: number; mana: number }>,
  playerId: string,
  premio: number,
  mana: number,
) {
  const prev = deltas[playerId] ?? { premio: 0, mana: 0 };
  deltas[playerId] = { premio: prev.premio + premio, mana: prev.mana + mana };
}

// ===================== QUERIES =====================

export const serverTime = queryGeneric({
  args: { nonce: v.optional(v.number()) },
  handler: async () => new Date(Date.now()).toISOString(),
});

export const lookupGameByCode = queryGeneric({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return null;
    const game = await ctx.db.query('games').withIndex('by_code', (q: any) => q.eq('code', clean)).unique();
    return game ? game._id : null;
  },
});

export const getSnapshot = queryGeneric({
  args: {
    game_id: v.id('games'),
    token: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, { game_id, token }) => {
    const game = await ctx.db.get(game_id);
    if (!game) throw new ConvexError('Partita non trovata');

    const now = Date.now();
    let isMaster = false;
    let me: Doc<'players'> | null = null;
    if (token) {
      if (token === game.master_token) {
        isMaster = true;
      } else {
        const candidate = await ctx.db.query('players').withIndex('by_token', (q: any) => q.eq('token', token)).unique();
        if (candidate && candidate.game_id === game_id) me = candidate;
      }
    }

    const liveQ = await ctx.db.query('live_question').withIndex('by_game', (q: any) => q.eq('game_id', game_id)).unique();

    let answeredCount = 0;
    let chosenCount = 0;
    if (game.qkey) {
      const qAnswers = await ctx.db
        .query('answers')
        .withIndex('by_game_qkey', (q: any) => q.eq('game_id', game_id).eq('qkey', game.qkey!))
        .collect();
      answeredCount = qAnswers.length;
      const qChoices = await ctx.db
        .query('question_choices')
        .withIndex('by_game_qkey', (q: any) => q.eq('game_id', game_id).eq('qkey', game.qkey!))
        .collect();
      chosenCount = qChoices.length;
    }

    let myLevel: string | null = null;
    let myAnswer: Doc<'answers'> | null = null;
    if (me && game.qkey) {
      const choiceDoc = await ctx.db
        .query('question_choices')
        .withIndex('by_player_qkey', (q: any) => q.eq('game_id', game_id).eq('player_id', me!._id).eq('qkey', game.qkey!))
        .unique();
      myLevel = choiceDoc?.level ?? null;
      myAnswer = await ctx.db
        .query('answers')
        .withIndex('by_player_qkey', (q: any) => q.eq('game_id', game_id).eq('player_id', me!._id).eq('qkey', game.qkey!))
        .unique();
    }

    // Anteprima Master (con soluzione) SOLO per Master autenticato e solo durante fasi domanda attive
    let masterPreview: unknown = null;
    if (
      isMaster &&
      game.qkey &&
      ['question_prep', 'question_live', 'question_closed'].includes(game.phase)
    ) {
      const qPerRound = getGameConfig(game).quizzesPerRound;
      if (game.q_kind === 'normal' && game.q_index >= 1 && game.q_index <= qPerRound) {
        try {
          const built = await buildNormalVariants(ctx, game_id, game.stage, game.round, game.q_index);
          masterPreview = {
            qkey: game.qkey,
            kind: 'normal',
            theme: built.theme,
            variants: built.variants,
            correct: built.correct,
          };
        } catch {
          masterPreview = null;
        }
      } else if (game.q_kind === 'shot') {
        const shot = await ctx.db
          .query('used_shots')
          .withIndex('by_game_qkey', (q: any) => q.eq('game_id', game_id).eq('qkey', game.qkey!))
          .unique();
        if (shot) {
          const sq = QUIZ_BY_ID[shot.question_id];
          if (sq) {
            masterPreview = {
              qkey: game.qkey,
              kind: 'shot',
              theme: sq.theme,
              variants: {
                extreme: {
                  text: sq.text,
                  options: applyOrder(sq.options, shot.opt_order),
                  text_en: sq.text_en,
                  options_en: applyOrder(sq.options_en, shot.opt_order),
                },
              },
              correct: {
                extreme: mappedCorrect(sq.correct, shot.opt_order),
              },
            };
          }
        }
      }
    }

    const roster = await getGameRoster(ctx, game);
    const rosterMap = new Map<string, CharacterDef>(roster.map((c) => [c.id, c]));
    const rawPlayers = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game_id)).collect();
    rawPlayers.sort((a, b) => (rosterMap.get(a.character_id)?.sort_order ?? CHARACTER_MAP.get(a.character_id)?.sort_order ?? 99) - (rosterMap.get(b.character_id)?.sort_order ?? CHARACTER_MAP.get(b.character_id)?.sort_order ?? 99));

    const rawStats = await ctx.db
      .query('round_stats')
      .withIndex('by_game_round', (q: any) => q.eq('game_id', game_id).eq('stage', game.stage).eq('round', game.round))
      .collect();
    rawStats.sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99) || b.minidoni - a.minidoni || a.total_ms - b.total_ms);

    const rawPowers = await ctx.db.query('power_events').withIndex('by_game', (q: any) => q.eq('game_id', game_id)).collect();
    rawPowers.sort((a, b) => a.created_at - b.created_at);

    const rawEvents = await ctx.db.query('event_log').withIndex('by_game', (q: any) => q.eq('game_id', game_id)).collect();
    rawEvents.sort((a, b) => b.created_at - a.created_at || b._creationTime - a._creationTime);
    const recentEvents = rawEvents.slice(0, 30);

    // FIX A1: nasconde correct e minidoni per i quiz normal/shot mentre sono aperti;
    // per i mini-game ogni giocatore gioca in autonomia, quindi vede subito il proprio esito!
    const revealAnswerOutcome = game.phase !== 'question_live' || game.q_kind === 'minigame';

    const openingSubs = ['opening_countdown', 'opening_live', 'opening_ceremony'].includes(game.phase)
      ? await ctx.db
          .query('opening_submissions')
          .withIndex('by_game', (q: any) => q.eq('game_id', game_id))
          .collect()
      : [];
    const myOpeningSub = me ? openingSubs.find((s: Doc<'opening_submissions'>) => s.player_id === me!._id) ?? null : null;
    const rawOpening = game.opening_puzzle_id ? OPENING_PUZZLE_BY_ID[game.opening_puzzle_id] : null;
    const openingOrder = Array.isArray(game.opening_order) && game.opening_order.length === 4 ? game.opening_order : [1, 0, 3, 2];
    const openingPuzzle = rawOpening
      ? {
          id: rawOpening.id,
          emoji: rawOpening.emoji,
          title_it: rawOpening.title_it,
          title_en: rawOpening.title_en,
          prompt_it: game.phase === 'opening_countdown' && !isMaster ? null : rawOpening.prompt_it,
          prompt_en: game.phase === 'opening_countdown' && !isMaster ? null : rawOpening.prompt_en,
          tiles:
            game.phase === 'opening_countdown' && !isMaster
              ? null
              : openingOrder.map((idx: number) => rawOpening.tiles[idx]),
        }
      : null;

    // v6.0: dati Guanto di Sfida + Taboo card (oscurata ai compagni indovinatori della squadra attiva!)
    const ag = game.active_gauntlet as AnyDoc | null | undefined;
    let gauntletScores: AnyDoc[] = [];
    let tabooCardView: AnyDoc | null = null;
    if (ag?.milestone_id && ['gauntlet_tutorial', 'gauntlet_live', 'gauntlet_results'].includes(game.phase)) {
      const gsRows = await ctx.db
        .query('gauntlet_scores')
        .withIndex('by_game_milestone', (q: any) => q.eq('game_id', game_id).eq('milestone_id', ag.milestone_id))
        .collect();
      gauntletScores = gsRows.map((row: AnyDoc) => ({
        player_id: row.player_id,
        side: row.side,
        score: row.score,
        progress: row.progress,
        leg_index: row.leg_index,
        finished_leg: row.finished_leg,
        updated_at: new Date(row.updated_at).toISOString(),
      }));
      if (ag.minigame === 'taboo' && ag.taboo_state?.current_card_id && game.phase === 'gauntlet_live') {
        const ts = ag.taboo_state;
        const activeTeamIds: string[] = ts.active_team === 'A' ? ag.team_a_ids ?? [] : ag.team_b_ids ?? [];
        const clueIdx = ts.active_team === 'A' ? ts.clue_giver_idx_a ?? 0 : ts.clue_giver_idx_b ?? 0;
        const clueGiverId = activeTeamIds.length > 0 ? activeTeamIds[clueIdx % activeTeamIds.length] : null;
        const hideForGuesser =
          !isMaster &&
          Boolean(me) &&
          activeTeamIds.length >= 2 &&
          activeTeamIds.includes(me!._id) &&
          me!._id !== clueGiverId;
        const card = TABOO_BY_ID[ts.current_card_id];
        if (card) {
          tabooCardView = hideForGuesser
            ? { id: card.id, hidden_for_guesser: true, clue_giver_id: clueGiverId }
            : {
                id: card.id,
                hidden_for_guesser: false,
                clue_giver_id: clueGiverId,
                category: card.category,
                word_it: card.word_it,
                taboo_it: card.taboo_it,
                word_en: card.word_en,
                taboo_en: card.taboo_en,
              };
        }
      }
    }

    return {
      server_time: new Date(now).toISOString(),
      role: isMaster ? 'master' : me ? 'player' : 'spectator',
      game: sanitizeGame(game),
      characters: roster,
      gauntlet_scores: gauntletScores,
      taboo_card: tabooCardView,
      players: rawPlayers.map((p) => sanitizePlayer(p, now)),
      live_question: liveQ
        ? {
            game_id: liveQ.game_id,
            qkey: liveQ.qkey,
            kind: liveQ.kind,
            theme: liveQ.theme,
            variants: liveQ.variants ?? null,
            correct_reveal: liveQ.correct_reveal ?? null,
            updated_at: new Date(liveQ.updated_at).toISOString(),
          }
        : null,
      round_stats: rawStats.map((s) => ({
        game_id: s.game_id,
        player_id: s.player_id,
        stage: s.stage,
        round: s.round,
        minidoni: s.minidoni,
        total_ms: s.total_ms,
        answered: s.answered,
        correct_count: s.correct_count ?? 0,
        rank: s.rank,
        speed_rank: s.speed_rank,
        premio_gain: s.premio_gain,
        mana_gain: s.mana_gain,
      })),
      power_events: rawPowers.map((pe) => ({
        id: pe._id,
        game_id: pe.game_id,
        caster_id: pe.caster_id,
        power_id: pe.power_id,
        copied_power: pe.copied_power,
        targets: pe.targets,
        status: pe.status,
        result: pe.result ?? null,
        created_at: new Date(pe.created_at).toISOString(),
      })),
      events: recentEvents.map((el) => ({
        id: el._id,
        game_id: el.game_id,
        type: el.type,
        payload: el.payload ?? {},
        created_at: new Date(el.created_at).toISOString(),
      })),
      answered_count: answeredCount,
      chosen_count: chosenCount,
      opening_puzzle: openingPuzzle,
      opening_submitted_count: openingSubs.length,
      my_opening: myOpeningSub
        ? {
            sequence: myOpeningSub.sequence,
            accuracy: myOpeningSub.accuracy,
            correct: myOpeningSub.correct,
            elapsed_ms: myOpeningSub.elapsed_ms,
          }
        : null,
      me: me
        ? {
            id: me._id,
            character_id: me.character_id,
            premio: me.premio,
            mana: me.mana,
            gift_reverse: me.gift_reverse ?? 0,
            gr_streak: me.gr_streak ?? 0,
            allowed_ms: allowedMsFor(
              game,
              me._id,
              myLevel,
              game.q_kind === 'minigame' && liveQ?.variants?.durations ? liveQ.variants.durations : null,
            ),
            chosen_level: game.stage === 6 && game.q_kind !== 'shot' ? 'advanced' : myLevel,
            answer: myAnswer
              ? {
                  qkey: myAnswer.qkey,
                  level: myAnswer.level,
                  choice: myAnswer.choice,
                  correct: revealAnswerOutcome ? myAnswer.correct : null,
                  elapsed_ms: myAnswer.elapsed_ms,
                  minidoni: revealAnswerOutcome ? myAnswer.minidoni : null,
                  premio_awarded: revealAnswerOutcome ? (myAnswer.premio_awarded ?? myAnswer.minidoni ?? 0) : null,
                  mana_awarded: revealAnswerOutcome ? (myAnswer.mana_awarded ?? 0) : null,
                  speed_rank: revealAnswerOutcome ? (myAnswer.speed_rank ?? null) : null,
                }
              : null,
          }
        : null,
      master_preview: masterPreview,
    };
  },
});

// ===================== AUTH & LOBBY MUTATIONS =====================

export const createGame = mutationGeneric({
  args: {
    p_pin: v.string(),
    p_stages_count: v.optional(v.number()),
    p_rounds_per_stage: v.optional(v.number()),
    p_quizzes_per_round: v.optional(v.number()),
    p_include_final: v.optional(v.boolean()),
    p_mana_threshold: v.optional(v.number()),
    p_round_time_sec: v.optional(v.number()),
    p_include_minigame: v.optional(v.boolean()),
    p_gift_reverse_threshold: v.optional(v.number()),
    p_gift_reverse_t2: v.optional(v.number()),
    p_gift_reverse_t3: v.optional(v.number()),
    p_gr_step_pct: v.optional(v.number()),
    p_custom_mode: v.optional(v.boolean()),
    p_declared_players_count: v.optional(v.number()),
    p_enabled_character_ids: v.optional(v.array(v.string())),
    p_milestones: v.optional(
      v.array(
        v.object({
          id: v.string(),
          tile: v.number(),
          kind: v.union(v.literal('one_vs_one'), v.literal('team_vs_team'), v.literal('gold')),
        }),
      ),
    ),
    p_gauntlet_duration_sec: v.optional(v.number()),
  },
  handler: async (
    ctx,
    {
      p_pin,
      p_stages_count,
      p_rounds_per_stage,
      p_quizzes_per_round,
      p_include_final,
      p_mana_threshold,
      p_round_time_sec,
      p_include_minigame,
      p_gift_reverse_threshold,
      p_gift_reverse_t2,
      p_gift_reverse_t3,
      p_gr_step_pct,
      p_custom_mode,
      p_declared_players_count,
      p_enabled_character_ids,
      p_milestones,
      p_gauntlet_duration_sec,
    },
  ) => {
    const cleanPin = p_pin.trim();
    if (cleanPin.length < 4) throw new ConvexError('Il PIN Master deve avere almeno 4 caratteri');

    const stagesCount = Math.max(1, Math.min(5, Math.floor(p_stages_count ?? 5)));
    const roundsPerStage = Math.max(1, Math.min(5, Math.floor(p_rounds_per_stage ?? 5)));
    const quizzesPerRound = Math.max(1, Math.min(5, Math.floor(p_quizzes_per_round ?? 5)));
    const includeFinal = p_include_final ?? true;
    const manaThreshold = Math.max(6, Math.min(25, Math.floor(p_mana_threshold ?? 10)));
    const roundTimeSec = Math.max(5, Math.min(120, Math.floor(p_round_time_sec ?? 10)));
    const includeMinigame = p_include_minigame ?? true;
    const grStepPct = Math.max(10, Math.min(100, Math.floor(p_gr_step_pct ?? 25)));
    const giftReverseT1 = Math.max(2, Math.min(30, Math.floor(p_gift_reverse_threshold ?? 4)));
    const giftReverseT2 = Math.max(giftReverseT1 + 1, Math.min(35, Math.floor(p_gift_reverse_t2 ?? Math.max(giftReverseT1 + 1, 8))));
    const giftReverseT3 = Math.max(giftReverseT2 + 1, Math.min(40, Math.floor(p_gift_reverse_t3 ?? Math.max(giftReverseT2 + 1, 12))));

    let code = '';
    for (let i = 0; i < 30; i++) {
      const candidate = randomCode();
      const exists = await ctx.db.query('games').withIndex('by_code', (q: any) => q.eq('code', candidate)).unique();
      if (!exists) {
        code = candidate;
        break;
      }
    }
    if (!code) throw new ConvexError('Impossibile generare un codice partita univoco');

    const now = Date.now();
    const salt = crypto.randomUUID();
    const pinHash = await hashPin(salt, cleanPin);
    const masterToken = crypto.randomUUID();

    const gameId = await ctx.db.insert('games', {
      code,
      phase: 'lobby',
      stage: 1,
      round: 1,
      q_index: 0,
      q_kind: 'normal',
      qkey: null,
      shot_seq: 0,
      q_prep_deadline: null,
      q_opened_at: null,
      q_deadline: null,
      q_closed_deadline: null,
      round_topic_pool: [],
      round_used_topics: [],
      pool_picker_player_id: null,
      pool_pick_deadline: null,
      minigame_tutorial_deadline: null,
      reveal_kind: null,
      reveal_step: 0,
      mana_window_seq: 0,
      mana_window_until: null,
      last_mana_round_key: null,
      boost_player_id: null,
      boost_player_ids: [],
      boost_round_key: null,
      current_power_event_id: null,
      prev_phase: null,
      prev_reveal_kind: null,
      prev_reveal_step: null,
      paused: false,
      paused_at: null,
      completed_rounds: 0,
      stages_count: stagesCount,
      rounds_per_stage: roundsPerStage,
      quizzes_per_round: quizzesPerRound,
      include_final: includeFinal,
      mana_threshold: manaThreshold,
      round_time_sec: roundTimeSec,
      include_minigame: includeMinigame,
      last_question_winner_id: null,
      topic_picker_player_id: null,
      topic_pick_deadline: null,
      topic_pick_kind: null,
      gift_reverse_threshold: giftReverseT1,
      gift_reverse_t2: giftReverseT2,
      gift_reverse_t3: giftReverseT3,
      gift_reverse_tier: null,
      gift_reverse_targets: [],
      gift_reverse_caster_id: null,
      gift_reverse_started_at: null,
      gift_reverse_return_phase: null,
      gift_reverse_resource: null,
      gift_reverse_stolen: null,
      gr_step_pct: grStepPct,
      opening_winner_id: null,
      custom_mode: Boolean(p_custom_mode),
      declared_players_count: p_declared_players_count
        ? Math.max(2, Math.min(12, Math.floor(p_declared_players_count)))
        : 9,
      enabled_character_ids:
        Array.isArray(p_enabled_character_ids) && p_enabled_character_ids.length >= 2
          ? p_enabled_character_ids
          : CHARACTERS.map((c) => c.id),
      milestones: p_milestones
        ? validateMilestonesInput(p_milestones)
        : DEFAULT_MILESTONES.map((m) => ({ ...m })),
      gauntlet_duration_sec: p_gauntlet_duration_sec
        ? Math.max(30, Math.min(300, Math.floor(p_gauntlet_duration_sec)))
        : 120,
      active_gauntlet: null,
      created_at: now,
      updated_at: now,
      master_token: masterToken,
      pin_salt: salt,
      pin_hash: pinHash,
      failed_attempts: 0,
      locked_until: null,
    });

    await generateRoundPlan(ctx, gameId, { stagesCount, roundsPerStage, quizzesPerRound, includeFinal });
    if (includeMinigame) {
      await generateMinigamePlan(ctx, gameId, { stagesCount, roundsPerStage, includeFinal });
    }
    await logEvent(ctx, gameId, 'game_created', { code });

    return { game_id: gameId, code, master_token: masterToken };
  },
});

export const masterLogin = mutationGeneric({
  args: { p_code: v.string(), p_pin: v.string() },
  handler: async (ctx, { p_code, p_pin }) => {
    const cleanCode = p_code.trim().toUpperCase();
    const game = await ctx.db.query('games').withIndex('by_code', (q: any) => q.eq('code', cleanCode)).unique();
    if (!game) throw new ConvexError('Partita non trovata');

    const now = Date.now();
    // FIX M2: Rate-limit contro brute-force sul PIN Master.
    // Restituisce {ok:false} invece di throw così la transazione Convex COMMETTE l'incremento di failed_attempts/locked_until!
    if (game.locked_until && game.locked_until > now) {
      return { ok: false as const, error: 'Troppi tentativi: attendi 60 secondi' };
    }

    const attemptedHash = await hashPin(game.pin_salt, p_pin.trim());
    if (attemptedHash !== game.pin_hash) {
      const nextFails = game.failed_attempts + 1;
      await ctx.db.patch(game._id, {
        failed_attempts: nextFails >= 5 ? 0 : nextFails,
        locked_until: nextFails >= 5 ? now + 60000 : null,
      });
      return {
        ok: false as const,
        error: nextFails >= 5 ? 'Troppi tentativi: attendi 60 secondi' : 'PIN Master errato',
      };
    }

    await ctx.db.patch(game._id, { failed_attempts: 0, locked_until: null });
    return { ok: true as const, game_id: game._id, code: game.code, master_token: game.master_token };
  },
});

export const joinGame = mutationGeneric({
  args: {
    p_code: v.string(),
    p_character_id: v.string(),
    p_token: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, { p_code, p_character_id, p_token }) => {
    const cleanCode = p_code.trim().toUpperCase();
    const game = await ctx.db.query('games').withIndex('by_code', (q: any) => q.eq('code', cleanCode)).unique();
    if (!game) throw new ConvexError('Partita non trovata');
    const roster = await getGameRoster(ctx, game);
    if (!roster.some((c) => c.id === p_character_id)) {
      throw new ConvexError('Personaggio non valido o non abilitato in questa partita');
    }

    const now = Date.now();
    if (p_token) {
      const tokenPlayer = await ctx.db.query('players').withIndex('by_token', (q: any) => q.eq('token', p_token)).unique();
      if (tokenPlayer && tokenPlayer.game_id === game._id && tokenPlayer.character_id === p_character_id) {
        await ctx.db.patch(tokenPlayer._id, { connected: true, last_seen: now });
        return {
          game_id: game._id,
          player_id: tokenPlayer._id,
          character_id: tokenPlayer.character_id,
          token: p_token,
          rejoined: true,
        };
      }
    }

    // FIX M3: blocca nuovi ingressi dopo la lobby
    if (game.phase !== 'lobby') {
      throw new ConvexError('La partita è già iniziata');
    }

    if (game.custom_mode && game.declared_players_count) {
      const joinedNow = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
      if (joinedNow.length >= game.declared_players_count) {
        throw new ConvexError(`Numero massimo di ${game.declared_players_count} giocatori raggiunto`);
      }
    }

    const existing = await ctx.db
      .query('players')
      .withIndex('by_game_char', (q: any) => q.eq('game_id', game._id).eq('character_id', p_character_id))
      .unique();
    if (existing) throw new ConvexError('Pedina già scelta da un altro giocatore');

    const newToken = crypto.randomUUID();
    const playerId = await ctx.db.insert('players', {
      game_id: game._id,
      character_id: p_character_id,
      premio: 0,
      mana: 0,
      gift_reverse: 0,
      connected: true,
      last_seen: now,
      power_used_window: null,
      answered_qkey: null,
      chosen_level_qkey: null,
      token: newToken,
    });

    await logEvent(ctx, game._id, 'player_joined', { character_id: p_character_id, player_id: playerId });
    return {
      game_id: game._id,
      player_id: playerId,
      character_id: p_character_id,
      token: newToken,
      rejoined: false,
    };
  },
});

export const reclaimSlot = mutationGeneric({
  args: { p_code: v.string(), p_character_id: v.string(), p_reclaim_token: v.string() },
  handler: async (ctx, { p_code, p_character_id, p_reclaim_token }) => {
    const cleanCode = p_code.trim().toUpperCase();
    const game = await ctx.db.query('games').withIndex('by_code', (q: any) => q.eq('code', cleanCode)).unique();
    if (!game) throw new ConvexError('Partita non trovata');
    const p = await ctx.db
      .query('players')
      .withIndex('by_game_char', (q: any) => q.eq('game_id', game._id).eq('character_id', p_character_id))
      .unique();
    if (!p || p.token !== p_reclaim_token) throw new ConvexError('Codice recupero non valido');
    await ctx.db.patch(p._id, { connected: true, last_seen: Date.now() });
    return { game_id: game._id, player_id: p._id, character_id: p.character_id, token: p_reclaim_token, rejoined: true };
  },
});

export const heartbeat = mutationGeneric({
  args: { p_token: v.string() },
  handler: async (ctx, { p_token }) => {
    const p = await assertPlayer(ctx, p_token);
    const now = Date.now();
    await ctx.db.patch(p._id, { connected: true, last_seen: now });
    return { ok: true, server_time: new Date(now).toISOString() };
  },
});

export const masterResetSlot = mutationGeneric({
  args: { p_master_token: v.string(), p_character_id: v.string() },
  handler: async (ctx, { p_master_token, p_character_id }) => {
    const game = await assertMaster(ctx, p_master_token);
    const p = await ctx.db
      .query('players')
      .withIndex('by_game_char', (q: any) => q.eq('game_id', game._id).eq('character_id', p_character_id))
      .unique();
    if (!p) throw new ConvexError('Slot già libero');

    if (game.phase === 'lobby') {
      await ctx.db.delete(p._id);
      await logEvent(ctx, game._id, 'slot_freed', { character_id: p_character_id });
      return { ok: true, mode: 'freed' as const };
    }
    const reclaimToken = crypto.randomUUID();
    await ctx.db.patch(p._id, { token: reclaimToken, connected: false });
    await logEvent(ctx, game._id, 'slot_reset', { character_id: p_character_id });
    return { ok: true, mode: 'reset' as const, reclaim_token: reclaimToken };
  },
});

// ===================== GAME FLOW MUTATIONS =====================

export const masterStart = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.phase !== 'lobby') throw new ConvexError('La partita è già iniziata');
    const players = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    if (players.length < 2) throw new ConvexError('Servono almeno 2 giocatori per iniziare');

    await ctx.db.patch(game._id, {
      phase: 'round_intro',
      stage: 1,
      round: 1,
      q_index: 0,
      q_kind: 'normal',
      qkey: null,
      reveal_kind: null,
      reveal_step: 0,
      updated_at: Date.now(),
    });
    await logEvent(ctx, game._id, 'game_started', { players: players.length });
    return { ok: true };
  },
});

// ===================== OPENING: SLITTA DI BABBO NATALE =====================

export const masterStartOpening = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.phase !== 'lobby') throw new ConvexError('La partita è già iniziata');
    const players = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    if (players.length < 2) throw new ConvexError('Servono almeno 2 giocatori per iniziare');

    const prevSubs = await ctx.db
      .query('opening_submissions')
      .withIndex('by_game', (q: any) => q.eq('game_id', game._id))
      .collect();
    for (const s of prevSubs) await ctx.db.delete(s._id);

    const puzzle = OPENING_PUZZLES[Math.floor(Math.random() * OPENING_PUZZLES.length)];
    const order = nonTrivialShuffle4();
    const now = Date.now();

    await ctx.db.patch(game._id, {
      phase: 'opening_countdown',
      stage: 1,
      round: 1,
      q_index: 0,
      q_kind: 'normal',
      qkey: null,
      q_closed_deadline: null,
      round_topic_pool: [],
      round_used_topics: [],
      pool_picker_player_id: null,
      pool_pick_deadline: null,
      minigame_tutorial_deadline: null,
      reveal_kind: null,
      reveal_step: 0,
      opening_puzzle_id: puzzle.id,
      opening_order: order,
      opening_started_at: null,
      opening_deadline: now + 5000,
      opening_results: null,
      updated_at: now,
    });
    await logEvent(ctx, game._id, 'opening_started', { players: players.length });
    return { ok: true, puzzle_id: puzzle.id };
  },
});

export const masterLaunchOpening = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.phase === 'opening_live') {
      return { ok: true, already_live: true };
    }
    if (game.phase !== 'opening_countdown') {
      throw new ConvexError('Nessun countdown di apertura in corso');
    }
    if (game.paused) throw new ConvexError('La partita è in pausa');

    const now = Date.now();
    await ctx.db.patch(game._id, {
      phase: 'opening_live',
      opening_started_at: now,
      opening_deadline: now + 20000,
      updated_at: now,
    });
    return { ok: true, duration_sec: 20 };
  },
});

export const submitOpening = mutationGeneric({
  args: {
    p_token: v.string(),
    p_sequence: v.array(v.number()),
  },
  handler: async (ctx, { p_token, p_sequence }) => {
    const player = await assertPlayer(ctx, p_token);
    const game = await ctx.db.get(player.game_id);
    if (!game) throw new ConvexError('Partita non trovata');
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (game.phase !== 'opening_live' || game.opening_started_at === null) {
      throw new ConvexError('La prova di partenza non è attiva');
    }
    if (p_sequence.length !== 4 || new Set(p_sequence).size !== 4) {
      throw new ConvexError('Sequenza non valida: seleziona tutti e 4 i comandi');
    }
    for (const vIdx of p_sequence) {
      if (!Number.isInteger(vIdx) || vIdx < 0 || vIdx > 3) {
        throw new ConvexError('Sequenza non valida');
      }
    }

    const dup = await ctx.db
      .query('opening_submissions')
      .withIndex('by_game_player', (q: any) => q.eq('game_id', game._id).eq('player_id', player._id))
      .unique();
    if (dup) throw new ConvexError('Hai già inviato la tua sequenza di decollo');

    const now = Date.now();
    const rawElapsed = Math.max(0, Math.floor(now - game.opening_started_at));
    if (rawElapsed > 22000) {
      throw new ConvexError('Tempo scaduto');
    }
    const elapsedMs = Math.min(rawElapsed, 20000);
    let accuracy = 0;
    for (let i = 0; i < 4; i++) {
      if (p_sequence[i] === i) accuracy += 1;
    }
    const correct = accuracy === 4;

    await ctx.db.insert('opening_submissions', {
      game_id: game._id,
      player_id: player._id,
      sequence: p_sequence,
      accuracy,
      correct,
      elapsed_ms: elapsedMs,
      submitted_at: now,
    });
    await ctx.db.patch(player._id, { last_seen: now });
    return { ok: true, accuracy, correct, elapsed_ms: elapsedMs };
  },
});

export const masterCloseOpening = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.phase === 'opening_ceremony') {
      return { ok: true, already_closed: true, results: game.opening_results ?? [] };
    }
    if (game.phase !== 'opening_live') {
      throw new ConvexError('Nessuna prova di apertura da chiudere');
    }
    if (game.paused) {
      await ctx.db.patch(game._id, { paused: false, paused_at: null, updated_at: Date.now() });
    }

    const players = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    const subs = await ctx.db
      .query('opening_submissions')
      .withIndex('by_game', (q: any) => q.eq('game_id', game._id))
      .collect();
    const subByPlayer = new Map<string, Doc<'opening_submissions'>>();
    for (const s of subs) subByPlayer.set(s.player_id as string, s);

    const ranked = await Promise.all(
      players.map(async (p: Doc<'players'>) => {
        const s = subByPlayer.get(p._id as string);
        return {
          player: p,
          answered: Boolean(s),
          accuracy: s?.accuracy ?? 0,
          correct: s?.correct ?? false,
          elapsed_ms: s?.elapsed_ms ?? 20000,
          submitted_at: s?.submitted_at ?? Number.MAX_SAFE_INTEGER,
          tie: await stableHash(`${game._id}-open-${p._id}`),
        };
      }),
    );

    ranked.sort(
      (a, b) =>
        b.accuracy - a.accuracy ||
        (b.answered ? 1 : 0) - (a.answered ? 1 : 0) ||
        a.elapsed_ms - b.elapsed_ms ||
        a.submitted_at - b.submitted_at ||
        a.tie.localeCompare(b.tie),
    );

    const results = [];
    for (let i = 0; i < ranked.length; i++) {
      const rank = i + 1;
      const giftsAwarded = rank === 1 ? 3 : rank <= 3 ? 2 : 1;
      const item = ranked[i];
      await ctx.db.patch(item.player._id, {
        premio: item.player.premio + giftsAwarded,
      });
      results.push({
        player_id: item.player._id,
        character_id: item.player.character_id,
        rank,
        accuracy: item.accuracy,
        correct: item.correct,
        elapsed_ms: item.elapsed_ms,
        answered: item.answered,
        gifts_awarded: giftsAwarded,
        tile: giftsAwarded,
      });
    }

    const now = Date.now();
    await ctx.db.patch(game._id, {
      phase: 'opening_ceremony',
      opening_deadline: null,
      opening_results: results,
      opening_winner_id: results[0]?.player_id ?? null,
      updated_at: now,
    });
    await logEvent(ctx, game._id, 'opening_completed', {
      winner_character: results[0]?.character_id ?? null,
      total: results.length,
    });
    return { ok: true, results };
  },
});

export const masterFinishOpening = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.phase === 'round_intro') {
      return { ok: true, already_done: true };
    }
    if (game.phase !== 'opening_ceremony') {
      throw new ConvexError('Nessuna cerimonia di apertura attiva');
    }
    const players = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    await ctx.db.patch(game._id, {
      phase: 'round_intro',
      stage: 1,
      round: 1,
      q_index: 0,
      q_kind: 'normal',
      qkey: null,
      q_closed_deadline: null,
      round_topic_pool: [],
      round_used_topics: [],
      pool_picker_player_id: null,
      pool_pick_deadline: null,
      minigame_tutorial_deadline: null,
      reveal_kind: null,
      reveal_step: 0,
      updated_at: Date.now(),
    });
    await logEvent(ctx, game._id, 'game_started', { players: players.length, from_opening: true });
    return { ok: true };
  },
});

export const masterSetRoundTime = mutationGeneric({
  args: { p_master_token: v.string(), p_seconds: v.number() },
  handler: async (ctx, { p_master_token, p_seconds }) => {
    const game = await assertMaster(ctx, p_master_token);
    const val = Math.max(5, Math.min(120, Math.floor(p_seconds)));
    const patch: Record<string, unknown> = { round_time_sec: val, updated_at: Date.now() };
    if (game.phase === 'question_live' && game.q_kind === 'normal' && game.q_opened_at !== null) {
      const boostIds: string[] = Array.isArray(game.boost_player_ids) && game.boost_player_ids.length > 0
        ? game.boost_player_ids
        : game.boost_player_id
          ? [game.boost_player_id]
          : [];
      const hasBoost = game.boost_round_key === roundKey(game.stage, game.round) && boostIds.length > 0;
      const effSec = hasBoost ? val + 5 : val;
      patch.q_deadline = game.q_opened_at + effSec * 1000;
      patch.q_duration_ms = effSec * 1000;
    }
    await ctx.db.patch(game._id, patch as Partial<Doc<'games'>>);
    await logEvent(ctx, game._id, 'round_time_changed', { round_time_sec: val });
    return { ok: true, round_time_sec: val };
  },
});

export const masterSetGrStepPct = mutationGeneric({
  args: { p_master_token: v.string(), p_step_pct: v.number() },
  handler: async (ctx, { p_master_token, p_step_pct }) => {
    const game = await assertMaster(ctx, p_master_token);
    const val = Math.max(10, Math.min(100, Math.floor(p_step_pct)));
    await ctx.db.patch(game._id, { gr_step_pct: val, updated_at: Date.now() });
    await logEvent(ctx, game._id, 'gr_step_pct_changed', { gr_step_pct: val });
    return { ok: true, gr_step_pct: val };
  },
});

async function assignRoundPlanSlot(
  ctx: MCtx,
  game: Doc<'games'>,
  qIndex: number,
  validTheme: string,
) {
  const allPlans = await ctx.db
    .query('round_plan')
    .withIndex('by_game', (q: any) => q.eq('game_id', game._id))
    .collect();
  const curPlan = allPlans.find(
    (p: Doc<'round_plan'>) =>
      p.stage === game.stage && p.round === game.round && p.q_index === qIndex,
  );
  if (!curPlan) throw new ConvexError('Piano domande mancante');

  const used = new Set<string>();
  for (const p of allPlans) {
    if (p._id === curPlan._id) continue;
    used.add(p.q_basic);
    used.add(p.q_medium);
    used.add(p.q_advanced);
  }
  const qb = pickQuestion(validTheme, 'basic', used);
  const qm = pickQuestion(validTheme, 'medium', used);
  const qa = pickQuestion(validTheme, 'advanced', used);

  await ctx.db.patch(curPlan._id, {
    theme: validTheme,
    q_basic: qb.id,
    q_medium: qm.id,
    q_advanced: qa.id,
    opt_order_basic: shuffle4(),
    opt_order_medium: shuffle4(),
    opt_order_advanced: shuffle4(),
  });
}

function getAvailableRoundTopics(game: Doc<'games'>): string[] {
  const pool =
    Array.isArray(game.round_topic_pool) && game.round_topic_pool.length > 0
      ? game.round_topic_pool.filter((t: string) => THEMES.includes(t))
      : THEMES;
  const used = new Set(Array.isArray(game.round_used_topics) ? game.round_used_topics : []);
  const rem = pool.filter((t: string) => !used.has(t));
  return rem.length > 0 ? rem : pool;
}

async function finalizeTopicPoolAndStartQ1(
  ctx: MCtx,
  game: Doc<'games'>,
  providedThemes?: string[] | null,
) {
  const now = Date.now();
  const seed = Array.isArray(providedThemes) && providedThemes.length > 0
    ? providedThemes
    : Array.isArray(game.round_topic_pool)
      ? game.round_topic_pool
      : [];
  const finalPool: string[] = [];
  for (const t of seed) {
    if (THEMES.includes(t) && !finalPool.includes(t) && finalPool.length < 6) {
      finalPool.push(t);
    }
  }
  if (finalPool.length < 6) {
    const rest = THEMES.filter((t) => !finalPool.includes(t));
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    for (const t of rest) {
      if (finalPool.length >= 6) break;
      finalPool.push(t);
    }
  }

  const cfg = getGameConfig(game);
  for (let qi = 1; qi <= cfg.quizzesPerRound; qi++) {
    await assignRoundPlanSlot(ctx, game, qi, finalPool[(qi - 1) % finalPool.length]);
  }

  // v5.0.1: dalla Manche 2 in poi, chi ha vinto l'ultimo turno della manche precedente
  // mantiene il diritto di scelta `topic_pick` (7s) sul Quiz 1 tra i 6 argomenti appena scelti!
  const isFirstRound = game.stage === 1 && game.round === 1 && game.completed_rounds === 0;
  let q1PickerId: string | null = null;
  if (!isFirstRound && game.last_question_winner_id) {
    const players = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    if (players.some((p: Doc<'players'>) => p._id === game.last_question_winner_id)) {
      q1PickerId = game.last_question_winner_id;
    }
  }
  const qkey = `${game.stage}-${game.round}-1`;
  if (q1PickerId) {
    await ctx.db.patch(game._id, {
      phase: 'topic_pick',
      q_kind: 'normal',
      q_index: 1,
      qkey,
      q_prep_deadline: null,
      q_opened_at: null,
      q_deadline: null,
      q_closed_deadline: null,
      round_topic_pool: finalPool,
      round_used_topics: [],
      pool_picker_player_id: null,
      pool_pick_deadline: null,
      topic_picker_player_id: q1PickerId,
      topic_pick_kind: 'normal',
      topic_pick_deadline: now + 7000,
      updated_at: now,
    });
    return { ok: true, pool: finalPool, phase: 'topic_pick', qkey, theme: 'pick', picker_id: q1PickerId };
  }

  const firstTheme = finalPool[0];
  await upsertLiveQuestion(ctx, game._id, {
    qkey,
    kind: 'normal',
    theme: firstTheme,
    variants: null,
    correct_reveal: null,
  });
  await ctx.db.patch(game._id, {
    phase: 'question_prep',
    q_kind: 'normal',
    q_index: 1,
    qkey,
    q_prep_deadline: now + 5000,
    q_opened_at: null,
    q_deadline: null,
    q_closed_deadline: null,
    round_topic_pool: finalPool,
    round_used_topics: [firstTheme],
    pool_picker_player_id: null,
    pool_pick_deadline: null,
    topic_picker_player_id: null,
    topic_pick_deadline: null,
    topic_pick_kind: null,
    updated_at: now,
  });
  return { ok: true, pool: finalPool, qkey, theme: firstTheme };
}

export const toggleRoundPoolTopic = mutationGeneric({
  args: { p_token: v.string(), p_theme: v.string() },
  handler: async (ctx, { p_token, p_theme }) => {
    const player = await assertPlayer(ctx, p_token);
    const game = await ctx.db.get(player.game_id);
    if (!game) throw new ConvexError('Partita non trovata');
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (game.phase !== 'round_topic_pool') throw new ConvexError('La selezione dei 6 argomenti non è attiva');
    if (game.pool_picker_player_id !== player._id) {
      throw new ConvexError('Solo chi ha il diritto di scelta può selezionare i 6 argomenti');
    }
    if (!THEMES.includes(p_theme)) throw new ConvexError('Argomento non valido');

    const cur = Array.isArray(game.round_topic_pool) ? [...game.round_topic_pool] : [];
    const idx = cur.indexOf(p_theme);
    if (idx >= 0) {
      cur.splice(idx, 1);
    } else {
      if (cur.length >= 6) throw new ConvexError('Puoi selezionare massimo 6 argomenti per questa manche');
      cur.push(p_theme);
    }
    await ctx.db.patch(game._id, { round_topic_pool: cur, updated_at: Date.now() });
    return { ok: true, pool: cur };
  },
});

export const confirmRoundTopicPool = mutationGeneric({
  args: { p_token: v.string(), p_themes: v.optional(v.array(v.string())) },
  handler: async (ctx, { p_token, p_themes }) => {
    const player = await assertPlayer(ctx, p_token);
    const game = await ctx.db.get(player.game_id);
    if (!game) throw new ConvexError('Partita non trovata');
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (game.phase !== 'round_topic_pool') throw new ConvexError('La selezione dei 6 argomenti non è attiva');
    if (game.pool_picker_player_id !== player._id) {
      throw new ConvexError('Solo chi ha il diritto di scelta può confermare i 6 argomenti');
    }
    const res = await finalizeTopicPoolAndStartQ1(ctx, game, p_themes ?? null);
    await logEvent(ctx, game._id, 'topic_pool_selected', {
      character_id: player.character_id,
      themes: res.pool,
      random_fill: false,
    });
    return res;
  },
});

export const masterResolveTopicPool = mutationGeneric({
  args: { p_master_token: v.string(), p_themes: v.optional(v.array(v.string())) },
  handler: async (ctx, { p_master_token, p_themes }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (game.phase !== 'round_topic_pool') return { ok: true, skipped: true };
    const existingLen = (game.round_topic_pool ?? []).length;
    const res = await finalizeTopicPoolAndStartQ1(ctx, game, p_themes ?? null);
    await logEvent(ctx, game._id, 'topic_pool_selected', {
      character_id: null,
      themes: res.pool,
      random_fill: existingLen < 6,
    });
    return res;
  },
});

async function finalizeTopicAndEnterPrep(
  ctx: MCtx,
  game: Doc<'games'>,
  chosenKey: string | null | undefined,
) {
  const now = Date.now();
  const isMg = game.q_kind === 'minigame' || game.topic_pick_kind === 'minigame';

  if (isMg) {
    const validType = chosenKey && MINIGAME_TYPES.includes(chosenKey as (typeof MINIGAME_TYPES)[number])
      ? (chosenKey as (typeof MINIGAME_TYPES)[number])
      : MINIGAME_TYPES[Math.floor(Math.random() * MINIGAME_TYPES.length)];

    const allMgPlans = await ctx.db
      .query('minigame_plan')
      .withIndex('by_game', (q: any) => q.eq('game_id', game._id))
      .collect();
    const usedIds = new Set(
      allMgPlans
        .filter((m: Doc<'minigame_plan'>) => !(m.stage === game.stage && m.round === game.round))
        .map((m: Doc<'minigame_plan'>) => m.minigame_id),
    );
    const unused = MINIGAME_CATALOG.filter((m) => m.type === validType && !usedIds.has(m.id));
    const pool = unused.length > 0 ? unused : MINIGAME_CATALOG.filter((m) => m.type === validType);
    const chosen = pool[Math.floor(Math.random() * pool.length)];

    const existingMg = allMgPlans.find(
      (m: Doc<'minigame_plan'>) => m.stage === game.stage && m.round === game.round,
    );
    if (existingMg) {
      await ctx.db.patch(existingMg._id, { minigame_id: chosen.id, minigame_type: chosen.type });
    } else {
      await ctx.db.insert('minigame_plan', {
        game_id: game._id,
        stage: game.stage,
        round: game.round,
        minigame_id: chosen.id,
        minigame_type: chosen.type,
      });
    }

    const qkey = game.qkey ?? `${game.stage}-${game.round}-mg`;
    await upsertLiveQuestion(ctx, game._id, {
      qkey,
      kind: 'minigame',
      theme: chosen.type,
      variants: {
        minigame_id: chosen.id,
        minigame_type: chosen.type,
        title: chosen.title,
        emoji: chosen.emoji,
        durations: chosen.durations,
      },
      correct_reveal: null,
    });
    await ctx.db.patch(game._id, {
      phase: 'question_prep',
      q_kind: 'minigame',
      qkey,
      q_prep_deadline: now + 6000,
      q_opened_at: null,
      q_deadline: null,
      q_closed_deadline: null,
      q_duration_ms: chosen.durations.advanced * 1000,
      topic_picker_player_id: null,
      topic_pick_deadline: null,
      topic_pick_kind: null,
      updated_at: now,
    });
    return { ok: true, qkey, theme: chosen.type, kind: 'minigame' as const, chosen: validType };
  }

  // Normal quiz slot — constrained to the 6 topics selected for this round!
  const available = getAvailableRoundTopics(game);
  const validTheme = chosenKey && available.includes(chosenKey)
    ? chosenKey
    : available[Math.floor(Math.random() * available.length)];

  await assignRoundPlanSlot(ctx, game, game.q_index, validTheme);
  const nextUsed = Array.isArray(game.round_used_topics) ? [...game.round_used_topics] : [];
  if (!nextUsed.includes(validTheme)) nextUsed.push(validTheme);

  const qkey = game.qkey ?? `${game.stage}-${game.round}-${game.q_index}`;
  await upsertLiveQuestion(ctx, game._id, {
    qkey,
    kind: 'normal',
    theme: validTheme,
    variants: null,
    correct_reveal: null,
  });
  await ctx.db.patch(game._id, {
    phase: 'question_prep',
    q_kind: 'normal',
    qkey,
    q_prep_deadline: now + 5000,
    q_opened_at: null,
    q_deadline: null,
    q_closed_deadline: null,
    round_used_topics: nextUsed,
    topic_picker_player_id: null,
    topic_pick_deadline: null,
    topic_pick_kind: null,
    updated_at: now,
  });
  return { ok: true, qkey, theme: validTheme, kind: 'normal' as const, chosen: validTheme };
}

export const masterPrepare = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (!(game.phase === 'round_intro' || (game.phase === 'question_closed' && game.q_kind !== 'shot'))) {
      throw new ConvexError('Stato non valido per preparare il prossimo elemento');
    }
    const cfg = getGameConfig(game);
    const nextQ = game.q_index + 1;
    if (nextQ > cfg.slotsPerRound) {
      throw new ConvexError(`Tutti i ${cfg.slotsPerRound} turni della manche sono completati: calcola la classifica`);
    }

    const now = Date.now();
    // Inizio manche: se il mazzo di 6 argomenti della manche non è ancora stato scelto, apre `round_topic_pool`!
    if (game.phase === 'round_intro' && game.q_index === 0 && (game.round_topic_pool ?? []).length < 6) {
      const players = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
      const poolPickerId = determinePoolPicker(game, players);
      if (poolPickerId) {
        await ctx.db.patch(game._id, {
          phase: 'round_topic_pool',
          pool_picker_player_id: poolPickerId,
          pool_pick_deadline: now + 18000,
          round_topic_pool: [],
          round_used_topics: [],
          q_closed_deadline: null,
          updated_at: now,
        });
        return {
          ok: true,
          phase: 'round_topic_pool',
          qkey: '',
          theme: 'pool',
          kind: 'normal',
          picker_id: poolPickerId,
        };
      }
    }

    const isMg = cfg.includeMinigame && nextQ === cfg.quizzesPerRound + 1;
    const isFirstEverQuestion = game.stage === 1 && game.round === 1 && nextQ === 1;
    const pickerId = !isFirstEverQuestion ? (game.last_question_winner_id ?? null) : null;

    // Se c'è un vincitore della domanda precedente (priorità: corretto → livello → velocità),
    // apre la finestra di 7 secondi "topic_pick" al centro della pista tra i 6 argomenti della manche!
    if (pickerId) {
      const qkey = isMg ? `${game.stage}-${game.round}-mg` : `${game.stage}-${game.round}-${nextQ}`;
      await ctx.db.patch(game._id, {
        phase: 'topic_pick',
        q_kind: isMg ? 'minigame' : 'normal',
        q_index: nextQ,
        qkey,
        q_prep_deadline: null,
        q_opened_at: null,
        q_deadline: null,
        q_closed_deadline: null,
        topic_picker_player_id: pickerId,
        topic_pick_kind: isMg ? 'minigame' : 'normal',
        topic_pick_deadline: now + 7000,
        updated_at: now,
      });
      return {
        ok: true,
        phase: 'topic_pick',
        qkey,
        theme: isMg ? 'minigame' : 'pick',
        kind: isMg ? 'minigame' : 'normal',
        picker_id: pickerId,
      };
    }

    // Slot finale = Mini-Game casuale (se abilitato e nessun picker)!
    if (isMg) {
      const meta = await getCurrentMinigameMeta(ctx, game);
      if (!meta) throw new ConvexError('Piano mini-game mancante per questa manche');
      const qkey = `${game.stage}-${game.round}-mg`;
      await upsertLiveQuestion(ctx, game._id, {
        qkey,
        kind: 'minigame',
        theme: meta.type,
        variants: {
          minigame_id: meta.id,
          minigame_type: meta.type,
          title: meta.title,
          emoji: meta.emoji,
          durations: meta.durations,
        },
        correct_reveal: null,
      });
      await ctx.db.patch(game._id, {
        phase: 'question_prep',
        q_kind: 'minigame',
        q_index: nextQ,
        qkey,
        q_prep_deadline: now + 6000,
        q_opened_at: null,
        q_deadline: null,
        q_closed_deadline: null,
        q_duration_ms: meta.durations.advanced * 1000,
        topic_picker_player_id: null,
        topic_pick_deadline: null,
        topic_pick_kind: null,
        updated_at: now,
      });
      return { ok: true, qkey, theme: meta.type, kind: 'minigame' };
    }

    const qkey = `${game.stage}-${game.round}-${nextQ}`;
    const plan = await ctx.db
      .query('round_plan')
      .withIndex('by_game_slot', (q: any) =>
        q.eq('game_id', game._id).eq('stage', game.stage).eq('round', game.round).eq('q_index', nextQ),
      )
      .unique();
    if (!plan) throw new ConvexError('Piano domande mancante');

    await upsertLiveQuestion(ctx, game._id, {
      qkey,
      kind: 'normal',
      theme: plan.theme,
      variants: null,
      correct_reveal: null,
    });
    await ctx.db.patch(game._id, {
      phase: 'question_prep',
      q_kind: 'normal',
      q_index: nextQ,
      qkey,
      q_prep_deadline: now + 5000,
      q_opened_at: null,
      q_deadline: null,
      q_closed_deadline: null,
      topic_picker_player_id: null,
      topic_pick_deadline: null,
      topic_pick_kind: null,
      updated_at: now,
    });
    return { ok: true, qkey, theme: plan.theme, kind: 'normal' };
  },
});

export const chooseTopic = mutationGeneric({
  args: { p_token: v.string(), p_choice: v.string() },
  handler: async (ctx, { p_token, p_choice }) => {
    const player = await assertPlayer(ctx, p_token);
    const game = await ctx.db.get(player.game_id);
    if (!game) throw new ConvexError('Partita non trovata');
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (game.phase !== 'topic_pick') throw new ConvexError('La scelta argomento non è attiva');
    if (game.topic_picker_player_id !== player._id) {
      throw new ConvexError('Non hai la mano di gioco per scegliere l\'argomento');
    }
    const res = await finalizeTopicAndEnterPrep(ctx, game, p_choice);
    await logEvent(ctx, game._id, 'topic_chosen', {
      character_id: player.character_id,
      kind: res.kind,
      choice: res.chosen,
      random: false,
    });
    return res;
  },
});

export const masterResolveTopic = mutationGeneric({
  args: {
    p_master_token: v.string(),
    p_choice: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, { p_master_token, p_choice }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (game.phase !== 'topic_pick') return { ok: true, skipped: true };
    const res = await finalizeTopicAndEnterPrep(ctx, game, p_choice ?? null);
    await logEvent(ctx, game._id, 'topic_chosen', {
      character_id: null,
      kind: res.kind,
      choice: res.chosen,
      random: !p_choice,
    });
    return res;
  },
});

export const chooseLevel = mutationGeneric({
  args: { p_token: v.string(), p_level: v.string() },
  handler: async (ctx, { p_token, p_level }) => {
    const player = await assertPlayer(ctx, p_token);
    const game = await ctx.db.get(player.game_id);
    if (!game) throw new ConvexError('Partita non trovata');
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (game.phase !== 'question_prep' || game.q_kind === 'shot' || !game.qkey) {
      throw new ConvexError('La scelta della difficoltà non è aperta');
    }
    if (!['basic', 'medium', 'advanced'].includes(p_level)) throw new ConvexError('Livello non valido');

    const eff = (game.stage === 6 ? 'advanced' : p_level) as 'basic' | 'medium' | 'advanced';
    const existing = await ctx.db
      .query('question_choices')
      .withIndex('by_player_qkey', (q: any) => q.eq('game_id', game._id).eq('player_id', player._id).eq('qkey', game.qkey!))
      .unique();
    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, { level: eff, chosen_at: now });
    } else {
      await ctx.db.insert('question_choices', {
        game_id: game._id,
        player_id: player._id,
        qkey: game.qkey,
        level: eff,
        chosen_at: now,
      });
    }
    await ctx.db.patch(player._id, { chosen_level_qkey: game.qkey, last_seen: now });
    return { ok: true, level: eff };
  },
});

export const masterGo = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (game.phase !== 'question_prep' || game.q_kind === 'shot' || !game.qkey) {
      throw new ConvexError('Prepara prima la domanda o il mini-game');
    }
    const now = Date.now();
    if (game.q_kind === 'minigame') {
      const meta = await getCurrentMinigameMeta(ctx, game);
      if (!meta) throw new ConvexError('Mini-game mancante');
      // Fase tutorial sincronizzata (9 s): NON avvia ancora il cronometro del mini-game!
      await ctx.db.patch(game._id, {
        phase: 'minigame_tutorial',
        minigame_tutorial_deadline: now + 9000,
        q_opened_at: null,
        q_deadline: null,
        updated_at: now,
      });
      return { ok: true, duration_sec: 9, kind: 'minigame_tutorial' };
    }

    const built = await buildNormalVariants(ctx, game._id, game.stage, game.round, game.q_index);
    const baseSec = getGameConfig(game).roundTimeSec;
    const boostIds: string[] = Array.isArray(game.boost_player_ids) && game.boost_player_ids.length > 0
      ? game.boost_player_ids
      : game.boost_player_id
        ? [game.boost_player_id]
        : [];
    const hasBoost =
      game.boost_round_key === roundKey(game.stage, game.round) && boostIds.length > 0;
    const durationSec = hasBoost ? baseSec + 5 : baseSec;

    await upsertLiveQuestion(ctx, game._id, {
      qkey: game.qkey,
      kind: 'normal',
      theme: built.theme,
      variants: built.variants,
      correct_reveal: null,
    });
    await ctx.db.patch(game._id, {
      phase: 'question_live',
      q_opened_at: now,
      q_deadline: now + durationSec * 1000,
      q_duration_ms: durationSec * 1000,
      updated_at: now,
    });
    return { ok: true, duration_sec: durationSec, kind: 'normal' };
  },
});

export const masterStartMinigame = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.phase === 'question_live' && game.q_kind === 'minigame') {
      return { ok: true, already_live: true };
    }
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (game.phase !== 'minigame_tutorial' || game.q_kind !== 'minigame' || !game.qkey) {
      throw new ConvexError('Nessun tutorial mini-game attivo');
    }
    const meta = await getCurrentMinigameMeta(ctx, game);
    if (!meta) throw new ConvexError('Mini-game mancante');
    const choices = await ctx.db
      .query('question_choices')
      .withIndex('by_game_qkey', (q: any) => q.eq('game_id', game._id).eq('qkey', game.qkey!))
      .collect();
    const maxChosen =
      game.stage === 6
        ? meta.durations.advanced
        : choices.reduce(
            (acc: number, c: Doc<'question_choices'>) =>
              Math.max(acc, meta.durations[c.level as 'basic' | 'medium' | 'advanced'] ?? meta.durations.basic),
            meta.durations.basic,
          );
    const durationSec = Math.max(30, maxChosen);
    const now = Date.now();
    await ctx.db.patch(game._id, {
      phase: 'question_live',
      minigame_tutorial_deadline: null,
      q_opened_at: now,
      q_deadline: now + durationSec * 1000,
      q_duration_ms: durationSec * 1000,
      updated_at: now,
    });
    return { ok: true, duration_sec: durationSec, kind: 'minigame' };
  },
});

export const submitMinigame = mutationGeneric({
  args: { p_token: v.string(), p_solved: v.boolean() },
  handler: async (ctx, { p_token, p_solved }) => {
    const player = await assertPlayer(ctx, p_token);
    const game = await ctx.db.get(player.game_id);
    if (!game) throw new ConvexError('Partita non trovata');
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (game.phase !== 'question_live' || game.q_kind !== 'minigame' || !game.qkey || game.q_opened_at === null) {
      throw new ConvexError('Tempo scaduto o mini-game non attivo');
    }
    const dup = await ctx.db
      .query('answers')
      .withIndex('by_player_qkey', (q: any) => q.eq('game_id', game._id).eq('player_id', player._id).eq('qkey', game.qkey!))
      .unique();
    if (dup) throw new ConvexError('Hai già concluso questo mini-game');

    const ch = await ctx.db
      .query('question_choices')
      .withIndex('by_player_qkey', (q: any) => q.eq('game_id', game._id).eq('player_id', player._id).eq('qkey', game.qkey!))
      .unique();
    const level = (game.stage === 6 ? 'advanced' : ch?.level ?? 'basic') as 'basic' | 'medium' | 'advanced';
    const meta = await getCurrentMinigameMeta(ctx, game);
    const allowed = allowedMsFor(game, player._id, level, meta?.durations ?? null);
    const now = Date.now();
    const rawElapsed = Math.max(0, Math.floor(now - game.q_opened_at));
    if (rawElapsed > allowed + 2000) {
      throw new ConvexError('Tempo scaduto');
    }
    const elapsedMs = Math.min(rawElapsed, allowed);
    const minidoni = p_solved ? levelPoints(level) : 0;

    await ctx.db.insert('answers', {
      game_id: game._id,
      player_id: player._id,
      stage: game.stage,
      round: game.round,
      qkey: game.qkey,
      level,
      choice: p_solved ? 1 : 0,
      correct: p_solved,
      elapsed_ms: elapsedMs,
      minidoni,
      premio_awarded: 0,
      mana_awarded: 0,
      speed_rank: null,
      answered_at: now,
    });
    await ctx.db.patch(player._id, {
      answered_qkey: game.qkey,
      last_seen: now,
    });
    return { ok: true, level, elapsed_ms: elapsedMs, solved: p_solved };
  },
});

export const submitAnswer = mutationGeneric({
  args: { p_token: v.string(), p_choice: v.number() },
  handler: async (ctx, { p_token, p_choice }) => {
    const player = await assertPlayer(ctx, p_token);
    const game = await ctx.db.get(player.game_id);
    if (!game) throw new ConvexError('Partita non trovata');
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (game.phase !== 'question_live' || !game.qkey || game.q_opened_at === null) {
      throw new ConvexError('Tempo scaduto o domanda non attiva');
    }
    if (!Number.isInteger(p_choice) || p_choice < 0 || p_choice > 3) {
      throw new ConvexError('Scelta non valida');
    }
    const dup = await ctx.db
      .query('answers')
      .withIndex('by_player_qkey', (q: any) => q.eq('game_id', game._id).eq('player_id', player._id).eq('qkey', game.qkey!))
      .unique();
    if (dup) throw new ConvexError('Hai già risposto a questa domanda');

    const now = Date.now();
    const allowed = allowedMsFor(game, player._id);
    const rawElapsed = Math.max(0, Math.floor(now - game.q_opened_at));
    if (rawElapsed > allowed + 1500) {
      throw new ConvexError('Tempo scaduto');
    }
    const elapsedMs = Math.min(rawElapsed, allowed);

    let level: 'basic' | 'medium' | 'advanced' | 'extreme' = 'basic';
    let isCorrect = false;
    let minidoni = 0;

    if (game.q_kind === 'shot') {
      const ev = game.current_power_event_id ? await ctx.db.get(game.current_power_event_id as Id<'power_events'>) : null;
      if (ev && ev.caster_id === player._id) {
        throw new ConvexError('Non devi rispondere al tuo quiz single-shot');
      }
      const shot = await ctx.db
        .query('used_shots')
        .withIndex('by_game_qkey', (q: any) => q.eq('game_id', game._id).eq('qkey', game.qkey!))
        .unique();
      if (!shot) throw new ConvexError('Single-shot non trovato');
      const sq = QUIZ_BY_ID[shot.question_id];
      const corrIdx = mappedCorrect(sq.correct, shot.opt_order);
      level = 'extreme';
      isCorrect = p_choice === corrIdx;
      minidoni = 0;
    } else {
      if (game.stage === 6) {
        level = 'advanced';
      } else {
        const ch = await ctx.db
          .query('question_choices')
          .withIndex('by_player_qkey', (q: any) => q.eq('game_id', game._id).eq('player_id', player._id).eq('qkey', game.qkey!))
          .unique();
        level = ch?.level ?? 'basic';
      }
      const plan = await ctx.db
        .query('round_plan')
        .withIndex('by_game_slot', (q: any) =>
          q.eq('game_id', game._id).eq('stage', game.stage).eq('round', game.round).eq('q_index', game.q_index),
        )
        .unique();
      if (!plan) throw new ConvexError('Piano domande mancante');
      const qid = level === 'basic' ? plan.q_basic : level === 'medium' ? plan.q_medium : plan.q_advanced;
      const order = level === 'basic' ? plan.opt_order_basic : level === 'medium' ? plan.opt_order_medium : plan.opt_order_advanced;
      const qobj = QUIZ_BY_ID[qid];
      const corrIdx = mappedCorrect(qobj.correct, order);
      isCorrect = p_choice === corrIdx;
      minidoni = isCorrect ? levelPoints(level) : 0;
    }

    await ctx.db.insert('answers', {
      game_id: game._id,
      player_id: player._id,
      stage: game.stage,
      round: game.round,
      qkey: game.qkey,
      level,
      choice: p_choice,
      correct: isCorrect,
      elapsed_ms: elapsedMs,
      minidoni,
      premio_awarded: 0,
      mana_awarded: 0,
      speed_rank: null,
      answered_at: now,
    });
    await ctx.db.patch(player._id, {
      answered_qkey: game.qkey,
      last_seen: now,
    });

    // FIX A1: NON restituire correct/correct_index/minidoni finché la domanda è ancora aperta!
    return { ok: true, level, elapsed_ms: elapsedMs };
  },
});

export const masterClose = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.phase !== 'question_live' || game.q_kind === 'shot' || !game.qkey) {
      throw new ConvexError('Nessun quiz o mini-game attivo da chiudere');
    }
    // Se il Master chiude esplicitamente durante una pausa, sblocca automaticamente la pausa e chiude pulito
    if (game.paused) {
      await ctx.db.patch(game._id, { paused: false, paused_at: null, updated_at: Date.now() });
    }

    const mgMeta = game.q_kind === 'minigame' ? await getCurrentMinigameMeta(ctx, game) : null;
    const players = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    const now = Date.now();
    for (const p of players) {
      const existing = await ctx.db
        .query('answers')
        .withIndex('by_player_qkey', (q: any) => q.eq('game_id', game._id).eq('player_id', p._id).eq('qkey', game.qkey!))
        .unique();
      if (!existing) {
        let lvl: 'basic' | 'medium' | 'advanced' = 'basic';
        if (game.stage === 6) {
          lvl = 'advanced';
        } else {
          const ch = await ctx.db
            .query('question_choices')
            .withIndex('by_player_qkey', (q: any) => q.eq('game_id', game._id).eq('player_id', p._id).eq('qkey', game.qkey!))
            .unique();
          lvl = ch?.level ?? 'basic';
        }
        await ctx.db.insert('answers', {
          game_id: game._id,
          player_id: p._id,
          stage: game.stage,
          round: game.round,
          qkey: game.qkey,
          level: lvl,
          choice: null,
          correct: false,
          elapsed_ms: allowedMsFor(game, p._id, lvl, mgMeta?.durations ?? null),
          minidoni: 0,
          premio_awarded: 0,
          mana_awarded: 0,
          speed_rank: null,
          answered_at: now,
        });
      }
    }

    // === v5.0 CALCOLO PUNTI MERITOCRATICO (solo risposte corrette!) ===
    const cfg = getGameConfig(game);
    const mult = game.stage === 6 ? 2 : 1;
    const closedAnswers = await ctx.db
      .query('answers')
      .withIndex('by_game_qkey', (q: any) => q.eq('game_id', game._id).eq('qkey', game.qkey!))
      .collect();
    const playerById = new Map<string, Doc<'players'>>();
    for (const p of players) playerById.set(p._id as string, p);

    // 1) Classifica velocità tra le SOLE risposte corrette
    const correctBySpeed = closedAnswers
      .filter((a: Doc<'answers'>) => a.correct)
      .sort((a: Doc<'answers'>, b: Doc<'answers'>) => a.elapsed_ms - b.elapsed_ms || a.answered_at - b.answered_at);

    const effectiveN = Math.max(2, players.length);
    const isCustomMode = Boolean(game.custom_mode);
    for (let i = 0; i < correctBySpeed.length; i++) {
      const a = correctBySpeed[i];
      const spdRank = i + 1;
      const premioAwarded = (basePremioForLevel(a.level) + speedBonusPremio(spdRank, effectiveN, isCustomMode)) * mult;
      const manaAwarded = manaForSpeedRank(spdRank, effectiveN, isCustomMode);
      const pl = playerById.get(a.player_id as string);
      const grBefore = pl ? (pl.gift_reverse ?? 0) : 0;
      const streakBefore = pl ? (pl.gr_streak ?? 0) : 0;
      await ctx.db.patch(a._id, {
        minidoni: premioAwarded,
        premio_awarded: premioAwarded,
        mana_awarded: manaAwarded,
        speed_rank: spdRank,
        gr_before: grBefore,
        gr_streak_before: streakBefore,
      });
      if (pl) {
        const rawGr = Math.min(300, grBefore + cfg.grStepPct);
        const mod = rawGr % 100;
        const nextGr = mod >= 99 ? Math.min(300, rawGr + (100 - mod)) : rawGr;
        await ctx.db.patch(pl._id, {
          premio: pl.premio + premioAwarded,
          mana: pl.mana + manaAwarded,
          gift_reverse: nextGr,
          gr_streak: streakBefore + 1,
        });
      }
    }

    // 2) Risposte errate / scadute: 0 PREMIO, 0 MANA, azzera SOLO il segmento GIFT REVERSE in corso!
    for (const a of closedAnswers) {
      if (a.correct) continue;
      const pl = playerById.get(a.player_id as string);
      const grBefore = pl ? (pl.gift_reverse ?? 0) : 0;
      const streakBefore = pl ? (pl.gr_streak ?? 0) : 0;
      await ctx.db.patch(a._id, {
        minidoni: 0,
        premio_awarded: 0,
        mana_awarded: 0,
        speed_rank: null,
        gr_before: grBefore,
        gr_streak_before: streakBefore,
      });
      if (pl) {
        const preservedSegments = Math.floor(grBefore / 100) * 100;
        await ctx.db.patch(pl._id, {
          gift_reverse: preservedSegments,
          gr_streak: 0,
        });
      }
    }

    // 3) Vincitore del turno per scelta argomento successivo:
    //    priorità: Corretto → Livello difficoltà (ADV > MED > BAS) → Velocità!
    const winnerSorted = [...correctBySpeed].sort(
      (a: Doc<'answers'>, b: Doc<'answers'>) =>
        levelWeight(b.level) - levelWeight(a.level) || a.elapsed_ms - b.elapsed_ms || a.answered_at - b.answered_at,
    );
    const winnerPlayerId = winnerSorted[0]?.player_id ?? game.last_question_winner_id ?? null;

    if (game.q_kind === 'minigame') {
      await recomputeRoundStats(ctx, game._id, game.stage, game.round);
      await ctx.db.patch(game._id, {
        phase: 'question_closed',
        q_closed_deadline: now + 7000,
        last_question_winner_id: winnerPlayerId,
        updated_at: now,
      });
      return { ok: true, correct_reveal: {}, winner_player_id: winnerPlayerId };
    }

    const built = await buildNormalVariants(ctx, game._id, game.stage, game.round, game.q_index);
    await upsertLiveQuestion(ctx, game._id, {
      qkey: game.qkey,
      kind: 'normal',
      theme: built.theme,
      variants: built.variants,
      correct_reveal: built.correct,
    });
    await recomputeRoundStats(ctx, game._id, game.stage, game.round);
    await ctx.db.patch(game._id, {
      phase: 'question_closed',
      q_closed_deadline: now + 7000,
      last_question_winner_id: winnerPlayerId,
      updated_at: now,
    });
    return { ok: true, correct_reveal: built.correct, winner_player_id: winnerPlayerId };
  },
});

export const masterRedoQuestion = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (
      game.q_kind === 'shot' ||
      !game.qkey ||
      !['question_prep', 'question_live', 'question_closed'].includes(game.phase)
    ) {
      throw new ConvexError('Puoi ripetere solo il turno corrente');
    }

    const oldAnswers = await ctx.db
      .query('answers')
      .withIndex('by_game_qkey', (q: any) => q.eq('game_id', game._id).eq('qkey', game.qkey!))
      .collect();
    const refundPremio = new Map<string, number>();
    const refundMana = new Map<string, number>();
    const restoreGr = new Map<string, number>();
    const restoreStreak = new Map<string, number>();
    for (const a of oldAnswers) {
      const pa = a.premio_awarded ?? 0;
      const ma = a.mana_awarded ?? 0;
      if (pa > 0) refundPremio.set(a.player_id as string, (refundPremio.get(a.player_id as string) ?? 0) + pa);
      if (ma > 0) refundMana.set(a.player_id as string, (refundMana.get(a.player_id as string) ?? 0) + ma);
      if (a.gr_before !== undefined) {
        restoreGr.set(a.player_id as string, a.gr_before);
        restoreStreak.set(a.player_id as string, a.gr_streak_before ?? 0);
      }
      await ctx.db.delete(a._id);
    }

    const oldChoices = await ctx.db
      .query('question_choices')
      .withIndex('by_game_qkey', (q: any) => q.eq('game_id', game._id).eq('qkey', game.qkey!))
      .collect();
    for (const c of oldChoices) await ctx.db.delete(c._id);

    const players = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    for (const p of players) {
      const patch: Partial<Doc<'players'>> = {};
      if (p.answered_qkey === game.qkey) patch.answered_qkey = null;
      if (p.chosen_level_qkey === game.qkey) patch.chosen_level_qkey = null;
      const rp = refundPremio.get(p._id as string) ?? 0;
      const rm = refundMana.get(p._id as string) ?? 0;
      if (rp > 0) patch.premio = Math.max(0, p.premio - rp);
      if (rm > 0) patch.mana = Math.max(0, p.mana - rm);
      if (restoreGr.has(p._id as string)) {
        patch.gift_reverse = restoreGr.get(p._id as string);
        patch.gr_streak = restoreStreak.get(p._id as string) ?? 0;
      }
      if (Object.keys(patch).length > 0) await ctx.db.patch(p._id, patch);
    }

    await recomputeRoundStats(ctx, game._id, game.stage, game.round);
    const liveQ = await ctx.db.query('live_question').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).unique();
    if (liveQ) {
      await ctx.db.patch(liveQ._id, { variants: null, correct_reveal: null, updated_at: Date.now() });
    }
    const now = Date.now();
    await ctx.db.patch(game._id, {
      phase: 'question_prep',
      q_prep_deadline: now + 5000,
      q_opened_at: null,
      q_deadline: null,
      q_closed_deadline: null,
      updated_at: now,
    });
    await logEvent(ctx, game._id, 'question_redo', { qkey: game.qkey });
    return { ok: true, qkey: game.qkey };
  },
});

// ===================== FINE MANCHE & PATHOS =====================

export const masterFinishRound = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    const cfg = getGameConfig(game);
    if (game.phase !== 'question_closed' || game.q_kind === 'shot' || game.q_index !== cfg.slotsPerRound) {
      throw new ConvexError(`La manche non è pronta per il calcolo finale (servono ${cfg.slotsPerRound} turni chiusi)`);
    }

    await recomputeRoundStats(ctx, game._id, game.stage, game.round);
    const stats = await ctx.db
      .query('round_stats')
      .withIndex('by_game_round', (q: any) => q.eq('game_id', game._id).eq('stage', game.stage).eq('round', game.round))
      .collect();
    if (stats.some((s) => s.rank !== null)) {
      throw new ConvexError('Classifica di questa manche già calcolata');
    }

    const mult = game.stage === 6 ? 2 : 1;
    const withTie = await Promise.all(
      stats.map(async (s) => ({
        s,
        tie: await stableHash(`${game._id}-${game.stage}-${game.round}-${s.player_id}`),
        spdTie: await stableHash(`${game._id}-spd-${game.stage}-${game.round}-${s.player_id}`),
      })),
    );

    // v5.0: i punti PREMIO e MANA sono già stati accreditati a ogni risposta corretta!
    // Qui calcoliamo l'ordine finale della manche senza sommare due volte punti fissi.
    withTie.sort(
      (a, b) =>
        b.s.premio_gain - a.s.premio_gain ||
        (b.s.correct_count ?? 0) - (a.s.correct_count ?? 0) ||
        a.s.total_ms - b.s.total_ms ||
        a.tie.localeCompare(b.tie),
    );

    const correctOnly = withTie.filter((x) => (x.s.correct_count ?? 0) > 0);
    const bySpeed = [...correctOnly].sort(
      (a, b) => a.s.total_ms - b.s.total_ms || b.s.premio_gain - a.s.premio_gain || a.spdTie.localeCompare(b.spdTie),
    );
    const speedRankMap = new Map<string, number>();
    bySpeed.forEach((item, idx) => speedRankMap.set(item.s.player_id, idx + 1));

    for (let i = 0; i < withTie.length; i++) {
      const rank = i + 1;
      const st = withTie[i].s;
      const spdRank = speedRankMap.get(st.player_id) ?? null;
      await ctx.db.patch(st._id, {
        rank,
        speed_rank: spdRank,
      });
    }

    await ctx.db.patch(game._id, {
      phase: 'round_results',
      q_closed_deadline: null,
      reveal_kind: 'round',
      reveal_step: 0,
      revealed_player_ids: [],
      completed_rounds: game.completed_rounds + 1,
      updated_at: Date.now(),
    });
    await logEvent(ctx, game._id, 'round_finished', {
      stage: game.stage,
      round: game.round,
      multiplier: mult,
    });
    return { ok: true, multiplier: mult };
  },
});

export const masterSetRevealOrder = mutationGeneric({
  args: {
    p_master_token: v.string(),
    p_order: v.union(v.literal('bottom_up'), v.literal('top_down')),
  },
  handler: async (ctx, { p_master_token, p_order }) => {
    const game = await assertMaster(ctx, p_master_token);
    await ctx.db.patch(game._id, { reveal_order: p_order, updated_at: Date.now() });
    return { ok: true, reveal_order: p_order };
  },
});

export const masterRevealNext = mutationGeneric({
  args: {
    p_master_token: v.string(),
    p_player_id: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, { p_master_token, p_player_id }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (!['round_results', 'overall_reveal', 'final_ceremony'].includes(game.phase)) {
      throw new ConvexError('Nessuna classifica da annunciare');
    }
    const players = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    const kind = game.reveal_kind ?? (game.phase === 'final_ceremony' ? 'final' : game.phase === 'overall_reveal' ? 'overall' : 'round');

    let orderedIds: string[];
    if (kind === 'round') {
      const stats = await ctx.db
        .query('round_stats')
        .withIndex('by_game_round', (q: any) => q.eq('game_id', game._id).eq('stage', game.stage).eq('round', game.round))
        .collect();
      const rankMap = new Map<string, number>();
      for (const s of stats) rankMap.set(s.player_id as string, s.rank ?? 99);
      orderedIds = [...players]
        .sort((a, b) => (rankMap.get(a._id as string) ?? 99) - (rankMap.get(b._id as string) ?? 99))
        .map((p) => p._id as string);
    } else {
      orderedIds = [...players]
        .sort((a, b) => b.premio - a.premio || b.mana - a.mana)
        .map((p) => p._id as string);
    }

    const validSet = new Set(orderedIds);
    const already = ((game.revealed_player_ids ?? []) as string[]).filter((id: string) => validSet.has(id));
    const alreadySet = new Set(already);

    let chosen: string | null = null;
    if (p_player_id && validSet.has(p_player_id) && !alreadySet.has(p_player_id)) {
      chosen = p_player_id;
    } else {
      const order = game.reveal_order ?? 'bottom_up';
      const seq = order === 'top_down' ? orderedIds : [...orderedIds].reverse();
      chosen = seq.find((id) => !alreadySet.has(id)) ?? null;
    }

    const nextList = chosen ? [...already, chosen] : already;
    await ctx.db.patch(game._id, {
      revealed_player_ids: nextList,
      reveal_step: nextList.length,
      updated_at: Date.now(),
    });
    if (chosen && chosen === orderedIds[0]) {
      await logEvent(ctx, game._id, 'reveal_winner', { kind });
    }
    return { ok: true, reveal_step: nextList.length, total: orderedIds.length, revealed_id: chosen };
  },
});

// FIX A2: salva/ripristina lo stato precedente evitando salto manche o deadlock coda poteri
export const masterShowOverall = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (!['round_intro', 'round_results', 'mana_window', 'overall_reveal'].includes(game.phase)) {
      throw new ConvexError('Impossibile aprire la classifica generale in questa fase');
    }
    if (game.phase !== 'overall_reveal') {
      await ctx.db.patch(game._id, {
        prev_phase: game.phase,
        prev_reveal_kind: game.reveal_kind,
        prev_reveal_step: game.reveal_step,
        prev_revealed_player_ids: game.revealed_player_ids ?? [],
        phase: 'overall_reveal',
        reveal_kind: 'overall',
        reveal_step: 0,
        revealed_player_ids: [],
        updated_at: Date.now(),
      });
    } else {
      await ctx.db.patch(game._id, { reveal_step: 0, revealed_player_ids: [], updated_at: Date.now() });
    }
    await logEvent(ctx, game._id, 'overall_opened', { stage: game.stage, round: game.round });
    return { ok: true };
  },
});

export const masterCloseOverall = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.phase !== 'overall_reveal') throw new ConvexError('Classifica generale non aperta');
    const restorePhase = (game.prev_phase ?? 'round_results') as Doc<'games'>['phase'];
    await ctx.db.patch(game._id, {
      phase: restorePhase,
      reveal_kind: game.prev_reveal_kind,
      reveal_step: game.prev_reveal_step ?? 0,
      revealed_player_ids: game.prev_revealed_player_ids ?? [],
      prev_phase: null,
      prev_reveal_kind: null,
      prev_reveal_step: null,
      prev_revealed_player_ids: [],
      updated_at: Date.now(),
    });
    return { ok: true, phase: restorePhase };
  },
});

// ===================== FINESTRA MANA & 7 POTERI =====================

export const masterSetManaThreshold = mutationGeneric({
  args: { p_master_token: v.string(), p_threshold: v.number() },
  handler: async (ctx, { p_master_token, p_threshold }) => {
    const game = await assertMaster(ctx, p_master_token);
    const val = Math.max(6, Math.min(25, Math.floor(p_threshold)));
    await ctx.db.patch(game._id, { mana_threshold: val, updated_at: Date.now() });
    await logEvent(ctx, game._id, 'mana_threshold_changed', { mana_threshold: val });
    return { ok: true, mana_threshold: val };
  },
});

// ===================== GIFT REVERSE =====================

export const masterSetGiftReverseThreshold = mutationGeneric({
  args: { p_master_token: v.string(), p_threshold: v.number() },
  handler: async (ctx, { p_master_token, p_threshold }) => {
    const game = await assertMaster(ctx, p_master_token);
    const t1 = Math.max(2, Math.min(30, Math.floor(p_threshold)));
    const t2 = Math.max(t1 + 1, Math.min(35, Math.floor(game.gift_reverse_t2 ?? 8)));
    const t3 = Math.max(t2 + 1, Math.min(40, Math.floor(game.gift_reverse_t3 ?? 12)));
    await ctx.db.patch(game._id, {
      gift_reverse_threshold: t1,
      gift_reverse_t2: t2,
      gift_reverse_t3: t3,
      updated_at: Date.now(),
    });
    await logEvent(ctx, game._id, 'gift_reverse_threshold_changed', { gift_reverse_threshold: t1, t2, t3 });
    return { ok: true, gift_reverse_threshold: t1, gift_reverse_t2: t2, gift_reverse_t3: t3 };
  },
});

export const masterSetGiftReverseThresholds = mutationGeneric({
  args: {
    p_master_token: v.string(),
    p_t1: v.number(),
    p_t2: v.number(),
    p_t3: v.number(),
  },
  handler: async (ctx, { p_master_token, p_t1, p_t2, p_t3 }) => {
    const game = await assertMaster(ctx, p_master_token);
    const t1 = Math.max(2, Math.min(30, Math.floor(p_t1)));
    const t2 = Math.max(t1 + 1, Math.min(35, Math.floor(p_t2)));
    const t3 = Math.max(t2 + 1, Math.min(40, Math.floor(p_t3)));
    await ctx.db.patch(game._id, {
      gift_reverse_threshold: t1,
      gift_reverse_t2: t2,
      gift_reverse_t3: t3,
      updated_at: Date.now(),
    });
    await logEvent(ctx, game._id, 'gift_reverse_threshold_changed', { gift_reverse_threshold: t1, t2, t3 });
    return { ok: true, t1, t2, t3 };
  },
});

export const launchGiftReverse = mutationGeneric({
  args: { p_token: v.string() },
  handler: async (ctx, { p_token }) => {
    const player = await assertPlayer(ctx, p_token);
    const game = await ctx.db.get(player.game_id);
    if (!game) throw new ConvexError('Partita non trovata');
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (['lobby', 'opening_countdown', 'opening_live', 'opening_ceremony', 'round_topic_pool', 'minigame_tutorial', 'power_playing', 'gauntlet_setup', 'gauntlet_tutorial', 'gauntlet_live', 'gauntlet_results', 'finished', 'gift_reverse'].includes(game.phase)) {
      throw new ConvexError('GIFT REVERSE non attivabile in questa fase');
    }
    const val = player.gift_reverse ?? 0;
    const tier = Math.min(3, Math.floor(val / 100));
    if (tier < 1) {
      throw new ConvexError('Completa almeno il Livello 1 (100%) della barra GIFT REVERSE!');
    }

    const now = Date.now();
    const returnPhase = game.phase;
    await ctx.db.patch(game._id, {
      phase: 'gift_reverse',
      gift_reverse_return_phase: returnPhase,
      gift_reverse_caster_id: player._id,
      gift_reverse_started_at: now,
      gift_reverse_tier: tier,
      gift_reverse_targets: [],
      gift_reverse_resource: null,
      gift_reverse_stolen: null,
      updated_at: now,
    });

    // v5.0: azzera SOLO la barra GIFT REVERSE di chi lo lancia (mai quella degli altri!)
    await ctx.db.patch(player._id, { gift_reverse: 0, gr_streak: 0 });

    await logEvent(ctx, game._id, 'gift_reverse_launched', {
      caster_id: player._id,
      character_id: player.character_id,
      return_phase: returnPhase,
      tier,
    });
    return { ok: true, return_phase: returnPhase, tier };
  },
});

export const confirmGiftReverseTargets = mutationGeneric({
  args: {
    p_token: v.string(),
    p_targets: v.array(v.string()),
    p_resource: v.optional(v.union(v.literal('premio'), v.literal('mana'))),
  },
  handler: async (ctx, { p_token, p_targets, p_resource }) => {
    const player = await assertPlayer(ctx, p_token);
    const game = await ctx.db.get(player.game_id);
    if (!game) throw new ConvexError('Partita non trovata');
    if (game.phase !== 'gift_reverse') throw new ConvexError('Nessun GIFT REVERSE attivo');
    if (game.gift_reverse_caster_id !== player._id) {
      throw new ConvexError('Solo chi ha lanciato il GIFT REVERSE può scegliere bersaglio e risorsa');
    }
    if ((game.gift_reverse_targets ?? []).length > 0) {
      throw new ConvexError('Bersaglio dello scambio già confermato');
    }

    const allPlayers = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    const opponents = allPlayers.filter((p: Doc<'players'>) => p._id !== player._id);
    const targetId = p_targets[0];
    const target = opponents.find((o: Doc<'players'>) => o._id === targetId);
    if (p_targets.length !== 1 || !target) {
      throw new ConvexError('Devi scegliere esattamente 1 avversario valido');
    }

    const resource: 'premio' | 'mana' = p_resource === 'mana' ? 'mana' : 'premio';
    const tier = Math.max(1, Math.min(3, Math.floor(game.gift_reverse_tier ?? 1)));
    const maxAmt = giftReverseMaxSteal(tier, resource);

    let stolen = 0;
    if (resource === 'premio') {
      stolen = Math.min(target.premio, maxAmt);
      await ctx.db.patch(target._id, { premio: target.premio - stolen });
      await ctx.db.patch(player._id, { premio: player.premio + stolen });
    } else {
      stolen = Math.min(target.mana, maxAmt);
      await ctx.db.patch(target._id, { mana: target.mana - stolen });
      await ctx.db.patch(player._id, { mana: player.mana + stolen });
    }

    await ctx.db.patch(game._id, {
      gift_reverse_targets: [target._id],
      gift_reverse_resource: resource,
      gift_reverse_stolen: stolen,
      updated_at: Date.now(),
    });
    await logEvent(ctx, game._id, 'gift_reverse_targets_chosen', {
      caster_character: player.character_id,
      target_characters: [target.character_id],
      tier,
      resource,
      stolen,
    });
    return { ok: true, tier, targets: [target._id], resource, stolen };
  },
});

export const masterResumeGiftReverse = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.phase !== 'gift_reverse') {
      throw new ConvexError('Nessun GIFT REVERSE in corso');
    }
    const now = Date.now();
    const frozenMs = Math.max(0, now - (game.gift_reverse_started_at ?? now));
    const returnPhase = (game.gift_reverse_return_phase ?? 'round_intro') as Doc<'games'>['phase'];

    await ctx.db.patch(game._id, {
      phase: returnPhase,
      q_prep_deadline:
        returnPhase === 'question_prep' && game.q_prep_deadline ? game.q_prep_deadline + frozenMs : game.q_prep_deadline,
      q_opened_at:
        returnPhase === 'question_live' && game.q_opened_at ? game.q_opened_at + frozenMs : game.q_opened_at,
      q_deadline:
        returnPhase === 'question_live' && game.q_deadline ? game.q_deadline + frozenMs : game.q_deadline,
      q_closed_deadline:
        returnPhase === 'question_closed' && game.q_closed_deadline
          ? game.q_closed_deadline + frozenMs
          : game.q_closed_deadline,
      pool_pick_deadline:
        returnPhase === 'round_topic_pool' && game.pool_pick_deadline
          ? game.pool_pick_deadline + frozenMs
          : game.pool_pick_deadline,
      minigame_tutorial_deadline:
        returnPhase === 'minigame_tutorial' && game.minigame_tutorial_deadline
          ? game.minigame_tutorial_deadline + frozenMs
          : game.minigame_tutorial_deadline,
      topic_pick_deadline:
        returnPhase === 'topic_pick' && game.topic_pick_deadline ? game.topic_pick_deadline + frozenMs : game.topic_pick_deadline,
      mana_window_until:
        returnPhase === 'mana_window' && game.mana_window_until ? game.mana_window_until + frozenMs : game.mana_window_until,
      gift_reverse_caster_id: null,
      gift_reverse_started_at: null,
      gift_reverse_return_phase: null,
      gift_reverse_tier: null,
      gift_reverse_targets: [],
      gift_reverse_resource: null,
      gift_reverse_stolen: null,
      updated_at: now,
    });
    await logEvent(ctx, game._id, 'gift_reverse_resumed', { return_phase: returnPhase, frozen_ms: frozenMs });
    return { ok: true, phase: returnPhase, frozen_ms: frozenMs };
  },
});

export const masterOpenMana = mutationGeneric({
  args: { p_master_token: v.string(), p_seconds: v.optional(v.number()) },
  handler: async (ctx, { p_master_token, p_seconds }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (game.stage >= 6) throw new ConvexError('Nessuna finestra MANA dopo la Tappa Finale');
    if (!['round_results', 'overall_reveal'].includes(game.phase)) {
      throw new ConvexError('La finestra MANA si apre dopo la classifica della manche');
    }
    const rkey = roundKey(game.stage, game.round);
    const stats = await ctx.db
      .query('round_stats')
      .withIndex('by_game_round', (q: any) => q.eq('game_id', game._id).eq('stage', game.stage).eq('round', game.round))
      .collect();
    if (!stats.some((s) => s.rank !== null)) {
      throw new ConvexError('Calcola prima la classifica di manche');
    }
    if (game.last_mana_round_key === rkey) {
      throw new ConvexError('Finestra MANA già aperta per questa manche');
    }

    const secs = Math.max(15, Math.min(300, p_seconds ?? 60));
    const now = Date.now();
    await ctx.db.patch(game._id, {
      phase: 'mana_window',
      mana_window_seq: game.mana_window_seq + 1,
      mana_window_until: now + secs * 1000,
      last_mana_round_key: rkey,
      prev_phase: null,
      prev_reveal_kind: null,
      prev_reveal_step: null,
      updated_at: now,
    });
    await logEvent(ctx, game._id, 'mana_window_opened', { seconds: secs });
    return { ok: true, seconds: secs };
  },
});

const FREE_MANA_PHASES = new Set<string>(['round_intro', 'round_results', 'overall_reveal', 'mana_window']);

async function executePowerEvent(
  ctx: MCtx,
  game: Doc<'games'>,
  ev: Doc<'power_events'>,
  caster: Doc<'players'>,
) {
  const effPower = ev.copied_power ?? ev.power_id;
  const threshold = getGameConfig(game).manaThreshold;
  const now = Date.now();
  await ctx.db.patch(ev._id, { status: 'playing' });
  await ctx.db.patch(game._id, {
    current_power_event_id: ev._id,
    updated_at: now,
  });

  const deltas: Record<string, { premio: number; mana: number }> = {};
  const impacts: Array<{
    player_id: string;
    character_id: string;
    role: 'caster' | 'target';
    premio_before: number;
    premio_after: number;
    d_premio: number;
    mana_before: number;
    mana_after: number;
    d_mana: number;
  }> = [];
  const pushImpact = (
    pl: Doc<'players'>,
    role: 'caster' | 'target',
    dPremio: number,
    dMana: number,
  ) => {
    impacts.push({
      player_id: pl._id,
      character_id: pl.character_id,
      role,
      premio_before: pl.premio,
      premio_after: Math.max(0, pl.premio + dPremio),
      d_premio: dPremio,
      mana_before: pl.mana,
      mana_after: Math.max(0, pl.mana + dMana),
      d_mana: dMana,
    });
  };
  let summary = '';

  if (effPower === 'giovanni') {
    const mRefund = scaledManaRefund(7, threshold);
    const target = await ctx.db.get(ev.targets[0] as Id<'players'>);
    if (target) {
      pushImpact(target, 'target', 10, 0);
      await ctx.db.patch(target._id, { premio: target.premio + 10 });
      addDelta(deltas, target._id, 10, 0);
    }
    pushImpact(caster, 'caster', 5, mRefund);
    await ctx.db.patch(caster._id, { premio: caster.premio + 5, mana: caster.mana + mRefund });
    addDelta(deltas, caster._id, 5, mRefund);
    summary = `Dona +10 PREMIO e si ricarica di +5 PREMIO e +${mRefund} MANA!`;
  } else if (effPower === 'elvira') {
    const mRefund = scaledManaRefund(5, threshold);
    const target = await ctx.db.get(ev.targets[0] as Id<'players'>);
    let taken = 0;
    if (target) {
      taken = Math.min(target.premio, 10);
      pushImpact(target, 'target', -taken, 0);
      await ctx.db.patch(target._id, { premio: target.premio - taken });
      addDelta(deltas, target._id, -taken, 0);
    }
    pushImpact(caster, 'caster', taken, mRefund);
    await ctx.db.patch(caster._id, { premio: caster.premio + taken, mana: caster.mana + mRefund });
    addDelta(deltas, caster._id, taken, mRefund);
    summary = `Ruba ${taken} PREMIO e si ricarica di +${mRefund} MANA!`;
  } else if (effPower === 'roberto') {
    const mRefund = scaledManaRefund(5, threshold);
    for (const tid of ev.targets) {
      const t = await ctx.db.get(tid as Id<'players'>);
      if (t) {
        const taken = Math.min(t.premio, 10);
        pushImpact(t, 'target', -taken, 0);
        await ctx.db.patch(t._id, { premio: t.premio - taken });
        addDelta(deltas, t._id, -taken, 0);
      }
    }
    pushImpact(caster, 'caster', 5, mRefund);
    await ctx.db.patch(caster._id, { premio: caster.premio + 5, mana: caster.mana + mRefund });
    addDelta(deltas, caster._id, 5, mRefund);
    summary = `Cancella fino a 10 PREMIO a ${ev.targets.length} avversari e ottiene +5 PREMIO e +${mRefund} MANA!`;
  } else if (effPower === 'angelo') {
    const allPlayers = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    let totalStolen = 0;
    for (const t of allPlayers) {
      if (t._id === caster._id) continue;
      const taken = Math.min(t.premio, 2);
      pushImpact(t, 'target', -taken, 0);
      await ctx.db.patch(t._id, { premio: t.premio - taken });
      addDelta(deltas, t._id, -taken, 0);
      totalStolen += taken;
    }
    pushImpact(caster, 'caster', totalStolen, 0);
    await ctx.db.patch(caster._id, { premio: caster.premio + totalStolen });
    addDelta(deltas, caster._id, totalStolen, 0);
    summary = `Ruba ${totalStolen} PREMIO totali con il Nastro di Chiffon!`;
  } else if (effPower === 'marco') {
    const mRefund = scaledManaRefund(5, threshold);
    const targetRk = game.q_index === 0 ? roundKey(game.stage, game.round) : nextRoundKey(game);
    const prevBoostIds: string[] =
      game.boost_round_key === targetRk
        ? Array.isArray(game.boost_player_ids) && game.boost_player_ids.length > 0
          ? [...game.boost_player_ids]
          : game.boost_player_id
            ? [game.boost_player_id]
            : []
        : [];
    if (!prevBoostIds.includes(caster._id)) prevBoostIds.push(caster._id);
    pushImpact(caster, 'caster', 0, mRefund);
    await ctx.db.patch(caster._id, { mana: caster.mana + mRefund });
    addDelta(deltas, caster._id, 0, mRefund);
    await ctx.db.patch(game._id, {
      boost_player_id: caster._id,
      boost_player_ids: prevBoostIds,
      boost_round_key: targetRk,
    });
    const baseSec = getGameConfig(game).roundTimeSec;
    summary = `Bonus tempo attivo (${baseSec + 5}s per te vs ${Math.max(3, baseSec - 5)}s per gli altri) e +${mRefund} MANA!`;
  } else if (effPower === 'bepi') {
    // BEPI: preleva fino a 4 PREMIO ciascuno dai primi 2 avversari in classifica (fino a +8) + ricarica scalata +5 MANA
    const mRefund = scaledManaRefund(5, threshold);
    const allPlayers = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    const topOpps = allPlayers
      .filter((p) => p._id !== caster._id)
      .sort((a, b) => b.premio - a.premio || b.mana - a.mana)
      .slice(0, 2);
    let totalStolen = 0;
    for (const opp of topOpps) {
      const taken = Math.min(opp.premio, 4);
      pushImpact(opp, 'target', -taken, 0);
      await ctx.db.patch(opp._id, { premio: opp.premio - taken });
      addDelta(deltas, opp._id, -taken, 0);
      totalStolen += taken;
    }
    pushImpact(caster, 'caster', totalStolen, mRefund);
    await ctx.db.patch(caster._id, { premio: caster.premio + totalStolen, mana: caster.mana + mRefund });
    addDelta(deltas, caster._id, totalStolen, mRefund);
    summary = `Erosione Alchemica: preleva ${totalStolen} PREMIO dai primi ${topOpps.length} leader e ricarica +${mRefund} MANA!`;
  } else if (effPower === 'enzo') {
    // ENZO: cancella 14 PREMIO al 1° avversario e a scalare in percentuale agli altri + drena fino a 6 MANA da 3 avversari (fino a +4 MANA) + ricarica base scalata +3 MANA
    const allPlayers = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    const opponents = allPlayers.filter((p) => p._id !== caster._id);
    const leaderPremio = Math.max(0, ...opponents.map((o) => o.premio));
    const chosenManaTargets = new Set<string>(ev.targets);
    const dPremioMap = new Map<string, number>();
    const dManaMap = new Map<string, number>();
    let totalErased = 0;
    let totalManaDrained = 0;

    for (const opp of opponents) {
      let pLoss = 0;
      if (leaderPremio > 0 && opp.premio > 0) {
        const raw = opp.premio >= leaderPremio ? 14 : Math.max(1, Math.round(14 * (opp.premio / leaderPremio)));
        pLoss = Math.min(opp.premio, raw);
      }
      const mLoss = chosenManaTargets.has(opp._id) ? Math.min(opp.mana, 2) : 0;
      if (pLoss > 0 || mLoss > 0 || chosenManaTargets.has(opp._id)) {
        dPremioMap.set(opp._id, -pLoss);
        dManaMap.set(opp._id, -mLoss);
        totalErased += pLoss;
        totalManaDrained += mLoss;
        await ctx.db.patch(opp._id, { premio: opp.premio - pLoss, mana: opp.mana - mLoss });
        addDelta(deltas, opp._id, -pLoss, -mLoss);
        pushImpact(opp, 'target', -pLoss, -mLoss);
      }
    }

    const baseRefund = scaledManaRefund(3, threshold);
    const stolenManaGain = Math.min(4, totalManaDrained);
    const maxManaCap = Math.max(1, threshold - 2);
    const totalCasterMana = Math.min(maxManaCap, baseRefund + stolenManaGain);
    pushImpact(caster, 'caster', 0, totalCasterMana);
    await ctx.db.patch(caster._id, { mana: caster.mana + totalCasterMana });
    addDelta(deltas, caster._id, 0, totalCasterMana);
    summary = `Cancellazione Universale: annulla ${totalErased} PREMIO (14 al 1° e % a scalare), drena ${totalManaDrained} MANA e assorbe +${totalCasterMana} MANA!`;
  } else if (effPower === 'salvatore') {
    const usedShots = await ctx.db.query('used_shots').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    const usedIds = new Set(usedShots.map((u: Doc<'used_shots'>) => u.question_id));
    const poolUnused = QUIZ_BANK.filter((q) => q.level === 'extreme' && !usedIds.has(q.id));
    const poolAll = QUIZ_BANK.filter((q) => q.level === 'extreme');
    const pool = poolUnused.length > 0 ? poolUnused : poolAll;
    if (pool.length === 0) throw new ConvexError('Nessuna domanda extreme disponibile');
    const picked = pool[Math.floor(Math.random() * pool.length)];
    const order = shuffle4();
    const shotSeq = game.shot_seq + 1;
    const qkey = `shot-${shotSeq}`;

    await ctx.db.insert('used_shots', {
      game_id: game._id,
      qkey,
      question_id: picked.id,
      opt_order: order,
      caster_id: caster._id,
    });
    await upsertLiveQuestion(ctx, game._id, {
      qkey,
      kind: 'shot',
      theme: picked.theme,
      variants: {
        extreme: {
          text: picked.text,
          options: applyOrder(picked.options, order),
          text_en: picked.text_en,
          options_en: applyOrder(picked.options_en, order),
        },
      },
      correct_reveal: null,
    });
    await ctx.db.patch(game._id, {
      phase: 'question_live',
      q_kind: 'shot',
      qkey,
      shot_seq: shotSeq,
      q_prep_deadline: null,
      q_opened_at: now,
      q_deadline: now + 10000,
      updated_at: now,
    });
    await logEvent(ctx, game._id, 'shot_started', {
      event_id: ev._id,
      caster_character: caster.character_id,
      qkey,
    });
    return { ok: true, empty: false, event_id: ev._id, shot: true, qkey };
  } else if (effPower.startsWith('custom_')) {
    const customRow = await ctx.db
      .query('custom_characters')
      .withIndex('by_game_char', (q: any) => q.eq('game_id', game._id).eq('char_id', effPower))
      .unique();
    if (!customRow) throw new ConvexError('Pedina custom non trovata');
    const arch = customRow.power_archetype as string;
    const param = Math.max(1, Math.min(20, Math.floor(customRow.power_param ?? 5)));
    const allPlayers = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();

    if (arch === 'steal_one') {
      const mRefund = scaledManaRefund(5, threshold);
      const target = await ctx.db.get(ev.targets[0] as Id<'players'>);
      let taken = 0;
      if (target) {
        taken = Math.min(target.premio, param);
        pushImpact(target, 'target', -taken, 0);
        await ctx.db.patch(target._id, { premio: target.premio - taken });
        addDelta(deltas, target._id, -taken, 0);
      }
      pushImpact(caster, 'caster', taken, mRefund);
      await ctx.db.patch(caster._id, { premio: caster.premio + taken, mana: caster.mana + mRefund });
      addDelta(deltas, caster._id, taken, mRefund);
      summary = `${customRow.short_name}: ruba ${taken} PREMIO e ricarica +${mRefund} MANA!`;
    } else if (arch === 'steal_all') {
      const mRefund = scaledManaRefund(3, threshold);
      let total = 0;
      for (const opp of allPlayers.filter((p) => p._id !== caster._id)) {
        const taken = Math.min(opp.premio, param);
        pushImpact(opp, 'target', -taken, 0);
        await ctx.db.patch(opp._id, { premio: opp.premio - taken });
        addDelta(deltas, opp._id, -taken, 0);
        total += taken;
      }
      pushImpact(caster, 'caster', total, mRefund);
      await ctx.db.patch(caster._id, { premio: caster.premio + total, mana: caster.mana + mRefund });
      addDelta(deltas, caster._id, total, mRefund);
      summary = `${customRow.short_name}: sottrae ${total} PREMIO a tutti e ricarica +${mRefund} MANA!`;
    } else if (arch === 'erase_three') {
      const mRefund = scaledManaRefund(5, threshold);
      let erased = 0;
      for (const tid of ev.targets) {
        const t = await ctx.db.get(tid as Id<'players'>);
        if (t) {
          const loss = Math.min(t.premio, param);
          pushImpact(t, 'target', -loss, 0);
          await ctx.db.patch(t._id, { premio: t.premio - loss });
          addDelta(deltas, t._id, -loss, 0);
          erased += loss;
        }
      }
      pushImpact(caster, 'caster', 4, mRefund);
      await ctx.db.patch(caster._id, { premio: caster.premio + 4, mana: caster.mana + mRefund });
      addDelta(deltas, caster._id, 4, mRefund);
      summary = `${customRow.short_name}: cancella ${erased} PREMIO e guadagna +4 PREMIO +${mRefund} MANA!`;
    } else if (arch === 'gift_ally') {
      const mRefund = scaledManaRefund(6, threshold);
      const target = await ctx.db.get(ev.targets[0] as Id<'players'>);
      if (target) {
        pushImpact(target, 'target', param, 0);
        await ctx.db.patch(target._id, { premio: target.premio + param });
        addDelta(deltas, target._id, param, 0);
      }
      pushImpact(caster, 'caster', 5, mRefund);
      await ctx.db.patch(caster._id, { premio: caster.premio + 5, mana: caster.mana + mRefund });
      addDelta(deltas, caster._id, 5, mRefund);
      summary = `${customRow.short_name}: dona +${param} PREMIO e ricarica +5 PREMIO +${mRefund} MANA!`;
    } else if (arch === 'anti_leader') {
      const mRefund = scaledManaRefund(5, threshold);
      const tops = allPlayers
        .filter((p) => p._id !== caster._id)
        .sort((a, b) => b.premio - a.premio || b.mana - a.mana)
        .slice(0, 2);
      let stolen = 0;
      for (const opp of tops) {
        const take = Math.min(opp.premio, param);
        pushImpact(opp, 'target', -take, 0);
        await ctx.db.patch(opp._id, { premio: opp.premio - take });
        addDelta(deltas, opp._id, -take, 0);
        stolen += take;
      }
      pushImpact(caster, 'caster', stolen, mRefund);
      await ctx.db.patch(caster._id, { premio: caster.premio + stolen, mana: caster.mana + mRefund });
      addDelta(deltas, caster._id, stolen, mRefund);
      summary = `${customRow.short_name}: colpisce i leader (${stolen} PREMIO) e ricarica +${mRefund} MANA!`;
    } else if (arch === 'drain_mana') {
      let mDrained = 0;
      for (const tid of ev.targets) {
        const t = await ctx.db.get(tid as Id<'players'>);
        if (t) {
          const mLoss = Math.min(t.mana, 3);
          const pLoss = Math.min(t.premio, param);
          pushImpact(t, 'target', -pLoss, -mLoss);
          await ctx.db.patch(t._id, { premio: t.premio - pLoss, mana: t.mana - mLoss });
          addDelta(deltas, t._id, -pLoss, -mLoss);
          mDrained += mLoss;
        }
      }
      const cap = Math.max(1, threshold - 2);
      const gain = Math.min(cap, scaledManaRefund(3, threshold) + Math.min(4, mDrained));
      pushImpact(caster, 'caster', 0, gain);
      await ctx.db.patch(caster._id, { mana: caster.mana + gain });
      addDelta(deltas, caster._id, 0, gain);
      summary = `${customRow.short_name}: drena ${mDrained} MANA e assorbe +${gain} MANA!`;
    } else {
      // time_boost
      const mRefund = scaledManaRefund(5, threshold);
      const targetRk = game.q_index === 0 ? roundKey(game.stage, game.round) : nextRoundKey(game);
      const prevBoostIds: string[] =
        game.boost_round_key === targetRk
          ? Array.isArray(game.boost_player_ids) && game.boost_player_ids.length > 0
            ? [...game.boost_player_ids]
            : game.boost_player_id
              ? [game.boost_player_id]
              : []
          : [];
      if (!prevBoostIds.includes(caster._id)) prevBoostIds.push(caster._id);
      pushImpact(caster, 'caster', 0, mRefund);
      await ctx.db.patch(caster._id, { mana: caster.mana + mRefund });
      addDelta(deltas, caster._id, 0, mRefund);
      await ctx.db.patch(game._id, {
        boost_player_id: caster._id,
        boost_player_ids: prevBoostIds,
        boost_round_key: targetRk,
      });
      summary = `${customRow.short_name}: ottiene +5s/-5s nella prossima manche e +${mRefund} MANA!`;
    }
  }

  await ctx.db.patch(ev._id, {
    result: { deltas, impacts, summary, effective_power: effPower },
  });
  await ctx.db.patch(game._id, { phase: 'power_playing', updated_at: now });
  await logEvent(ctx, game._id, 'power_played', {
    event_id: ev._id,
    caster_character: caster.character_id,
    effective_power: effPower,
    summary,
    deltas,
  });
  return { ok: true, empty: false, event_id: ev._id, shot: false, deltas, summary };
}

async function restoreAfterPower(ctx: MCtx, game: Doc<'games'>) {
  if (game.current_power_event_id) {
    await ctx.db.patch(game.current_power_event_id as Id<'power_events'>, { status: 'done' });
  }
  const restorePhase = (game.power_return_phase ?? 'round_results') as Doc<'games'>['phase'];
  const inQuestionPhase = ['question_prep', 'question_live', 'question_closed'].includes(restorePhase);
  const patch: Record<string, unknown> = {
    phase: restorePhase,
    q_kind: 'normal',
    current_power_event_id: null,
    power_return_phase: null,
    power_return_reveal_kind: null,
    power_return_reveal_step: null,
    power_return_revealed_ids: null,
    updated_at: Date.now(),
  };
  if (!inQuestionPhase) {
    patch.qkey = null;
  }
  if (game.power_return_reveal_kind !== undefined && game.power_return_reveal_kind !== null) {
    patch.reveal_kind = game.power_return_reveal_kind;
  }
  if (game.power_return_reveal_step !== undefined && game.power_return_reveal_step !== null) {
    patch.reveal_step = game.power_return_reveal_step;
  }
  if (Array.isArray(game.power_return_revealed_ids)) {
    patch.revealed_player_ids = game.power_return_revealed_ids;
  }
  await ctx.db.patch(game._id, patch as Partial<Doc<'games'>>);
  const allEvs = await ctx.db.query('power_events').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
  return { ok: true, remaining: allEvs.filter((e) => e.status === 'queued').length, phase: restorePhase };
}

export const usePower = mutationGeneric({
  args: {
    p_token: v.string(),
    p_targets: v.array(v.string()),
    p_copied_power: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, { p_token, p_targets, p_copied_power }) => {
    const player = await assertPlayer(ctx, p_token);
    const game = await ctx.db.get(player.game_id);
    if (!game) throw new ConvexError('Partita non trovata');
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (game.stage >= 6) throw new ConvexError('Nessun MANAPOWER nella Tappa Finale');
    if (!FREE_MANA_PHASES.has(game.phase)) {
      throw new ConvexError('Puoi attivare il MANAPOWER solo tra una manche e l\'altra (nessuna manche attiva)');
    }
    const existingEvs = await ctx.db.query('power_events').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    if (existingEvs.some((e) => e.status === 'playing')) {
      throw new ConvexError('Un altro potere è già in corso, attendi la fine dell\'animazione');
    }

    const threshold = getGameConfig(game).manaThreshold;
    const curRoundKey = `break-${game.completed_rounds}`;
    if (player.power_used_round_key === curRoundKey) {
      throw new ConvexError('Hai già usato il tuo MANAPOWER in questa pausa: potrai riusarlo dopo la prossima manche!');
    }
    if (player.mana < threshold) {
      throw new ConvexError(`Servono almeno ${threshold} punti MANA per attivare il potere`);
    }

    const roster = await getGameRoster(ctx, game);
    let effPower = player.character_id;
    let copied: string | null = null;
    if (player.character_id === 'humberto') {
      const copyableIds = roster.filter((c) => c.id !== 'humberto').map((c) => c.id);
      if (!p_copied_power || !copyableIds.includes(p_copied_power)) {
        throw new ConvexError('Scegli un potere valido da duplicare');
      }
      effPower = p_copied_power;
      copied = p_copied_power;
    }

    const allPlayers = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    const opponentIds = new Set(allPlayers.filter((p) => p._id !== player._id).map((p) => p._id as string));

    let targets = p_targets;
    const uniqueTargets = new Set(targets);
    if (uniqueTargets.size !== targets.length) throw new ConvexError('I bersagli devono essere tutti diversi');
    for (const tid of targets) {
      if (!opponentIds.has(tid)) throw new ConvexError('Uno o più bersagli non sono validi');
    }

    // Determina il numero esatto di bersagli (inclusi BEPI, ENZO e pedine custom!)
    const effCharDef = roster.find((c) => c.id === effPower);
    let reqTargets = 0;
    if (effPower === 'giovanni' || effPower === 'elvira') reqTargets = 1;
    else if (effPower === 'roberto' || effPower === 'enzo') reqTargets = Math.min(3, opponentIds.size);
    else if (effPower.startsWith('custom_') && effCharDef) {
      const tc = effCharDef.target_count ?? targetCountForArchetype(effCharDef.power_archetype);
      reqTargets = tc === 0 ? 0 : Math.min(tc, opponentIds.size);
    }

    if (reqTargets === 1) {
      if (targets.length !== 1) throw new ConvexError('Devi scegliere esattamente 1 giocatore bersaglio');
    } else if (reqTargets > 1) {
      if (targets.length !== reqTargets) {
        throw new ConvexError(`Devi scegliere esattamente ${reqTargets} giocatori bersaglio`);
      }
    } else {
      targets = [];
    }

    // Scala il costo MANA e salva lo stato di ritorno prima di lanciare l'animazione globale!
    await ctx.db.patch(player._id, {
      mana: player.mana - threshold,
      power_used_window: game.mana_window_seq,
      power_used_round_key: curRoundKey,
    });
    await ctx.db.patch(game._id, {
      power_return_phase: game.phase,
      power_return_reveal_kind: game.reveal_kind,
      power_return_reveal_step: game.reveal_step,
      power_return_revealed_ids: game.revealed_player_ids ?? [],
      updated_at: Date.now(),
    });
    const evId = await ctx.db.insert('power_events', {
      game_id: game._id,
      caster_id: player._id,
      power_id: player.character_id,
      copied_power: copied,
      targets,
      status: 'queued',
      result: null,
      created_at: Date.now(),
    });

    const freshGame = (await ctx.db.get(game._id))!;
    const freshCaster = (await ctx.db.get(player._id))!;
    const freshEv = (await ctx.db.get(evId))!;
    return await executePowerEvent(ctx, freshGame, freshEv, freshCaster);
  },
});

export const finishPowerAnimation = mutationGeneric({
  args: {
    p_game_id: v.id('games'),
    p_event_id: v.id('power_events'),
  },
  handler: async (ctx, { p_game_id, p_event_id }) => {
    const game = await ctx.db.get(p_game_id);
    if (!game) return { ok: true, already_done: true };
    if (game.current_power_event_id !== p_event_id) {
      return { ok: true, already_done: true };
    }
    const ev = await ctx.db.get(p_event_id);
    if (!ev || ev.status === 'done') {
      return { ok: true, already_done: true };
    }
    if (!(game.phase === 'power_playing' || (game.phase === 'question_closed' && game.q_kind === 'shot'))) {
      return { ok: true, already_done: true };
    }
    const res = await restoreAfterPower(ctx, game);
    return { ...res, already_done: false };
  },
});

export const masterCloseMana = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.phase !== 'mana_window') throw new ConvexError('La finestra MANA non è aperta');
    const now = Date.now();
    await ctx.db.patch(game._id, { mana_window_until: now, updated_at: now });
    const allEvs = await ctx.db.query('power_events').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    return { ok: true, queued: allEvs.filter((e) => e.status === 'queued').length };
  },
});

export const masterPlayNextPower = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.paused) throw new ConvexError('La partita è in pausa');
    if (game.phase !== 'mana_window') throw new ConvexError('Apri prima la finestra MANA per riprodurre i poteri');

    const allEvs = await ctx.db.query('power_events').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    if (allEvs.some((e) => e.status === 'playing')) throw new ConvexError('Un potere è già in esecuzione');

    const queued = allEvs.filter((e) => e.status === 'queued').sort((a, b) => a.created_at - b.created_at);
    const ev = queued[0];
    if (!ev) return { ok: true, empty: true };
    const caster = await ctx.db.get(ev.caster_id);
    if (!caster) throw new ConvexError('Caster non trovato');
    await ctx.db.patch(game._id, {
      mana_window_until: Math.min(game.mana_window_until ?? Date.now(), Date.now()),
      power_return_phase: game.power_return_phase ?? 'mana_window',
    });
    const freshGame = (await ctx.db.get(game._id))!;
    return await executePowerEvent(ctx, freshGame, ev, caster);
  },
});

export const masterCloseShot = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.phase !== 'question_live' || game.q_kind !== 'shot' || !game.qkey || !game.current_power_event_id) {
      throw new ConvexError('Nessun quiz single-shot attivo');
    }
    if (game.paused) {
      await ctx.db.patch(game._id, { paused: false, paused_at: null, updated_at: Date.now() });
    }

    const ev = await ctx.db.get(game.current_power_event_id as Id<'power_events'>);
    const shot = await ctx.db
      .query('used_shots')
      .withIndex('by_game_qkey', (q: any) => q.eq('game_id', game._id).eq('qkey', game.qkey!))
      .unique();
    if (!ev || !shot) throw new ConvexError('Dati single-shot mancanti');
    const qobj = QUIZ_BY_ID[shot.question_id];
    const corrIdx = mappedCorrect(qobj.correct, shot.opt_order);

    const allPlayers = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    const deltas: Record<string, { premio: number; mana: number }> = {};
    const impacts: Array<{
      player_id: string;
      character_id: string;
      role: 'caster' | 'target';
      premio_before: number;
      premio_after: number;
      d_premio: number;
      mana_before: number;
      mana_after: number;
      d_mana: number;
    }> = [];
    let gainPremio = 0;
    let gainMana = 0;
    const now = Date.now();

    for (const p of allPlayers) {
      if (p._id === ev.caster_id) continue;
      const ans = await ctx.db
        .query('answers')
        .withIndex('by_player_qkey', (q: any) => q.eq('game_id', game._id).eq('player_id', p._id).eq('qkey', game.qkey!))
        .unique();
      if (!ans) {
        await ctx.db.insert('answers', {
          game_id: game._id,
          player_id: p._id,
          stage: game.stage,
          round: game.round,
          qkey: game.qkey,
          level: 'extreme',
          choice: null,
          correct: false,
          elapsed_ms: 10000,
          minidoni: 0,
          premio_awarded: 0,
          mana_awarded: 0,
          speed_rank: null,
          answered_at: now,
        });
        const loss = Math.min(p.premio, 3);
        impacts.push({
          player_id: p._id,
          character_id: p.character_id,
          role: 'target',
          premio_before: p.premio,
          premio_after: p.premio - loss,
          d_premio: -loss,
          mana_before: p.mana,
          mana_after: p.mana,
          d_mana: 0,
        });
        await ctx.db.patch(p._id, { premio: p.premio - loss });
        addDelta(deltas, p._id, -loss, 0);
        gainPremio += loss;
      } else if (!ans.correct) {
        const loss = Math.min(p.premio, 3);
        impacts.push({
          player_id: p._id,
          character_id: p.character_id,
          role: 'target',
          premio_before: p.premio,
          premio_after: p.premio - loss,
          d_premio: -loss,
          mana_before: p.mana,
          mana_after: p.mana,
          d_mana: 0,
        });
        await ctx.db.patch(p._id, { premio: p.premio - loss });
        addDelta(deltas, p._id, -loss, 0);
        gainPremio += loss;
      } else {
        // v5.0: chi indovina si difende senza perdere MANA!
        impacts.push({
          player_id: p._id,
          character_id: p.character_id,
          role: 'target',
          premio_before: p.premio,
          premio_after: p.premio,
          d_premio: 0,
          mana_before: p.mana,
          mana_after: p.mana,
          d_mana: 0,
        });
        gainMana += 1;
      }
    }

    const caster = await ctx.db.get(ev.caster_id);
    const maxShotMana = Math.max(1, getGameConfig(game).manaThreshold - 2);
    const cappedMana = Math.min(gainMana, maxShotMana);
    if (caster) {
      impacts.unshift({
        player_id: caster._id,
        character_id: caster.character_id,
        role: 'caster',
        premio_before: caster.premio,
        premio_after: caster.premio + gainPremio,
        d_premio: gainPremio,
        mana_before: caster.mana,
        mana_after: caster.mana + cappedMana,
        d_mana: cappedMana,
      });
      await ctx.db.patch(caster._id, { premio: caster.premio + gainPremio, mana: caster.mana + cappedMana });
      addDelta(deltas, caster._id, gainPremio, cappedMana);
    }

    const summary = `Quiz single-shot chiuso: +${gainPremio} PREMIO e +${cappedMana} MANA incassati! (Chi ha indovinato si è salvato senza penalità)`;
    await upsertLiveQuestion(ctx, game._id, {
      qkey: game.qkey,
      kind: 'shot',
      theme: qobj.theme,
      variants: {
        extreme: {
          text: qobj.text,
          options: applyOrder(qobj.options, shot.opt_order),
          text_en: qobj.text_en,
          options_en: applyOrder(qobj.options_en, shot.opt_order),
        },
      },
      correct_reveal: { extreme: corrIdx },
    });
    await ctx.db.patch(ev._id, {
      result: { deltas, impacts, summary, effective_power: 'salvatore', correct_index: corrIdx },
    });
    await ctx.db.patch(game._id, { phase: 'question_closed', updated_at: now });
    await logEvent(ctx, game._id, 'shot_closed', { event_id: ev._id, summary, deltas });
    return { ok: true, deltas, summary, correct_index: corrIdx };
  },
});

export const masterPowerDone = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (!(game.phase === 'power_playing' || (game.phase === 'question_closed' && game.q_kind === 'shot'))) {
      return { ok: true, already_done: true, remaining: 0, phase: game.phase };
    }
    return await restoreAfterPower(ctx, game);
  },
});

// ===================== ADVANCEMENT & ADMIN =====================

export const masterNext = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.paused) throw new ConvexError('La partita è in pausa');

    if (game.phase === 'final_ceremony') {
      await ctx.db.patch(game._id, { phase: 'finished', updated_at: Date.now() });
      await logEvent(ctx, game._id, 'game_finished', {});
      return { ok: true, phase: 'finished' };
    }

    // FIX A2: non permettere di saltare la manche da overall_reveal aperto durante round_intro
    if (game.phase === 'overall_reveal' && game.prev_phase === 'round_intro') {
      throw new ConvexError('Chiudi prima la classifica generale per iniziare la manche');
    }

    if (!['round_results', 'overall_reveal', 'mana_window'].includes(game.phase)) {
      throw new ConvexError('Completa prima la fase corrente');
    }

    const evs = await ctx.db.query('power_events').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    if (evs.some((e) => e.status === 'queued' || e.status === 'playing')) {
      throw new ConvexError('Ci sono ancora poteri in coda da riprodurre');
    }

    if (game.stage === 6) {
      await ctx.db.patch(game._id, {
        phase: 'final_ceremony',
        reveal_kind: 'final',
        reveal_step: 0,
        revealed_player_ids: [],
        prev_phase: null,
        prev_reveal_kind: null,
        prev_reveal_step: null,
        prev_revealed_player_ids: [],
        updated_at: Date.now(),
      });
      await logEvent(ctx, game._id, 'final_ceremony_started', {});
      return { ok: true, phase: 'final_ceremony' };
    }

    const cfg = getGameConfig(game);
    let nextStage = game.stage;
    let nextRound = game.round;
    let goFinal = false;
    if (nextRound < cfg.roundsPerStage) nextRound += 1;
    else if (nextStage < cfg.stagesCount) {
      nextStage += 1;
      nextRound = 1;
    } else if (cfg.includeFinal) {
      nextStage = 6;
      nextRound = 1;
    } else {
      goFinal = true;
    }

    // v6.0: controlla se almeno un giocatore ha superato un traguardo intermedio GUANTO DI SFIDA non ancora attivato!
    const playersForMilestones = await ctx.db
      .query('players')
      .withIndex('by_game', (q: any) => q.eq('game_id', game._id))
      .collect();
    if (playersForMilestones.length >= 2) {
      const milestones = getMilestones(game);
      const posMap = computeBoardPositionsServer(playersForMilestones, game.completed_rounds, cfg.totalRounds);
      const crossed = milestones
        .filter((m) => !m.triggered && playersForMilestones.some((p) => (posMap[p._id] ?? 0) >= m.tile))
        .sort((a, b) => a.tile - b.tile)[0];
      if (crossed) {
        const eligible = playersForMilestones
          .filter((p) => (posMap[p._id] ?? 0) >= crossed.tile)
          .sort((a, b) => b.premio - a.premio || b.mana - a.mana || String(a._id).localeCompare(String(b._id)));
        const activator = eligible[0];
        const updatedMilestones = milestones.map((m) =>
          m.id === crossed.id ? { ...m, triggered: true, triggered_by: activator._id } : m,
        );
        const liveQClear = await ctx.db.query('live_question').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).unique();
        if (liveQClear) await ctx.db.delete(liveQClear._id);
        const durSec = Math.max(30, Math.min(300, Math.floor(game.gauntlet_duration_sec ?? 120)));
        const ag = {
          milestone_id: crossed.id,
          tile: crossed.tile,
          kind: crossed.kind,
          is_gold: crossed.kind === 'gold',
          resolved_mode: crossed.kind === 'gold' ? null : crossed.kind,
          activator_id: activator._id,
          opponent_id: null,
          team_a_ids: [activator._id],
          team_b_ids: [],
          minigame: null,
          setup_step: 'choose_mode_rivals',
          duration_sec: durSec,
          tutorial_deadline: null,
          started_at: null,
          deadline: null,
          return_stage: nextStage,
          return_round: nextRound,
          return_final: goFinal,
          taboo_state: null,
          results: null,
        };
        await ctx.db.patch(game._id, {
          phase: 'gauntlet_setup',
          milestones: updatedMilestones,
          active_gauntlet: ag,
          current_power_event_id: null,
          q_closed_deadline: null,
          updated_at: Date.now(),
        });
        await logEvent(ctx, game._id, 'gauntlet_triggered', {
          milestone_id: crossed.id,
          tile: crossed.tile,
          kind: crossed.kind,
          activator_character: activator.character_id,
        });
        return { ok: true, phase: 'gauntlet_setup', milestone: crossed.id, tile: crossed.tile };
      }
    }

    if (goFinal) {
      await ctx.db.patch(game._id, {
        phase: 'final_ceremony',
        reveal_kind: 'final',
        reveal_step: 0,
        revealed_player_ids: [],
        prev_phase: null,
        prev_reveal_kind: null,
        prev_reveal_step: null,
        prev_revealed_player_ids: [],
        updated_at: Date.now(),
      });
      await logEvent(ctx, game._id, 'final_ceremony_started', {});
      return { ok: true, phase: 'final_ceremony' };
    }

    const liveQ = await ctx.db.query('live_question').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).unique();
    if (liveQ) await ctx.db.delete(liveQ._id);

    await ctx.db.patch(game._id, {
      phase: 'round_intro',
      stage: nextStage,
      round: nextRound,
      q_index: 0,
      q_kind: 'normal',
      qkey: null,
      q_prep_deadline: null,
      q_opened_at: null,
      q_deadline: null,
      q_closed_deadline: null,
      round_topic_pool: [],
      round_used_topics: [],
      pool_picker_player_id: null,
      pool_pick_deadline: null,
      minigame_tutorial_deadline: null,
      reveal_kind: null,
      reveal_step: 0,
      prev_phase: null,
      prev_reveal_kind: null,
      prev_reveal_step: null,
      current_power_event_id: null,
      updated_at: Date.now(),
    });
    await logEvent(ctx, game._id, 'round_started', { stage: nextStage, round: nextRound });
    return { ok: true, stage: nextStage, round: nextRound };
  },
});

export const masterAdjust = mutationGeneric({
  args: {
    p_master_token: v.string(),
    p_player_id: v.id('players'),
    p_d_premio: v.number(),
    p_d_mana: v.number(),
    p_d_gift_reverse: v.optional(v.number()),
    p_reason: v.optional(v.string()),
  },
  handler: async (ctx, { p_master_token, p_player_id, p_d_premio, p_d_mana, p_d_gift_reverse, p_reason }) => {
    const game = await assertMaster(ctx, p_master_token);
    const p = await ctx.db.get(p_player_id);
    if (!p || p.game_id !== game._id) throw new ConvexError('Giocatore non trovato in questa partita');
    const dGr = Math.trunc(p_d_gift_reverse ?? 0);
    const nextGr = Math.max(0, Math.min(300, (p.gift_reverse ?? 0) + dGr));
    await ctx.db.patch(p._id, {
      premio: Math.max(0, p.premio + Math.trunc(p_d_premio)),
      mana: Math.max(0, p.mana + Math.trunc(p_d_mana)),
      gift_reverse: nextGr,
    });
    await logEvent(ctx, game._id, 'manual_adjust', {
      character_id: p.character_id,
      d_premio: Math.trunc(p_d_premio),
      d_mana: Math.trunc(p_d_mana),
      d_gift_reverse: dGr,
      reason: p_reason?.trim() || 'Correzione Master',
    });
    return { ok: true };
  },
});

export const masterTogglePause = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    const now = Date.now();
    if (!game.paused) {
      await ctx.db.patch(game._id, { paused: true, paused_at: now, updated_at: now });
      return { ok: true, paused: true };
    }
    const dur = game.paused_at ? Math.max(0, now - game.paused_at) : 0;
    await ctx.db.patch(game._id, {
      paused: false,
      paused_at: null,
      // FIX M4: sposta anche tutte le deadline attive alla ripresa dallo Stand-By
      pool_pick_deadline: game.phase === 'round_topic_pool' && game.pool_pick_deadline ? game.pool_pick_deadline + dur : game.pool_pick_deadline,
      minigame_tutorial_deadline:
        game.phase === 'minigame_tutorial' && game.minigame_tutorial_deadline
          ? game.minigame_tutorial_deadline + dur
          : game.minigame_tutorial_deadline,
      topic_pick_deadline: game.phase === 'topic_pick' && game.topic_pick_deadline ? game.topic_pick_deadline + dur : game.topic_pick_deadline,
      q_prep_deadline: game.phase === 'question_prep' && game.q_prep_deadline ? game.q_prep_deadline + dur : game.q_prep_deadline,
      q_opened_at: game.phase === 'question_live' && game.q_opened_at ? game.q_opened_at + dur : game.q_opened_at,
      q_deadline: game.phase === 'question_live' && game.q_deadline ? game.q_deadline + dur : game.q_deadline,
      q_closed_deadline: game.phase === 'question_closed' && game.q_closed_deadline ? game.q_closed_deadline + dur : game.q_closed_deadline,
      opening_started_at: game.phase === 'opening_live' && game.opening_started_at ? game.opening_started_at + dur : game.opening_started_at,
      opening_deadline:
        (game.phase === 'opening_countdown' || game.phase === 'opening_live') && game.opening_deadline
          ? game.opening_deadline + dur
          : game.opening_deadline,
      mana_window_until: game.phase === 'mana_window' && game.mana_window_until ? game.mana_window_until + dur : game.mana_window_until,
      active_gauntlet:
        game.active_gauntlet && ['gauntlet_tutorial', 'gauntlet_live'].includes(game.phase)
          ? {
              ...game.active_gauntlet,
              tutorial_deadline:
                game.phase === 'gauntlet_tutorial' && game.active_gauntlet.tutorial_deadline
                  ? game.active_gauntlet.tutorial_deadline + dur
                  : game.active_gauntlet.tutorial_deadline,
              started_at:
                game.phase === 'gauntlet_live' && game.active_gauntlet.started_at
                  ? game.active_gauntlet.started_at + dur
                  : game.active_gauntlet.started_at,
              deadline:
                game.phase === 'gauntlet_live' && game.active_gauntlet.deadline
                  ? game.active_gauntlet.deadline + dur
                  : game.active_gauntlet.deadline,
              taboo_state:
                game.phase === 'gauntlet_live' && game.active_gauntlet.taboo_state
                  ? {
                      ...game.active_gauntlet.taboo_state,
                      turn_started_at: game.active_gauntlet.taboo_state.turn_started_at
                        ? game.active_gauntlet.taboo_state.turn_started_at + dur
                        : game.active_gauntlet.taboo_state.turn_started_at,
                      turn_deadline: game.active_gauntlet.taboo_state.turn_deadline
                        ? game.active_gauntlet.taboo_state.turn_deadline + dur
                        : game.active_gauntlet.taboo_state.turn_deadline,
                    }
                  : game.active_gauntlet.taboo_state,
            }
          : game.active_gauntlet,
      updated_at: now,
    });
    return { ok: true, paused: false };
  },
});

export const masterResetGame = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    const cfg = getGameConfig(game);
    const now = Date.now();

    const players = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    for (const p of players) {
      await ctx.db.patch(p._id, {
        premio: 0,
        mana: 0,
        gift_reverse: 0,
        gr_streak: 0,
        power_used_window: null,
        power_used_round_key: null,
        answered_qkey: null,
        chosen_level_qkey: null,
      });
    }

    const tablesToClear: ReadonlyArray<readonly [string, string]> = [
      ['answers', 'by_game_qkey'],
      ['question_choices', 'by_game_qkey'],
      ['round_stats', 'by_game_round'],
      ['power_events', 'by_game'],
      ['used_shots', 'by_game'],
      ['round_plan', 'by_game'],
      ['minigame_plan', 'by_game'],
      ['opening_submissions', 'by_game'],
      ['gauntlet_scores', 'by_game_milestone'],
    ];
    for (const [tbl, idx] of tablesToClear) {
      const docs = await ctx.db.query(tbl).withIndex(idx, (q: any) => q.eq('game_id', game._id)).collect();
      for (const d of docs) await ctx.db.delete(d._id);
    }

    const liveQ = await ctx.db.query('live_question').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).unique();
    if (liveQ) await ctx.db.delete(liveQ._id);

    await generateRoundPlan(ctx, game._id, {
      stagesCount: cfg.stagesCount,
      roundsPerStage: cfg.roundsPerStage,
      quizzesPerRound: cfg.quizzesPerRound,
      includeFinal: cfg.includeFinal,
    });
    if (cfg.includeMinigame) {
      await generateMinigamePlan(ctx, game._id, {
        stagesCount: cfg.stagesCount,
        roundsPerStage: cfg.roundsPerStage,
        includeFinal: cfg.includeFinal,
      });
    }

    await ctx.db.patch(game._id, {
      phase: 'lobby',
      stage: 1,
      round: 1,
      q_index: 0,
      q_kind: 'normal',
      qkey: null,
      shot_seq: 0,
      q_prep_deadline: null,
      q_opened_at: null,
      q_deadline: null,
      q_closed_deadline: null,
      round_topic_pool: [],
      round_used_topics: [],
      pool_picker_player_id: null,
      pool_pick_deadline: null,
      minigame_tutorial_deadline: null,
      reveal_kind: null,
      reveal_step: 0,
      revealed_player_ids: [],
      prev_revealed_player_ids: [],
      mana_window_seq: 0,
      mana_window_until: null,
      last_mana_round_key: null,
      boost_player_id: null,
      boost_player_ids: [],
      boost_round_key: null,
      current_power_event_id: null,
      prev_phase: null,
      prev_reveal_kind: null,
      prev_reveal_step: null,
      power_return_phase: null,
      power_return_reveal_kind: null,
      power_return_reveal_step: null,
      power_return_revealed_ids: null,
      last_question_winner_id: null,
      topic_picker_player_id: null,
      topic_pick_deadline: null,
      topic_pick_kind: null,
      gift_reverse_tier: null,
      gift_reverse_targets: [],
      gift_reverse_caster_id: null,
      gift_reverse_started_at: null,
      gift_reverse_return_phase: null,
      gift_reverse_resource: null,
      gift_reverse_stolen: null,
      opening_winner_id: null,
      opening_puzzle_id: null,
      opening_order: null,
      opening_started_at: null,
      opening_deadline: null,
      opening_results: null,
      milestones: getMilestones(game).map((m) => ({ ...m, triggered: false, triggered_by: null })),
      active_gauntlet: null,
      paused: false,
      paused_at: null,
      completed_rounds: 0,
      updated_at: now,
    });

    await logEvent(ctx, game._id, 'game_reset', { code: game.code, players: players.length });
    return { ok: true, phase: 'lobby' };
  },
});

export const masterEndGame = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.phase === 'finished') {
      return { ok: true, phase: 'finished' };
    }
    const now = Date.now();
    const players = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    const powerEvents = await ctx.db.query('power_events').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    for (const ev of powerEvents) {
      if (ev.status === 'playing' || ev.status === 'queued') {
        await ctx.db.patch(ev._id, { status: 'done' });
      }
    }
    const liveQ = await ctx.db.query('live_question').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).unique();
    if (liveQ) await ctx.db.delete(liveQ._id);

    await ctx.db.patch(game._id, {
      paused: false,
      paused_at: null,
      current_power_event_id: null,
      q_closed_deadline: null,
      phase: 'finished',
      reveal_kind: 'final',
      reveal_step: players.length,
      revealed_player_ids: players.map((p: Doc<'players'>) => p._id),
      updated_at: now,
    });
    await logEvent(ctx, game._id, 'game_ended_by_master', { players: players.length });
    return { ok: true, phase: 'finished' };
  },
});

export const masterExport = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    const players = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    const powerEvents = await ctx.db.query('power_events').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    const events = await ctx.db.query('event_log').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    const now = Date.now();
    return {
      exported_at: new Date(now).toISOString(),
      game: sanitizeGame(game),
      players: players
        .sort((a, b) => b.premio - a.premio || b.mana - a.mana)
        .map((p) => sanitizePlayer(p, now)),
      power_events: powerEvents.map((pe) => ({ ...pe, id: pe._id })),
      event_log: events.map((el) => ({ ...el, id: el._id })),
    };
  },
});

// ===================== v6.0 CUSTOM MODE, MILESTONES & GUANTO DI SFIDA =====================

export const generateCustomUploadUrl = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    await assertMaster(ctx, p_master_token);
    return await ctx.storage.generateUploadUrl();
  },
});

export const masterCreateCustomCharacter = mutationGeneric({
  args: {
    p_master_token: v.string(),
    p_name: v.string(),
    p_power_name: v.string(),
    p_power_desc: v.string(),
    p_color: v.string(),
    p_accent_color: v.string(),
    p_power_archetype: v.union(
      v.literal('steal_one'),
      v.literal('steal_all'),
      v.literal('erase_three'),
      v.literal('gift_ally'),
      v.literal('anti_leader'),
      v.literal('drain_mana'),
      v.literal('time_boost'),
    ),
    p_power_param: v.number(),
    p_avatar_storage_id: v.optional(v.union(v.id('_storage'), v.null())),
    p_portrait_storage_id: v.optional(v.union(v.id('_storage'), v.null())),
    p_avatar_data_url: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    const game = await assertMaster(ctx, args.p_master_token);
    const cleanName = args.p_name.trim().slice(0, 20);
    if (cleanName.length < 2) throw new ConvexError('Inserisci un nome valido (min 2 caratteri)');
    const existing = await ctx.db
      .query('custom_characters')
      .withIndex('by_game', (q: any) => q.eq('game_id', game._id))
      .collect();
    if (existing.length >= 10) throw new ConvexError('Massimo 10 pedine personalizzate per partita');
    const charId = `custom_${Date.now().toString(36)}_${existing.length + 1}`;
    const shortName = cleanName.charAt(0).toUpperCase() + cleanName.slice(1).toLowerCase();
    const powerParam = Math.max(1, Math.min(20, Math.floor(args.p_power_param)));

    await ctx.db.insert('custom_characters', {
      game_id: game._id,
      char_id: charId,
      name: cleanName.toUpperCase(),
      short_name: shortName,
      power_name: args.p_power_name.trim().slice(0, 120) || 'Potere Natalizio Custom',
      power_desc: args.p_power_desc.trim().slice(0, 260) || 'Un potere speciale creato dal Master.',
      color: args.p_color.trim() || '#8B5CF6',
      accent_color: args.p_accent_color.trim() || '#FDE047',
      avatar_storage_id: args.p_avatar_storage_id ?? null,
      portrait_storage_id: args.p_portrait_storage_id ?? null,
      avatar_data_url: args.p_avatar_data_url ?? null,
      power_archetype: args.p_power_archetype,
      power_param: powerParam,
      sort_order: 20 + existing.length,
      created_at: Date.now(),
    });

    const enabled = Array.isArray(game.enabled_character_ids)
      ? [...game.enabled_character_ids]
      : CHARACTERS.map((c) => c.id);
    if (!enabled.includes(charId)) enabled.push(charId);
    await ctx.db.patch(game._id, {
      enabled_character_ids: enabled,
      updated_at: Date.now(),
    });
    await logEvent(ctx, game._id, 'custom_character_created', { char_id: charId, name: shortName });
    return { ok: true, char_id: charId };
  },
});

export const masterDeleteCustomCharacter = mutationGeneric({
  args: { p_master_token: v.string(), p_char_id: v.string() },
  handler: async (ctx, { p_master_token, p_char_id }) => {
    const game = await assertMaster(ctx, p_master_token);
    const inUse = await ctx.db
      .query('players')
      .withIndex('by_game_char', (q: any) => q.eq('game_id', game._id).eq('character_id', p_char_id))
      .unique();
    if (inUse) throw new ConvexError('Impossibile eliminare: pedina già scelta da un giocatore');
    const row = await ctx.db
      .query('custom_characters')
      .withIndex('by_game_char', (q: any) => q.eq('game_id', game._id).eq('char_id', p_char_id))
      .unique();
    if (!row) throw new ConvexError('Pedina custom non trovata');
    await ctx.db.delete(row._id);
    const enabled = (game.enabled_character_ids ?? []).filter((id: string) => id !== p_char_id);
    await ctx.db.patch(game._id, { enabled_character_ids: enabled, updated_at: Date.now() });
    return { ok: true };
  },
});

export const masterConfigureCustomMode = mutationGeneric({
  args: {
    p_master_token: v.string(),
    p_custom_mode: v.boolean(),
    p_declared_players_count: v.optional(v.number()),
    p_enabled_character_ids: v.optional(v.array(v.string())),
  },
  handler: async (ctx, { p_master_token, p_custom_mode, p_declared_players_count, p_enabled_character_ids }) => {
    const game = await assertMaster(ctx, p_master_token);
    const count = p_declared_players_count
      ? Math.max(2, Math.min(12, Math.floor(p_declared_players_count)))
      : Math.max(2, Math.min(12, Math.floor(game.declared_players_count ?? 9)));
    const nextEnabled =
      Array.isArray(p_enabled_character_ids) && p_enabled_character_ids.length >= 2
        ? p_enabled_character_ids
        : Array.isArray(game.enabled_character_ids)
          ? game.enabled_character_ids
          : CHARACTERS.map((c) => c.id);
    await ctx.db.patch(game._id, {
      custom_mode: p_custom_mode,
      declared_players_count: count,
      enabled_character_ids: nextEnabled,
      updated_at: Date.now(),
    });
    await logEvent(ctx, game._id, 'custom_mode_updated', {
      custom_mode: p_custom_mode,
      declared_players_count: count,
      enabled_count: nextEnabled.length,
    });
    return { ok: true, custom_mode: p_custom_mode, declared_players_count: count };
  },
});

export const masterSetMilestones = mutationGeneric({
  args: {
    p_master_token: v.string(),
    p_milestones: v.array(
      v.object({
        id: v.string(),
        tile: v.number(),
        kind: v.union(v.literal('one_vs_one'), v.literal('team_vs_team'), v.literal('gold')),
      }),
    ),
  },
  handler: async (ctx, { p_master_token, p_milestones }) => {
    const game = await assertMaster(ctx, p_master_token);
    const validated = validateMilestonesInput(p_milestones, getMilestones(game));
    await ctx.db.patch(game._id, { milestones: validated, updated_at: Date.now() });
    await logEvent(ctx, game._id, 'milestones_updated', { tiles: validated.map((m) => m.tile) });
    return { ok: true, milestones: validated };
  },
});

export const masterSetGauntletDuration = mutationGeneric({
  args: {
    p_master_token: v.string(),
    p_seconds: v.optional(v.number()),
    p_delta_seconds: v.optional(v.number()),
  },
  handler: async (ctx, { p_master_token, p_seconds, p_delta_seconds }) => {
    const game = await assertMaster(ctx, p_master_token);
    const ag = game.active_gauntlet as AnyDoc | null | undefined;
    const now = Date.now();
    const prevBase = Math.max(30, Math.min(300, Math.floor(game.gauntlet_duration_sec ?? 120)));

    if (game.phase === 'gauntlet_live' && ag && ag.deadline) {
      const refNow = game.paused && game.paused_at ? game.paused_at : now;
      const curRemMs = Math.max(0, ag.deadline - refNow);
      let nextDeadline = ag.deadline;
      let nextDurSec = Math.max(30, Math.min(360, Math.floor(ag.duration_sec ?? prevBase)));

      if (p_delta_seconds !== undefined) {
        const delta = Math.max(-120, Math.min(180, Math.floor(p_delta_seconds)));
        const nextRemMs = Math.max(5000, Math.min(360000, curRemMs + delta * 1000));
        nextDeadline = refNow + nextRemMs;
        nextDurSec = Math.max(30, Math.min(360, Math.round((nextDeadline - (ag.started_at ?? refNow)) / 1000)));
      } else if (p_seconds !== undefined) {
        nextDurSec = Math.max(30, Math.min(300, Math.floor(p_seconds)));
        const targetDeadline = (ag.started_at ?? refNow) + nextDurSec * 1000;
        nextDeadline = Math.max(refNow + 5000, targetDeadline);
        nextDurSec = Math.max(nextDurSec, Math.round((nextDeadline - (ag.started_at ?? refNow)) / 1000));
      } else {
        throw new ConvexError('Specifica la nuova durata o una variazione in secondi');
      }

      const nextTaboo = ag.taboo_state
        ? {
            ...ag.taboo_state,
            turn_deadline: ag.taboo_state.turn_deadline
              ? Math.min(nextDeadline, ag.taboo_state.turn_deadline)
              : null,
          }
        : null;

      await ctx.db.patch(game._id, {
        active_gauntlet: {
          ...ag,
          duration_sec: nextDurSec,
          deadline: nextDeadline,
          taboo_state: nextTaboo,
        },
        updated_at: now,
      });
      await logEvent(ctx, game._id, 'gauntlet_duration_changed', {
        duration_sec: nextDurSec,
        delta_seconds: p_delta_seconds ?? null,
        remaining_sec: Math.max(0, Math.round((nextDeadline - refNow) / 1000)),
        live: true,
      });
      return {
        ok: true,
        gauntlet_duration_sec: nextDurSec,
        deadline: nextDeadline,
        remaining_sec: Math.max(0, Math.round((nextDeadline - refNow) / 1000)),
      };
    }

    const baseTarget =
      p_seconds !== undefined
        ? p_seconds
        : p_delta_seconds !== undefined
          ? (ag?.duration_sec ?? prevBase) + p_delta_seconds
          : prevBase;
    const secs = Math.max(30, Math.min(300, Math.floor(baseTarget)));
    await ctx.db.patch(game._id, {
      gauntlet_duration_sec: secs,
      active_gauntlet: ag ? { ...ag, duration_sec: secs } : ag,
      updated_at: now,
    });
    await logEvent(ctx, game._id, 'gauntlet_duration_changed', {
      duration_sec: secs,
      delta_seconds: p_delta_seconds ?? null,
      live: false,
    });
    return { ok: true, gauntlet_duration_sec: secs };
  },
});

export const gauntletSelectRivals = mutationGeneric({
  args: {
    p_token: v.optional(v.union(v.string(), v.null())),
    p_master_token: v.optional(v.union(v.string(), v.null())),
    p_mode: v.optional(v.union(v.literal('one_vs_one'), v.literal('team_vs_team'))),
    p_selected_ids: v.array(v.string()),
  },
  handler: async (ctx, { p_token, p_master_token, p_mode, p_selected_ids }) => {
    let game: Doc<'games'> | null = null;
    let isMaster = false;
    let callerPlayer: Doc<'players'> | null = null;
    if (p_master_token) {
      game = await assertMaster(ctx, p_master_token);
      isMaster = true;
    } else if (p_token) {
      callerPlayer = await assertPlayer(ctx, p_token);
      game = await ctx.db.get(callerPlayer.game_id);
    }
    if (!game) throw new ConvexError('Sessione non valida');
    if (game.phase !== 'gauntlet_setup' || !game.active_gauntlet) {
      throw new ConvexError('Nessun Guanto di Sfida in preparazione');
    }
    const ag = game.active_gauntlet as AnyDoc;
    if (!isMaster && callerPlayer?._id !== ag.activator_id) {
      throw new ConvexError('Solo chi ha superato il traguardo (o il Master) può scegliere la sfida');
    }

    const players = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();
    const validIds = new Set(players.map((p) => p._id as string));
    const others = players.filter((p) => p._id !== ag.activator_id).map((p) => p._id as string);
    if (others.length === 0) throw new ConvexError('Servono almeno 2 giocatori');

    const resolvedMode: 'one_vs_one' | 'team_vs_team' =
      ag.kind === 'gold'
        ? (p_mode ?? 'one_vs_one')
        : (ag.kind as 'one_vs_one' | 'team_vs_team');

    const uniqueSel = Array.from(new Set(p_selected_ids)).filter((id) => validIds.has(id) && id !== ag.activator_id);
    let teamA: string[] = [ag.activator_id];
    let teamB: string[] = [];
    let opponentId: string | null = null;

    if (resolvedMode === 'one_vs_one') {
      if (uniqueSel.length !== 1) throw new ConvexError('Scegli esattamente 1 avversario per la sfida 1 vs 1');
      opponentId = uniqueSel[0];
      teamB = [opponentId];
    } else {
      if (others.length === 1) {
        // Caso limite 2 giocatori: 1 contro 1
        teamB = [others[0]];
        opponentId = others[0];
      } else {
        if (uniqueSel.length < 1 || uniqueSel.length >= others.length) {
          throw new ConvexError('Scegli almeno 1 compagno lasciando almeno 1 avversario nel Team B');
        }
        teamA = [ag.activator_id, ...uniqueSel];
        const teamASet = new Set(teamA);
        teamB = others.filter((id) => !teamASet.has(id));
      }
    }

    await ctx.db.patch(game._id, {
      active_gauntlet: {
        ...ag,
        resolved_mode: resolvedMode,
        opponent_id: opponentId,
        team_a_ids: teamA,
        team_b_ids: teamB,
        setup_step: 'choose_game',
      },
      updated_at: Date.now(),
    });
    await logEvent(ctx, game._id, 'gauntlet_teams_set', { mode: resolvedMode, team_a: teamA.length, team_b: teamB.length });
    return { ok: true, resolved_mode: resolvedMode, team_a_ids: teamA, team_b_ids: teamB };
  },
});

export const gauntletSelectMinigame = mutationGeneric({
  args: {
    p_token: v.optional(v.union(v.string(), v.null())),
    p_master_token: v.optional(v.union(v.string(), v.null())),
    p_minigame: v.union(v.literal('topo'), v.literal('wizard'), v.literal('taboo'), v.literal('ostacoli')),
  },
  handler: async (ctx, { p_token, p_master_token, p_minigame }) => {
    let game: Doc<'games'> | null = null;
    let isMaster = false;
    let callerPlayer: Doc<'players'> | null = null;
    if (p_master_token) {
      game = await assertMaster(ctx, p_master_token);
      isMaster = true;
    } else if (p_token) {
      callerPlayer = await assertPlayer(ctx, p_token);
      game = await ctx.db.get(callerPlayer.game_id);
    }
    if (!game) throw new ConvexError('Sessione non valida');
    if (game.phase !== 'gauntlet_setup' || !game.active_gauntlet) {
      throw new ConvexError('Nessun Guanto di Sfida in preparazione');
    }
    const ag = game.active_gauntlet as AnyDoc;
    if (!isMaster && callerPlayer?._id !== ag.activator_id) {
      throw new ConvexError('Solo chi ha superato il traguardo (o il Master) può scegliere il mini-game');
    }
    if (!ag.resolved_mode || ag.team_a_ids.length === 0 || ag.team_b_ids.length === 0) {
      throw new ConvexError('Definisci prima avversari e squadre');
    }
    if (p_minigame === 'taboo' && ag.resolved_mode === 'one_vs_one') {
      throw new ConvexError('Tabù Time è disponibile solo in modalità Team vs Team');
    }

    // Pulisce eventuali righe precedenti per questo traguardo e inizializza gauntlet_scores
    const oldRows = await ctx.db
      .query('gauntlet_scores')
      .withIndex('by_game_milestone', (q: any) => q.eq('game_id', game._id).eq('milestone_id', ag.milestone_id))
      .collect();
    for (const r of oldRows) await ctx.db.delete(r._id);

    const now = Date.now();
    for (let i = 0; i < ag.team_a_ids.length; i++) {
      await ctx.db.insert('gauntlet_scores', {
        game_id: game._id,
        milestone_id: ag.milestone_id,
        player_id: ag.team_a_ids[i] as Id<'players'>,
        side: 'A',
        score: 0,
        progress: 0,
        leg_index: i,
        finished_leg: false,
        updated_at: now,
      });
    }
    for (let i = 0; i < ag.team_b_ids.length; i++) {
      await ctx.db.insert('gauntlet_scores', {
        game_id: game._id,
        milestone_id: ag.milestone_id,
        player_id: ag.team_b_ids[i] as Id<'players'>,
        side: 'B',
        score: 0,
        progress: 0,
        leg_index: i,
        finished_leg: false,
        updated_at: now,
      });
    }

    await ctx.db.patch(game._id, {
      phase: 'gauntlet_tutorial',
      active_gauntlet: {
        ...ag,
        minigame: p_minigame,
        tutorial_deadline: now + 8000,
        taboo_state: null,
        results: null,
      },
      updated_at: now,
    });
    await logEvent(ctx, game._id, 'gauntlet_game_chosen', { minigame: p_minigame });
    return { ok: true, minigame: p_minigame };
  },
});

export const masterStartGauntlet = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.phase === 'gauntlet_live') return { ok: true, already_live: true };
    if (game.phase !== 'gauntlet_tutorial' || !game.active_gauntlet) {
      throw new ConvexError('Nessun tutorial Guanto di Sfida pronto');
    }
    const ag = game.active_gauntlet as AnyDoc;
    const now = Date.now();
    const durSec = Math.max(30, Math.min(300, Math.floor(ag.duration_sec ?? game.gauntlet_duration_sec ?? 120)));
    const deadline = now + durSec * 1000;
    let tabooState = null;
    if (ag.minigame === 'taboo') {
      const firstCard = pickNextTabooCard([]);
      tabooState = {
        active_team: 'A',
        clue_giver_idx_a: 0,
        clue_giver_idx_b: 0,
        pos_a: 0,
        pos_b: 0,
        turn_started_at: now,
        turn_deadline: Math.min(deadline, now + 30000),
        current_card_id: firstCard,
        used_card_ids: [firstCard],
        passes_left: 3,
        guessed_a: 0,
        guessed_b: 0,
        buzzed_a: 0,
        buzzed_b: 0,
      };
    }

    await ctx.db.patch(game._id, {
      phase: 'gauntlet_live',
      paused: false,
      paused_at: null,
      active_gauntlet: {
        ...ag,
        duration_sec: durSec,
        tutorial_deadline: null,
        started_at: now,
        deadline,
        taboo_state: tabooState,
      },
      updated_at: now,
    });
    await logEvent(ctx, game._id, 'gauntlet_started', { minigame: ag.minigame, duration_sec: durSec });
    return { ok: true, duration_sec: durSec };
  },
});

export const gauntletSyncScore = mutationGeneric({
  args: {
    p_token: v.string(),
    p_score: v.number(),
    p_progress: v.optional(v.number()),
    p_finished_leg: v.optional(v.boolean()),
  },
  handler: async (ctx, { p_token, p_score, p_progress, p_finished_leg }) => {
    const player = await assertPlayer(ctx, p_token);
    const game = await ctx.db.get(player.game_id);
    if (!game || game.phase !== 'gauntlet_live' || !game.active_gauntlet) {
      return { ok: false, reason: 'not_live' };
    }
    const ag = game.active_gauntlet as AnyDoc;
    const row = await ctx.db
      .query('gauntlet_scores')
      .withIndex('by_game_milestone_player', (q: any) =>
        q.eq('game_id', game._id).eq('milestone_id', ag.milestone_id).eq('player_id', player._id),
      )
      .unique();
    if (!row) return { ok: false, reason: 'not_participant' };

    const safeScore = Math.max(0, Math.min(2000, Math.round(p_score)));
    // Consente penalità (-2 trappola) e combo alte Lv.4 ×2 di HpFunkyWizard (88 pt/incantesimo)
    const nextScore = Math.min(row.score + 200, safeScore);
    const safeProgress =
      p_progress !== undefined ? Math.max(0, Math.min(100, Math.round(p_progress * 10) / 10)) : row.progress;
    // Consente knockback legittimo (-1.5% / -2.5%) in Corsa ad Ostacoli finché la frazione non è chiusa
    const nextProgress = row.finished_leg ? 100 : safeProgress;
    const finishedLeg = Boolean(p_finished_leg || nextProgress >= 100 || row.finished_leg);
    const changed = nextScore !== row.score || nextProgress !== row.progress || finishedLeg !== row.finished_leg;
    if (changed) {
      await ctx.db.patch(row._id, {
        score: nextScore,
        progress: nextProgress,
        finished_leg: finishedLeg,
        updated_at: Date.now(),
      });
    }
    return { ok: true, score: nextScore, progress: nextProgress, finished_leg: finishedLeg };
  },
});

export const gauntletTabooAction = mutationGeneric({
  args: {
    p_token: v.optional(v.union(v.string(), v.null())),
    p_master_token: v.optional(v.union(v.string(), v.null())),
    p_action: v.union(v.literal('guessed'), v.literal('buzz'), v.literal('pass'), v.literal('next_turn')),
  },
  handler: async (ctx, { p_token, p_master_token, p_action }) => {
    let game: Doc<'games'> | null = null;
    let isMaster = false;
    let callerPlayer: Doc<'players'> | null = null;
    if (p_master_token) {
      game = await assertMaster(ctx, p_master_token);
      isMaster = true;
    } else if (p_token) {
      callerPlayer = await assertPlayer(ctx, p_token);
      game = await ctx.db.get(callerPlayer.game_id);
    }
    if (!game || game.phase !== 'gauntlet_live' || !game.active_gauntlet?.taboo_state) {
      throw new ConvexError('Partita Tabù non attiva');
    }
    if (game.paused) throw new ConvexError('Partita in pausa');

    const ag = game.active_gauntlet as AnyDoc;
    const ts = { ...ag.taboo_state };
    const activeIds: string[] = ts.active_team === 'A' ? ag.team_a_ids : ag.team_b_ids;
    const oppIds: string[] = ts.active_team === 'A' ? ag.team_b_ids : ag.team_a_ids;
    const clueIdx = ts.active_team === 'A' ? ts.clue_giver_idx_a : ts.clue_giver_idx_b;
    const clueGiverId = activeIds[clueIdx % Math.max(1, activeIds.length)];
    const now = Date.now();

    if (p_action === 'buzz') {
      if (!isMaster && (!callerPlayer || !oppIds.includes(callerPlayer._id))) {
        throw new ConvexError('Solo la squadra avversaria (o il Master) può premere il Buzzer Tabù!');
      }
      if (ts.active_team === 'A') {
        ts.pos_a = Math.max(0, ts.pos_a - 1);
        ts.buzzed_a += 1;
      } else {
        ts.pos_b = Math.max(0, ts.pos_b - 1);
        ts.buzzed_b += 1;
      }
      const nextCard = pickNextTabooCard(ts.used_card_ids);
      ts.current_card_id = nextCard;
      ts.used_card_ids = [...ts.used_card_ids.slice(-80), nextCard];
      await logEvent(ctx, game._id, 'taboo_buzz', { team: ts.active_team });
    } else if (p_action === 'guessed') {
      if (!isMaster && callerPlayer?._id !== clueGiverId) {
        throw new ConvexError('Solo il suggeritore attivo (o il Master) può confermare la parola indovinata');
      }
      if (ts.active_team === 'A') {
        ts.pos_a = Math.min(7, ts.pos_a + 1);
        ts.guessed_a += 1;
      } else {
        ts.pos_b = Math.min(7, ts.pos_b + 1);
        ts.guessed_b += 1;
      }
      if (clueGiverId) {
        const gsRow = await ctx.db
          .query('gauntlet_scores')
          .withIndex('by_game_milestone_player', (q: any) =>
            q.eq('game_id', game._id).eq('milestone_id', ag.milestone_id).eq('player_id', clueGiverId as Id<'players'>),
          )
          .unique();
        if (gsRow) {
          await ctx.db.patch(gsRow._id, { score: gsRow.score + 10, updated_at: now });
        }
      }
      const nextCard = pickNextTabooCard(ts.used_card_ids);
      ts.current_card_id = nextCard;
      ts.used_card_ids = [...ts.used_card_ids.slice(-80), nextCard];
    } else if (p_action === 'pass') {
      if (!isMaster && callerPlayer?._id !== clueGiverId) {
        throw new ConvexError('Solo il suggeritore attivo può passare la carta');
      }
      if (ts.passes_left <= 0) throw new ConvexError('Nessun passa rimasto in questo turno');
      ts.passes_left -= 1;
      const nextCard = pickNextTabooCard(ts.used_card_ids);
      ts.current_card_id = nextCard;
      ts.used_card_ids = [...ts.used_card_ids.slice(-80), nextCard];
    } else if (p_action === 'next_turn') {
      const canSwitch =
        isMaster ||
        callerPlayer?._id === clueGiverId ||
        (now >= (ts.turn_deadline ?? 0) && Boolean(callerPlayer && oppIds.includes(callerPlayer._id)));
      if (!canSwitch) {
        throw new ConvexError('Solo il Master, il suggeritore attivo o la squadra avversaria (a clessidra scaduta) possono cambiare turno');
      }
      if (ts.active_team === 'A') {
        ts.clue_giver_idx_a = (ts.clue_giver_idx_a + 1) % Math.max(1, ag.team_a_ids.length);
        ts.active_team = 'B';
      } else {
        ts.clue_giver_idx_b = (ts.clue_giver_idx_b + 1) % Math.max(1, ag.team_b_ids.length);
        ts.active_team = 'A';
      }
      // Escalation after halfway: 30s -> 20s (50–75%) -> 15s (75–100%), passes 3 -> 2
      const elapsedRatio = ag.started_at
        ? Math.max(0, (now - ag.started_at) / Math.max(30000, (ag.duration_sec ?? 120) * 1000))
        : 0;
      const turnMs = elapsedRatio >= 0.75 ? 15000 : elapsedRatio >= 0.5 ? 20000 : 30000;
      ts.passes_left = elapsedRatio >= 0.5 ? 2 : 3;
      ts.turn_started_at = now;
      ts.turn_deadline = Math.min(ag.deadline ?? now + turnMs, now + turnMs);
      const nextCard = pickNextTabooCard(ts.used_card_ids);
      ts.current_card_id = nextCard;
      ts.used_card_ids = [...ts.used_card_ids.slice(-80), nextCard];
    }

    await ctx.db.patch(game._id, {
      active_gauntlet: { ...ag, taboo_state: ts },
      updated_at: now,
    });
    return { ok: true, action: p_action, pos_a: ts.pos_a, pos_b: ts.pos_b, active_team: ts.active_team };
  },
});

export const masterFinishGauntlet = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.phase !== 'gauntlet_live' || !game.active_gauntlet) {
      throw new ConvexError('Nessun Guanto di Sfida live da chiudere');
    }
    const ag = game.active_gauntlet as AnyDoc;
    const isGold = Boolean(ag.is_gold);
    const isTeam = ag.resolved_mode === 'team_vs_team';
    const rows = await ctx.db
      .query('gauntlet_scores')
      .withIndex('by_game_milestone', (q: any) => q.eq('game_id', game._id).eq('milestone_id', ag.milestone_id))
      .collect();
    const rowByPlayer = new Map<string, AnyDoc>();
    for (const r of rows) rowByPlayer.set(r.player_id as string, r);

    const aIds: string[] = ag.team_a_ids ?? [];
    const bIds: string[] = ag.team_b_ids ?? [];
    let teamATotal = 0;
    let teamBTotal = 0;
    let teamANorm = 0;
    let teamBNorm = 0;

    if (ag.minigame === 'taboo' && ag.taboo_state) {
      const ts = ag.taboo_state;
      teamATotal = ts.pos_a * 10 + ts.guessed_a;
      teamBTotal = ts.pos_b * 10 + ts.guessed_b;
      teamANorm = teamATotal;
      teamBNorm = teamBTotal;
    } else if (ag.minigame === 'ostacoli') {
      const sumProgA = aIds.reduce((acc, id) => acc + (rowByPlayer.get(id)?.progress ?? 0), 0);
      const sumProgB = bIds.reduce((acc, id) => acc + (rowByPlayer.get(id)?.progress ?? 0), 0);
      teamATotal = Math.round(sumProgA + aIds.reduce((acc, id) => acc + (rowByPlayer.get(id)?.score ?? 0), 0));
      teamBTotal = Math.round(sumProgB + bIds.reduce((acc, id) => acc + (rowByPlayer.get(id)?.score ?? 0), 0));
      teamANorm = Math.round((sumProgA / Math.max(1, aIds.length)) * 10) / 10;
      teamBNorm = Math.round((sumProgB / Math.max(1, bIds.length)) * 10) / 10;
    } else {
      teamATotal = aIds.reduce((acc, id) => acc + (rowByPlayer.get(id)?.score ?? 0), 0);
      teamBTotal = bIds.reduce((acc, id) => acc + (rowByPlayer.get(id)?.score ?? 0), 0);
      teamANorm = Math.round((teamATotal / Math.max(1, aIds.length)) * 10) / 10;
      teamBNorm = Math.round((teamBTotal / Math.max(1, bIds.length)) * 10) / 10;
    }

    let winnerSide: 'A' | 'B' | 'tie' = 'tie';
    if (ag.minigame === 'ostacoli') {
      if (teamANorm > teamBNorm) winnerSide = 'A';
      else if (teamBNorm > teamANorm) winnerSide = 'B';
      else {
        // Tie-breaker equo per Staffetta sbilanciata: vince chi ha finito prima, poi la media score
        const allFinA = aIds.length > 0 && aIds.every((id) => Boolean(rowByPlayer.get(id)?.finished_leg));
        const allFinB = bIds.length > 0 && bIds.every((id) => Boolean(rowByPlayer.get(id)?.finished_leg));
        const lastTimeA = Math.max(0, ...aIds.map((id) => rowByPlayer.get(id)?.updated_at ?? 0));
        const lastTimeB = Math.max(0, ...bIds.map((id) => rowByPlayer.get(id)?.updated_at ?? 0));
        const avgScoreA = aIds.reduce((acc, id) => acc + (rowByPlayer.get(id)?.score ?? 0), 0) / Math.max(1, aIds.length);
        const avgScoreB = bIds.reduce((acc, id) => acc + (rowByPlayer.get(id)?.score ?? 0), 0) / Math.max(1, bIds.length);
        if (allFinA && allFinB && lastTimeA !== lastTimeB) {
          winnerSide = lastTimeA < lastTimeB ? 'A' : 'B';
        } else if (avgScoreA !== avgScoreB) {
          winnerSide = avgScoreA > avgScoreB ? 'A' : 'B';
        } else {
          winnerSide = 'tie';
        }
      }
    } else {
      winnerSide =
        teamANorm > teamBNorm ? 'A' : teamBNorm > teamANorm ? 'B' : teamATotal > teamBTotal ? 'A' : teamBTotal > teamATotal ? 'B' : 'tie';
    }

    const winIds = winnerSide === 'A' ? aIds : winnerSide === 'B' ? bIds : [];
    let mvpPlayerId: string | null = null;
    if (isTeam && winIds.length > 0) {
      mvpPlayerId = [...winIds].sort((id1, id2) => (rowByPlayer.get(id2)?.score ?? 0) - (rowByPlayer.get(id1)?.score ?? 0))[0] ?? null;
    }

    const awards: Array<{
      player_id: string;
      character_id: string;
      side: 'A' | 'B';
      score: number;
      d_premio: number;
      d_mana: number;
      is_mvp: boolean;
    }> = [];

    const allParticipants: Array<{ id: string; side: 'A' | 'B' }> = [
      ...aIds.map((id) => ({ id, side: 'A' as const })),
      ...bIds.map((id) => ({ id, side: 'B' as const })),
    ];

    for (const part of allParticipants) {
      const p = await ctx.db.get(part.id as Id<'players'>);
      if (!p) continue;
      const sc = rowByPlayer.get(part.id)?.score ?? 0;
      let dPremio = 0;
      let dMana = 0;
      const isMvp = isTeam && part.id === mvpPlayerId;
      if (winnerSide === 'tie') {
        dPremio = isTeam ? (isGold ? 7 : 5) : isGold ? 9 : 6;
        dMana = 3;
      } else if (part.side === winnerSide) {
        if (isTeam) {
          dPremio = (isGold ? 15 : 10) + (isMvp ? (isGold ? 4 : 3) : 0);
          dMana = isGold ? 6 : 4;
        } else {
          dPremio = isGold ? 18 : 12;
          dMana = isGold ? 7 : 5;
        }
      } else {
        dPremio = 0;
        dMana = isTeam ? 1 : 2;
      }
      await ctx.db.patch(p._id, { premio: p.premio + dPremio, mana: p.mana + dMana });
      awards.push({
        player_id: p._id,
        character_id: p.character_id,
        side: part.side,
        score: sc,
        d_premio: dPremio,
        d_mana: dMana,
        is_mvp: isMvp,
      });
    }

    const results = {
      winner_side: winnerSide,
      team_a_total: teamATotal,
      team_b_total: teamBTotal,
      team_a_norm: teamANorm,
      team_b_norm: teamBNorm,
      mvp_player_id: mvpPlayerId,
      awards,
    };

    await ctx.db.patch(game._id, {
      paused: false,
      paused_at: null,
      phase: 'gauntlet_results',
      active_gauntlet: { ...ag, results },
      updated_at: Date.now(),
    });
    const winnerAward =
      winnerSide !== 'tie' && !isTeam ? awards.find((a) => a.side === winnerSide) : null;
    await logEvent(ctx, game._id, 'gauntlet_finished', {
      milestone_id: ag.milestone_id,
      minigame: ag.minigame,
      mode: ag.resolved_mode ?? (isTeam ? 'team_vs_team' : 'one_vs_one'),
      winner_side: winnerSide,
      winner_character: winnerAward?.character_id ?? null,
      is_gold: isGold,
    });
    return { ok: true, results };
  },
});

export const masterCloseGauntlet = mutationGeneric({
  args: { p_master_token: v.string() },
  handler: async (ctx, { p_master_token }) => {
    const game = await assertMaster(ctx, p_master_token);
    if (game.phase !== 'gauntlet_results' || !game.active_gauntlet) {
      throw new ConvexError('Nessun risultato Guanto di Sfida da chiudere');
    }
    const ag = game.active_gauntlet as AnyDoc;
    const cfg = getGameConfig(game);
    const players = await ctx.db.query('players').withIndex('by_game', (q: any) => q.eq('game_id', game._id)).collect();

    // Verifica se è stato superato un altro traguardo intermedio non ancora attivato
    if (players.length >= 2) {
      const milestones = getMilestones(game);
      const posMap = computeBoardPositionsServer(players, game.completed_rounds, cfg.totalRounds);
      const nextCrossed = milestones
        .filter((m) => !m.triggered && players.some((p) => (posMap[p._id] ?? 0) >= m.tile))
        .sort((a, b) => a.tile - b.tile)[0];
      if (nextCrossed) {
        const eligible = players
          .filter((p) => (posMap[p._id] ?? 0) >= nextCrossed.tile)
          .sort((a, b) => b.premio - a.premio || b.mana - a.mana);
        const activator = eligible[0];
        const updatedMilestones = milestones.map((m) =>
          m.id === nextCrossed.id ? { ...m, triggered: true, triggered_by: activator._id } : m,
        );
        await ctx.db.patch(game._id, {
          phase: 'gauntlet_setup',
          milestones: updatedMilestones,
          active_gauntlet: {
            milestone_id: nextCrossed.id,
            tile: nextCrossed.tile,
            kind: nextCrossed.kind,
            is_gold: nextCrossed.kind === 'gold',
            resolved_mode: nextCrossed.kind === 'gold' ? null : nextCrossed.kind,
            activator_id: activator._id,
            opponent_id: null,
            team_a_ids: [activator._id],
            team_b_ids: [],
            minigame: null,
            setup_step: 'choose_mode_rivals',
            duration_sec: Math.max(30, Math.min(300, Math.floor(game.gauntlet_duration_sec ?? 120))),
            tutorial_deadline: null,
            started_at: null,
            deadline: null,
            return_stage: ag.return_stage,
            return_round: ag.return_round,
            return_final: ag.return_final,
            taboo_state: null,
            results: null,
          },
          updated_at: Date.now(),
        });
        await logEvent(ctx, game._id, 'gauntlet_triggered', {
          milestone_id: nextCrossed.id,
          tile: nextCrossed.tile,
          kind: nextCrossed.kind,
          activator_character: activator.character_id,
        });
        return { ok: true, phase: 'gauntlet_setup', milestone: nextCrossed.id };
      }
    }

    if (ag.return_final) {
      await ctx.db.patch(game._id, {
        phase: 'final_ceremony',
        active_gauntlet: null,
        reveal_kind: 'final',
        reveal_step: 0,
        revealed_player_ids: [],
        prev_phase: null,
        prev_reveal_kind: null,
        prev_reveal_step: null,
        prev_revealed_player_ids: [],
        updated_at: Date.now(),
      });
      await logEvent(ctx, game._id, 'final_ceremony_started', {});
      return { ok: true, phase: 'final_ceremony' };
    }

    await ctx.db.patch(game._id, {
      phase: 'round_intro',
      stage: ag.return_stage,
      round: ag.return_round,
      active_gauntlet: null,
      q_index: 0,
      q_kind: 'normal',
      qkey: null,
      q_prep_deadline: null,
      q_opened_at: null,
      q_deadline: null,
      q_closed_deadline: null,
      round_topic_pool: [],
      round_used_topics: [],
      pool_picker_player_id: null,
      pool_pick_deadline: null,
      minigame_tutorial_deadline: null,
      reveal_kind: null,
      reveal_step: 0,
      prev_phase: null,
      prev_reveal_kind: null,
      prev_reveal_step: null,
      current_power_event_id: null,
      updated_at: Date.now(),
    });
    return { ok: true, stage: ag.return_stage, round: ag.return_round };
  },
});
