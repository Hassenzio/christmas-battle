export type CharacterId =
  | 'giovanni'
  | 'elvira'
  | 'roberto'
  | 'angelo'
  | 'salvatore'
  | 'marco'
  | 'humberto';

export type GamePhase =
  | 'lobby'
  | 'opening_countdown'
  | 'opening_live'
  | 'opening_ceremony'
  | 'round_intro'
  | 'round_topic_pool'
  | 'topic_pick'
  | 'question_prep'
  | 'minigame_tutorial'
  | 'question_live'
  | 'question_closed'
  | 'round_results'
  | 'mana_window'
  | 'power_playing'
  | 'gift_reverse'
  | 'overall_reveal'
  | 'final_ceremony'
  | 'finished';

export type QuizLevel = 'basic' | 'medium' | 'advanced';
export type AnyLevel = QuizLevel | 'extreme';

export interface Character {
  id: CharacterId;
  name: string;
  short_name: string;
  power_name: string;
  power_desc: string;
  color: string;
  accent_color: string;
  sort_order: number;
}

export interface Game {
  id: string;
  code: string;
  phase: GamePhase;
  stage: number;
  round: number;
  q_index: number;
  q_kind: 'normal' | 'shot' | 'minigame';
  qkey: string | null;
  shot_seq: number;
  q_prep_deadline: string | null;
  q_opened_at: string | null;
  q_deadline: string | null;
  q_closed_deadline?: string | null;
  reveal_kind: 'round' | 'overall' | 'final' | null;
  reveal_step: number;
  reveal_order?: 'bottom_up' | 'top_down';
  revealed_player_ids?: string[];
  mana_window_seq: number;
  mana_window_until: string | null;
  last_mana_round_key: string | null;
  boost_player_id: string | null;
  boost_player_ids?: string[];
  boost_round_key: string | null;
  current_power_event_id: string | null;
  prev_phase?: string | null;
  paused: boolean;
  paused_at: string | null;
  completed_rounds: number;
  stages_count?: number;
  rounds_per_stage?: number;
  quizzes_per_round?: number;
  include_final?: boolean;
  mana_threshold?: number;
  round_time_sec?: number;
  include_minigame?: boolean;
  last_question_winner_id?: string | null;
  topic_picker_player_id?: string | null;
  topic_pick_deadline?: string | null;
  topic_pick_kind?: 'normal' | 'minigame' | null;
  gift_reverse_threshold?: number;
  gift_reverse_t2?: number;
  gift_reverse_t3?: number;
  gift_reverse_tier?: number | null;
  gift_reverse_targets?: string[];
  gift_reverse_caster_id?: string | null;
  gift_reverse_started_at?: string | null;
  gift_reverse_resource?: 'premio' | 'mana' | null;
  gift_reverse_stolen?: number | null;
  gr_step_pct?: number;
  opening_winner_id?: string | null;
  round_topic_pool?: string[];
  round_used_topics?: string[];
  pool_picker_player_id?: string | null;
  pool_pick_deadline?: string | null;
  minigame_tutorial_deadline?: string | null;
  opening_puzzle_id?: string | null;
  opening_started_at?: string | null;
  opening_deadline?: string | null;
  opening_results?: OpeningResultEntry[] | null;
  slots_per_round?: number;
  total_rounds?: number;
  created_at: string;
  updated_at: string;
}

export interface Player {
  id: string;
  game_id: string;
  character_id: CharacterId;
  premio: number;
  mana: number;
  gift_reverse?: number;
  gr_streak?: number;
  connected: boolean;
  last_seen: string;
  power_used_window: number | null;
  power_used_round_key?: string | null;
  answered_qkey: string | null;
  chosen_level_qkey: string | null;
}

export interface QuestionVariant {
  text: string;
  options: [string, string, string, string];
  text_en?: string;
  options_en?: [string, string, string, string];
}

export interface LiveQuestion {
  game_id: string;
  qkey: string;
  kind: 'normal' | 'shot' | 'minigame';
  theme: string;
  variants: Record<string, any> | null;
  correct_reveal: Partial<Record<AnyLevel, number>> | null;
  updated_at: string;
}

export interface RoundStat {
  game_id: string;
  player_id: string;
  stage: number;
  round: number;
  minidoni: number;
  total_ms: number;
  answered: number;
  correct_count?: number;
  rank: number | null;
  speed_rank: number | null;
  premio_gain: number;
  mana_gain: number;
}

export interface PowerDelta {
  premio: number;
  mana: number;
}

export interface PowerImpact {
  player_id: string;
  character_id: CharacterId;
  role: 'caster' | 'target';
  premio_before: number;
  premio_after: number;
  d_premio: number;
  mana_before: number;
  mana_after: number;
  d_mana: number;
}

export interface PowerEventResult {
  deltas: Record<string, PowerDelta>;
  impacts?: PowerImpact[];
  summary: string;
  effective_power: CharacterId;
  correct_index?: number;
}

export interface PowerEvent {
  id: string;
  game_id: string;
  caster_id: string;
  power_id: CharacterId;
  copied_power: CharacterId | null;
  targets: string[];
  status: 'queued' | 'playing' | 'done';
  result: PowerEventResult | null;
  created_at: string;
}

export interface EventLogItem {
  id: string;
  game_id: string;
  type: string;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface MyAnswer {
  qkey: string;
  level: AnyLevel;
  choice: number | null;
  correct: boolean | null;
  elapsed_ms: number;
  minidoni: number | null;
  premio_awarded?: number | null;
  mana_awarded?: number | null;
  speed_rank?: number | null;
}

export interface MeInfo {
  id: string;
  character_id: CharacterId;
  premio: number;
  mana: number;
  gift_reverse?: number;
  gr_streak?: number;
  allowed_ms: number;
  chosen_level: QuizLevel | null;
  answer: MyAnswer | null;
}

export interface MasterPreview {
  qkey: string;
  kind: 'normal' | 'shot';
  theme: string;
  variants: Partial<Record<AnyLevel, QuestionVariant>>;
  correct: Partial<Record<AnyLevel, number>>;
}

export interface OpeningTile {
  idx: number;
  emoji: string;
  label_it: string;
  label_en: string;
}

export interface OpeningPuzzleView {
  id: string;
  emoji: string;
  title_it: string;
  title_en: string;
  prompt_it: string | null;
  prompt_en: string | null;
  tiles: OpeningTile[] | null;
}

export interface OpeningResultEntry {
  player_id: string;
  character_id: CharacterId;
  rank: number;
  accuracy: number;
  correct: boolean;
  elapsed_ms: number;
  answered: boolean;
  gifts_awarded: number;
  tile: number;
}

export interface MyOpeningSubmission {
  sequence: number[];
  accuracy: number;
  correct: boolean;
  elapsed_ms: number;
}

export interface Snapshot {
  server_time: string;
  role: 'master' | 'player' | 'spectator';
  game: Game;
  characters: Character[];
  players: Player[];
  live_question: LiveQuestion | null;
  round_stats: RoundStat[];
  power_events: PowerEvent[];
  events: EventLogItem[];
  answered_count: number;
  chosen_count?: number;
  opening_puzzle?: OpeningPuzzleView | null;
  opening_submitted_count?: number;
  my_opening?: MyOpeningSubmission | null;
  me: MeInfo | null;
  master_preview: MasterPreview | null;
}
