import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export default defineSchema({
  games: defineTable({
    code: v.string(),
    phase: v.union(
      v.literal('lobby'),
      v.literal('opening_countdown'),
      v.literal('opening_live'),
      v.literal('opening_ceremony'),
      v.literal('round_intro'),
      v.literal('round_topic_pool'),
      v.literal('topic_pick'),
      v.literal('question_prep'),
      v.literal('minigame_tutorial'),
      v.literal('question_live'),
      v.literal('question_closed'),
      v.literal('round_results'),
      v.literal('mana_window'),
      v.literal('power_playing'),
      v.literal('gift_reverse'),
      v.literal('overall_reveal'),
      v.literal('final_ceremony'),
      v.literal('gauntlet_setup'),
      v.literal('gauntlet_tutorial'),
      v.literal('gauntlet_live'),
      v.literal('gauntlet_results'),
      v.literal('finished'),
    ),
    stage: v.number(),
    round: v.number(),
    q_index: v.number(),
    q_kind: v.union(v.literal('normal'), v.literal('shot'), v.literal('minigame')),
    qkey: v.union(v.string(), v.null()),
    shot_seq: v.number(),
    q_prep_deadline: v.union(v.number(), v.null()),
    q_opened_at: v.union(v.number(), v.null()),
    q_deadline: v.union(v.number(), v.null()),
    q_closed_deadline: v.optional(v.union(v.number(), v.null())),
    q_duration_ms: v.optional(v.number()),
    reveal_kind: v.union(v.literal('round'), v.literal('overall'), v.literal('final'), v.null()),
    reveal_step: v.number(),
    reveal_order: v.optional(v.union(v.literal('bottom_up'), v.literal('top_down'))),
    revealed_player_ids: v.optional(v.array(v.string())),
    prev_revealed_player_ids: v.optional(v.array(v.string())),
    mana_window_seq: v.number(),
    mana_window_until: v.union(v.number(), v.null()),
    last_mana_round_key: v.union(v.string(), v.null()),
    boost_player_id: v.union(v.string(), v.null()),
    boost_player_ids: v.optional(v.array(v.string())),
    boost_round_key: v.union(v.string(), v.null()),
    current_power_event_id: v.union(v.string(), v.null()),
    prev_phase: v.union(v.string(), v.null()),
    prev_reveal_kind: v.union(v.literal('round'), v.literal('overall'), v.literal('final'), v.null()),
    prev_reveal_step: v.union(v.number(), v.null()),
    power_return_phase: v.optional(v.union(v.string(), v.null())),
    power_return_reveal_kind: v.optional(v.union(v.literal('round'), v.literal('overall'), v.literal('final'), v.null())),
    power_return_reveal_step: v.optional(v.union(v.number(), v.null())),
    power_return_revealed_ids: v.optional(v.union(v.array(v.string()), v.null())),
    paused: v.boolean(),
    paused_at: v.union(v.number(), v.null()),
    completed_rounds: v.number(),
    stages_count: v.optional(v.number()),
    rounds_per_stage: v.optional(v.number()),
    quizzes_per_round: v.optional(v.number()),
    include_final: v.optional(v.boolean()),
    mana_threshold: v.optional(v.number()),
    round_time_sec: v.optional(v.number()),
    include_minigame: v.optional(v.boolean()),
    last_question_winner_id: v.optional(v.union(v.string(), v.null())),
    topic_picker_player_id: v.optional(v.union(v.string(), v.null())),
    topic_pick_deadline: v.optional(v.union(v.number(), v.null())),
    topic_pick_kind: v.optional(v.union(v.literal('normal'), v.literal('minigame'), v.null())),
    gift_reverse_threshold: v.optional(v.number()),
    gift_reverse_t2: v.optional(v.number()),
    gift_reverse_t3: v.optional(v.number()),
    gift_reverse_tier: v.optional(v.union(v.number(), v.null())),
    gift_reverse_targets: v.optional(v.array(v.string())),
    gift_reverse_caster_id: v.optional(v.union(v.string(), v.null())),
    gift_reverse_started_at: v.optional(v.union(v.number(), v.null())),
    gift_reverse_return_phase: v.optional(v.union(v.string(), v.null())),
    gift_reverse_resource: v.optional(v.union(v.literal('premio'), v.literal('mana'), v.null())),
    gift_reverse_stolen: v.optional(v.union(v.number(), v.null())),
    gr_step_pct: v.optional(v.number()),
    opening_winner_id: v.optional(v.union(v.string(), v.null())),
    round_topic_pool: v.optional(v.array(v.string())),
    round_used_topics: v.optional(v.array(v.string())),
    pool_picker_player_id: v.optional(v.union(v.string(), v.null())),
    pool_pick_deadline: v.optional(v.union(v.number(), v.null())),
    minigame_tutorial_deadline: v.optional(v.union(v.number(), v.null())),
    opening_puzzle_id: v.optional(v.union(v.string(), v.null())),
    opening_order: v.optional(v.union(v.array(v.number()), v.null())),
    opening_started_at: v.optional(v.union(v.number(), v.null())),
    opening_deadline: v.optional(v.union(v.number(), v.null())),
    opening_results: v.optional(v.any()),
    custom_mode: v.optional(v.boolean()),
    declared_players_count: v.optional(v.number()),
    enabled_character_ids: v.optional(v.array(v.string())),
    milestones: v.optional(
      v.array(
        v.object({
          id: v.string(),
          tile: v.number(),
          kind: v.union(v.literal('one_vs_one'), v.literal('team_vs_team'), v.literal('gold')),
          triggered: v.boolean(),
          triggered_by: v.union(v.string(), v.null()),
        }),
      ),
    ),
    gauntlet_duration_sec: v.optional(v.number()),
    active_gauntlet: v.optional(v.any()),
    created_at: v.number(),
    updated_at: v.number(),
    // Campi server-only: MAI restituiti dalle query pubbliche
    master_token: v.string(),
    pin_salt: v.string(),
    pin_hash: v.string(),
    failed_attempts: v.number(),
    locked_until: v.union(v.number(), v.null()),
  })
    .index('by_code', ['code'])
    .index('by_master_token', ['master_token']),

  players: defineTable({
    game_id: v.id('games'),
    character_id: v.string(),
    premio: v.number(),
    mana: v.number(),
    gift_reverse: v.optional(v.number()),
    gr_streak: v.optional(v.number()),
    connected: v.boolean(),
    last_seen: v.number(),
    power_used_window: v.union(v.number(), v.null()),
    power_used_round_key: v.optional(v.union(v.string(), v.null())),
    answered_qkey: v.union(v.string(), v.null()),
    chosen_level_qkey: v.union(v.string(), v.null()),
    // Token privato server-only: MAI restituito nello snapshot pubblico
    token: v.string(),
  })
    .index('by_game', ['game_id'])
    .index('by_game_char', ['game_id', 'character_id'])
    .index('by_token', ['token']),

  round_plan: defineTable({
    game_id: v.id('games'),
    stage: v.number(),
    round: v.number(),
    q_index: v.number(),
    theme: v.string(),
    q_basic: v.string(),
    q_medium: v.string(),
    q_advanced: v.string(),
    opt_order_basic: v.array(v.number()),
    opt_order_medium: v.array(v.number()),
    opt_order_advanced: v.array(v.number()),
  })
    .index('by_game', ['game_id'])
    .index('by_game_slot', ['game_id', 'stage', 'round', 'q_index']),

  used_shots: defineTable({
    game_id: v.id('games'),
    qkey: v.string(),
    question_id: v.string(),
    opt_order: v.array(v.number()),
    caster_id: v.id('players'),
  })
    .index('by_game', ['game_id'])
    .index('by_game_qkey', ['game_id', 'qkey']),

  live_question: defineTable({
    game_id: v.id('games'),
    qkey: v.string(),
    kind: v.union(v.literal('normal'), v.literal('shot'), v.literal('minigame')),
    theme: v.string(),
    variants: v.any(),
    correct_reveal: v.any(),
    updated_at: v.number(),
  }).index('by_game', ['game_id']),

  minigame_plan: defineTable({
    game_id: v.id('games'),
    stage: v.number(),
    round: v.number(),
    minigame_id: v.string(),
    minigame_type: v.string(),
  })
    .index('by_game', ['game_id'])
    .index('by_game_round', ['game_id', 'stage', 'round']),

  question_choices: defineTable({
    game_id: v.id('games'),
    player_id: v.id('players'),
    qkey: v.string(),
    level: v.union(v.literal('basic'), v.literal('medium'), v.literal('advanced')),
    chosen_at: v.number(),
  })
    .index('by_game_qkey', ['game_id', 'qkey'])
    .index('by_player_qkey', ['game_id', 'player_id', 'qkey']),

  answers: defineTable({
    game_id: v.id('games'),
    player_id: v.id('players'),
    stage: v.number(),
    round: v.number(),
    qkey: v.string(),
    level: v.union(v.literal('basic'), v.literal('medium'), v.literal('advanced'), v.literal('extreme')),
    choice: v.union(v.number(), v.null()),
    correct: v.boolean(),
    elapsed_ms: v.number(),
    minidoni: v.number(),
    premio_awarded: v.optional(v.number()),
    mana_awarded: v.optional(v.number()),
    speed_rank: v.optional(v.union(v.number(), v.null())),
    gr_before: v.optional(v.number()),
    gr_streak_before: v.optional(v.number()),
    answered_at: v.number(),
  })
    .index('by_game_qkey', ['game_id', 'qkey'])
    .index('by_player_qkey', ['game_id', 'player_id', 'qkey'])
    .index('by_game_round', ['game_id', 'stage', 'round']),

  round_stats: defineTable({
    game_id: v.id('games'),
    player_id: v.id('players'),
    stage: v.number(),
    round: v.number(),
    minidoni: v.number(),
    total_ms: v.number(),
    answered: v.number(),
    correct_count: v.optional(v.number()),
    rank: v.union(v.number(), v.null()),
    speed_rank: v.union(v.number(), v.null()),
    premio_gain: v.number(),
    mana_gain: v.number(),
  })
    .index('by_game_round', ['game_id', 'stage', 'round'])
    .index('by_game_player_round', ['game_id', 'player_id', 'stage', 'round']),

  power_events: defineTable({
    game_id: v.id('games'),
    caster_id: v.id('players'),
    power_id: v.string(),
    copied_power: v.union(v.string(), v.null()),
    targets: v.array(v.string()),
    status: v.union(v.literal('queued'), v.literal('playing'), v.literal('done')),
    result: v.any(),
    created_at: v.number(),
  }).index('by_game', ['game_id']),

  event_log: defineTable({
    game_id: v.id('games'),
    type: v.string(),
    payload: v.any(),
    created_at: v.number(),
  }).index('by_game', ['game_id']),

  opening_submissions: defineTable({
    game_id: v.id('games'),
    player_id: v.id('players'),
    sequence: v.array(v.number()),
    accuracy: v.number(),
    correct: v.boolean(),
    elapsed_ms: v.number(),
    submitted_at: v.number(),
  })
    .index('by_game', ['game_id'])
    .index('by_game_player', ['game_id', 'player_id']),

  custom_characters: defineTable({
    game_id: v.id('games'),
    char_id: v.string(),
    name: v.string(),
    short_name: v.string(),
    power_name: v.string(),
    power_desc: v.string(),
    color: v.string(),
    accent_color: v.string(),
    avatar_storage_id: v.optional(v.union(v.id('_storage'), v.null())),
    portrait_storage_id: v.optional(v.union(v.id('_storage'), v.null())),
    avatar_data_url: v.optional(v.union(v.string(), v.null())),
    power_archetype: v.union(
      v.literal('steal_one'),
      v.literal('steal_all'),
      v.literal('erase_three'),
      v.literal('gift_ally'),
      v.literal('anti_leader'),
      v.literal('drain_mana'),
      v.literal('time_boost'),
    ),
    power_param: v.number(),
    sort_order: v.number(),
    created_at: v.number(),
  })
    .index('by_game', ['game_id'])
    .index('by_game_char', ['game_id', 'char_id']),

  gauntlet_scores: defineTable({
    game_id: v.id('games'),
    milestone_id: v.string(),
    player_id: v.id('players'),
    side: v.union(v.literal('A'), v.literal('B')),
    score: v.number(),
    progress: v.number(),
    leg_index: v.number(),
    finished_leg: v.boolean(),
    updated_at: v.number(),
  })
    .index('by_game_milestone', ['game_id', 'milestone_id'])
    .index('by_game_milestone_player', ['game_id', 'milestone_id', 'player_id']),
});
