import { convexHttpClient, fnRef } from './convexClient';
import type { CharacterId, QuizLevel, Snapshot } from './types';

function requireClient() {
  if (!convexHttpClient) {
    throw new Error('Configurazione Convex mancante (VITE_CONVEX_URL).');
  }
  return convexHttpClient;
}

function unwrapConvexError(err: unknown): Error {
  if (err && typeof err === 'object' && 'data' in err) {
    const data = (err as { data?: unknown }).data;
    if (typeof data === 'string' && data.trim().length > 0) {
      return new Error(data);
    }
  }
  return err instanceof Error ? err : new Error(String(err));
}

async function callMutation<T>(ref: typeof fnRef.createGame, args: Record<string, unknown> = {}): Promise<T> {
  const client = requireClient();
  try {
    return (await client.mutation(ref, args)) as T;
  } catch (err) {
    throw unwrapConvexError(err);
  }
}

async function callQuery<T>(ref: typeof fnRef.serverTime, args: Record<string, unknown> = {}): Promise<T> {
  const client = requireClient();
  try {
    return (await client.query(ref, args)) as T;
  } catch (err) {
    throw unwrapConvexError(err);
  }
}

export const api = {
  serverTime: (nonce?: number) =>
    callQuery<string>(fnRef.serverTime, nonce !== undefined ? { nonce } : {}),
  lookupGameByCode: (code: string) =>
    callQuery<string | null>(fnRef.lookupGameByCode, { code: code.trim().toUpperCase() }),
  getSnapshot: (gameId: string, token?: string | null) =>
    callQuery<Snapshot>(fnRef.getSnapshot, { game_id: gameId, token: token ?? null }),
  createGame: (
    pin: string,
    config?: {
      stagesCount?: number;
      roundsPerStage?: number;
      quizzesPerRound?: number;
      includeFinal?: boolean;
      manaThreshold?: number;
      roundTimeSec?: number;
      includeMinigame?: boolean;
      giftReverseThreshold?: number;
      giftReverseT2?: number;
      giftReverseT3?: number;
      grStepPct?: number;
      customMode?: boolean;
      declaredPlayersCount?: number;
      enabledCharacterIds?: string[];
      milestones?: Array<{ id: string; tile: number; kind: 'one_vs_one' | 'team_vs_team' | 'gold' }>;
      gauntletDurationSec?: number;
    },
  ) =>
    callMutation<{ game_id: string; code: string; master_token: string }>(fnRef.createGame, {
      p_pin: pin,
      p_stages_count: config?.stagesCount,
      p_rounds_per_stage: config?.roundsPerStage,
      p_quizzes_per_round: config?.quizzesPerRound,
      p_include_final: config?.includeFinal,
      p_mana_threshold: config?.manaThreshold,
      p_round_time_sec: config?.roundTimeSec,
      p_include_minigame: config?.includeMinigame,
      p_gift_reverse_threshold: config?.giftReverseThreshold,
      p_gift_reverse_t2: config?.giftReverseT2,
      p_gift_reverse_t3: config?.giftReverseT3,
      p_gr_step_pct: config?.grStepPct,
      p_custom_mode: config?.customMode,
      p_declared_players_count: config?.declaredPlayersCount,
      p_enabled_character_ids: config?.enabledCharacterIds,
      p_milestones: config?.milestones,
      p_gauntlet_duration_sec: config?.gauntletDurationSec,
    }),
  masterLogin: async (code: string, pin: string) => {
    const res = await callMutation<
      | { ok: true; game_id: string; code: string; master_token: string }
      | { ok: false; error: string }
    >(fnRef.masterLogin, { p_code: code, p_pin: pin });
    if (!res.ok) throw new Error(res.error);
    return { game_id: res.game_id, code: res.code, master_token: res.master_token };
  },
  joinGame: (code: string, characterId: CharacterId, token?: string | null) =>
    callMutation<{
      game_id: string;
      player_id: string;
      character_id: CharacterId;
      token: string;
      rejoined: boolean;
    }>(fnRef.joinGame, {
      p_code: code,
      p_character_id: characterId,
      p_token: token ?? null,
    }),
  reclaimSlot: (code: string, characterId: CharacterId, reclaimToken: string) =>
    callMutation<{
      game_id: string;
      player_id: string;
      character_id: CharacterId;
      token: string;
      rejoined: boolean;
    }>(fnRef.reclaimSlot, {
      p_code: code,
      p_character_id: characterId,
      p_reclaim_token: reclaimToken,
    }),
  heartbeat: (token: string) =>
    callMutation<{ ok: boolean; server_time: string }>(fnRef.heartbeat, { p_token: token }),
  chooseLevel: (token: string, level: QuizLevel) =>
    callMutation<{ ok: boolean; level: QuizLevel }>(fnRef.chooseLevel, { p_token: token, p_level: level }),
  // FIX A1: non restituisce più correct / correct_index / minidoni finché la domanda è live
  submitAnswer: (token: string, choice: number) =>
    callMutation<{ ok: boolean; level: string; elapsed_ms: number }>(fnRef.submitAnswer, {
      p_token: token,
      p_choice: choice,
    }),
  usePower: (token: string, targets: string[], copiedPower?: CharacterId | null) =>
    callMutation<{ ok: boolean; event_id: string; shot?: boolean; summary?: string }>(fnRef.usePower, {
      p_token: token,
      p_targets: targets,
      p_copied_power: copiedPower ?? null,
    }),
  finishPowerAnimation: (gameId: string, eventId: string) =>
    callMutation<{ ok: boolean; already_done: boolean }>(fnRef.finishPowerAnimation, {
      p_game_id: gameId,
      p_event_id: eventId,
    }),
  masterResetSlot: (masterToken: string, characterId: CharacterId) =>
    callMutation<{ ok: boolean; mode: 'freed' | 'reset'; reclaim_token?: string }>(fnRef.masterResetSlot, {
      p_master_token: masterToken,
      p_character_id: characterId,
    }),
  masterStart: (masterToken: string) =>
    callMutation<{ ok: boolean }>(fnRef.masterStart, { p_master_token: masterToken }),
  masterStartOpening: (masterToken: string) =>
    callMutation<{ ok: boolean; puzzle_id: string }>(fnRef.masterStartOpening, { p_master_token: masterToken }),
  masterLaunchOpening: (masterToken: string) =>
    callMutation<{ ok: boolean; duration_sec?: number; already_live?: boolean }>(fnRef.masterLaunchOpening, {
      p_master_token: masterToken,
    }),
  submitOpening: (token: string, sequence: number[]) =>
    callMutation<{ ok: boolean; accuracy: number; correct: boolean; elapsed_ms: number }>(fnRef.submitOpening, {
      p_token: token,
      p_sequence: sequence,
    }),
  masterCloseOpening: (masterToken: string) =>
    callMutation<{ ok: boolean; already_closed?: boolean; results: unknown[] }>(fnRef.masterCloseOpening, {
      p_master_token: masterToken,
    }),
  masterFinishOpening: (masterToken: string) =>
    callMutation<{ ok: boolean; already_done?: boolean }>(fnRef.masterFinishOpening, {
      p_master_token: masterToken,
    }),
  masterSetRoundTime: (masterToken: string, seconds: number) =>
    callMutation<{ ok: boolean; round_time_sec: number }>(fnRef.masterSetRoundTime, {
      p_master_token: masterToken,
      p_seconds: seconds,
    }),
  masterSetGrStepPct: (masterToken: string, stepPct: number) =>
    callMutation<{ ok: boolean; gr_step_pct: number }>(fnRef.masterSetGrStepPct, {
      p_master_token: masterToken,
      p_step_pct: stepPct,
    }),
  masterPrepare: (masterToken: string) =>
    callMutation<{ ok: boolean; phase?: string; qkey: string; theme: string; kind?: string; picker_id?: string }>(fnRef.masterPrepare, { p_master_token: masterToken }),
  toggleRoundPoolTopic: (token: string, theme: string) =>
    callMutation<{ ok: boolean; pool: string[] }>(fnRef.toggleRoundPoolTopic, { p_token: token, p_theme: theme }),
  confirmRoundTopicPool: (token: string, themes?: string[]) =>
    callMutation<{ ok: boolean; pool: string[]; qkey: string; theme: string }>(fnRef.confirmRoundTopicPool, {
      p_token: token,
      p_themes: themes,
    }),
  masterResolveTopicPool: (masterToken: string, themes?: string[]) =>
    callMutation<{ ok: boolean; skipped?: boolean; pool?: string[]; qkey?: string; theme?: string }>(
      fnRef.masterResolveTopicPool,
      { p_master_token: masterToken, p_themes: themes },
    ),
  chooseTopic: (token: string, choice: string) =>
    callMutation<{ ok: boolean; qkey: string; theme: string; kind: 'normal' | 'minigame'; chosen: string }>(fnRef.chooseTopic, {
      p_token: token,
      p_choice: choice,
    }),
  masterResolveTopic: (masterToken: string, choice?: string | null) =>
    callMutation<{ ok: boolean; skipped?: boolean; qkey?: string; theme?: string; kind?: string; chosen?: string }>(fnRef.masterResolveTopic, {
      p_master_token: masterToken,
      p_choice: choice ?? null,
    }),
  masterGo: (masterToken: string) =>
    callMutation<{ ok: boolean; duration_sec: number; kind?: string }>(fnRef.masterGo, { p_master_token: masterToken }),
  masterStartMinigame: (masterToken: string) =>
    callMutation<{ ok: boolean; duration_sec?: number; already_live?: boolean }>(fnRef.masterStartMinigame, {
      p_master_token: masterToken,
    }),
  submitMinigame: (token: string, solved: boolean) =>
    callMutation<{ ok: boolean; level: string; elapsed_ms: number; solved: boolean }>(fnRef.submitMinigame, {
      p_token: token,
      p_solved: solved,
    }),
  masterClose: (masterToken: string) =>
    callMutation<{ ok: boolean; correct_reveal: Record<string, number> }>(fnRef.masterClose, {
      p_master_token: masterToken,
    }),
  masterRedoQuestion: (masterToken: string) =>
    callMutation<{ ok: boolean; qkey: string }>(fnRef.masterRedoQuestion, { p_master_token: masterToken }),
  masterFinishRound: (masterToken: string) =>
    callMutation<{ ok: boolean; multiplier: number }>(fnRef.masterFinishRound, { p_master_token: masterToken }),
  masterSetRevealOrder: (masterToken: string, order: 'bottom_up' | 'top_down') =>
    callMutation<{ ok: boolean; reveal_order: 'bottom_up' | 'top_down' }>(fnRef.masterSetRevealOrder, {
      p_master_token: masterToken,
      p_order: order,
    }),
  masterRevealNext: (masterToken: string, playerId?: string | null) =>
    callMutation<{ ok: boolean; reveal_step: number; total: number; revealed_id?: string | null }>(
      fnRef.masterRevealNext,
      { p_master_token: masterToken, p_player_id: playerId ?? null },
    ),
  masterShowOverall: (masterToken: string) =>
    callMutation<{ ok: boolean }>(fnRef.masterShowOverall, { p_master_token: masterToken }),
  masterCloseOverall: (masterToken: string) =>
    callMutation<{ ok: boolean; phase: string }>(fnRef.masterCloseOverall, { p_master_token: masterToken }),
  masterSetManaThreshold: (masterToken: string, threshold: number) =>
    callMutation<{ ok: boolean; mana_threshold: number }>(fnRef.masterSetManaThreshold, {
      p_master_token: masterToken,
      p_threshold: threshold,
    }),
  masterSetGiftReverseThreshold: (masterToken: string, threshold: number) =>
    callMutation<{ ok: boolean; gift_reverse_threshold: number; gift_reverse_t2: number; gift_reverse_t3: number }>(
      fnRef.masterSetGiftReverseThreshold,
      { p_master_token: masterToken, p_threshold: threshold },
    ),
  masterSetGiftReverseThresholds: (masterToken: string, t1: number, t2: number, t3: number) =>
    callMutation<{ ok: boolean; t1: number; t2: number; t3: number }>(fnRef.masterSetGiftReverseThresholds, {
      p_master_token: masterToken,
      p_t1: t1,
      p_t2: t2,
      p_t3: t3,
    }),
  launchGiftReverse: (token: string) =>
    callMutation<{ ok: boolean; return_phase: string; tier: number }>(fnRef.launchGiftReverse, { p_token: token }),
  confirmGiftReverseTargets: (token: string, targets: string[], resource: 'premio' | 'mana' = 'premio') =>
    callMutation<{ ok: boolean; tier: number; targets: string[]; resource: 'premio' | 'mana'; stolen: number }>(
      fnRef.confirmGiftReverseTargets,
      {
        p_token: token,
        p_targets: targets,
        p_resource: resource,
      },
    ),
  masterResumeGiftReverse: (masterToken: string) =>
    callMutation<{ ok: boolean; phase: string; frozen_ms: number }>(fnRef.masterResumeGiftReverse, {
      p_master_token: masterToken,
    }),
  masterOpenMana: (masterToken: string, seconds = 60) =>
    callMutation<{ ok: boolean; seconds: number }>(fnRef.masterOpenMana, {
      p_master_token: masterToken,
      p_seconds: seconds,
    }),
  masterCloseMana: (masterToken: string) =>
    callMutation<{ ok: boolean; queued: number }>(fnRef.masterCloseMana, { p_master_token: masterToken }),
  masterPlayNextPower: (masterToken: string) =>
    callMutation<{ ok: boolean; empty?: boolean; event_id?: string; shot?: boolean; qkey?: string }>(
      fnRef.masterPlayNextPower,
      { p_master_token: masterToken },
    ),
  masterCloseShot: (masterToken: string) =>
    callMutation<{ ok: boolean; summary: string; correct_index: number }>(fnRef.masterCloseShot, {
      p_master_token: masterToken,
    }),
  masterPowerDone: (masterToken: string) =>
    callMutation<{ ok: boolean; remaining: number }>(fnRef.masterPowerDone, { p_master_token: masterToken }),
  masterNext: (masterToken: string) =>
    callMutation<{ ok: boolean; phase?: string; stage?: number; round?: number }>(fnRef.masterNext, {
      p_master_token: masterToken,
    }),
  masterAdjust: (
    masterToken: string,
    playerId: string,
    dPremio: number,
    dMana: number,
    reason: string,
    dGiftReverse = 0,
  ) =>
    callMutation<{ ok: boolean }>(fnRef.masterAdjust, {
      p_master_token: masterToken,
      p_player_id: playerId,
      p_d_premio: dPremio,
      p_d_mana: dMana,
      p_d_gift_reverse: dGiftReverse,
      p_reason: reason,
    }),
  masterTogglePause: (masterToken: string) =>
    callMutation<{ ok: boolean; paused: boolean }>(fnRef.masterTogglePause, { p_master_token: masterToken }),
  masterResetGame: (masterToken: string) =>
    callMutation<{ ok: boolean; phase: string }>(fnRef.masterResetGame, { p_master_token: masterToken }),
  masterEndGame: (masterToken: string) =>
    callMutation<{ ok: boolean; phase: string }>(fnRef.masterEndGame, { p_master_token: masterToken }),
  masterExport: (masterToken: string) =>
    callMutation<Record<string, unknown>>(fnRef.masterExport, { p_master_token: masterToken }),
  // v6.0 Custom Mode, Milestones & Guanto di Sfida
  generateCustomUploadUrl: (masterToken: string) =>
    callMutation<string>(fnRef.generateCustomUploadUrl, { p_master_token: masterToken }),
  masterCreateCustomCharacter: (
    masterToken: string,
    data: {
      name: string;
      powerName: string;
      powerDesc: string;
      color: string;
      accentColor: string;
      powerArchetype: 'steal_one' | 'steal_all' | 'erase_three' | 'gift_ally' | 'anti_leader' | 'drain_mana' | 'time_boost';
      powerParam: number;
      avatarStorageId?: string | null;
      portraitStorageId?: string | null;
      avatarDataUrl?: string | null;
    },
  ) =>
    callMutation<{ ok: boolean; char_id: string }>(fnRef.masterCreateCustomCharacter, {
      p_master_token: masterToken,
      p_name: data.name,
      p_power_name: data.powerName,
      p_power_desc: data.powerDesc,
      p_color: data.color,
      p_accent_color: data.accentColor,
      p_power_archetype: data.powerArchetype,
      p_power_param: data.powerParam,
      p_avatar_storage_id: data.avatarStorageId ?? null,
      p_portrait_storage_id: data.portraitStorageId ?? null,
      p_avatar_data_url: data.avatarDataUrl ?? null,
    }),
  masterDeleteCustomCharacter: (masterToken: string, charId: string) =>
    callMutation<{ ok: boolean }>(fnRef.masterDeleteCustomCharacter, {
      p_master_token: masterToken,
      p_char_id: charId,
    }),
  masterConfigureCustomMode: (
    masterToken: string,
    customMode: boolean,
    declaredPlayersCount?: number,
    enabledCharacterIds?: string[],
  ) =>
    callMutation<{ ok: boolean; custom_mode: boolean; declared_players_count: number }>(fnRef.masterConfigureCustomMode, {
      p_master_token: masterToken,
      p_custom_mode: customMode,
      p_declared_players_count: declaredPlayersCount,
      p_enabled_character_ids: enabledCharacterIds,
    }),
  masterSetMilestones: (
    masterToken: string,
    milestones: Array<{ id: string; tile: number; kind: 'one_vs_one' | 'team_vs_team' | 'gold' }>,
  ) =>
    callMutation<{ ok: boolean; milestones: unknown[] }>(fnRef.masterSetMilestones, {
      p_master_token: masterToken,
      p_milestones: milestones,
    }),
  masterSetGauntletDuration: (masterToken: string, seconds: number) =>
    callMutation<{ ok: boolean; gauntlet_duration_sec: number; deadline?: number; remaining_sec?: number }>(
      fnRef.masterSetGauntletDuration,
      {
        p_master_token: masterToken,
        p_seconds: seconds,
      },
    ),
  masterAdjustGauntletDuration: (masterToken: string, deltaSeconds: number) =>
    callMutation<{ ok: boolean; gauntlet_duration_sec: number; deadline?: number; remaining_sec?: number }>(
      fnRef.masterSetGauntletDuration,
      {
        p_master_token: masterToken,
        p_delta_seconds: deltaSeconds,
      },
    ),
  gauntletSelectRivals: (
    auth: { token?: string | null; masterToken?: string | null },
    mode: 'one_vs_one' | 'team_vs_team' | undefined,
    selectedIds: string[],
  ) =>
    callMutation<{ ok: boolean; resolved_mode: string; team_a_ids: string[]; team_b_ids: string[] }>(
      fnRef.gauntletSelectRivals,
      {
        p_token: auth.token ?? null,
        p_master_token: auth.masterToken ?? null,
        p_mode: mode,
        p_selected_ids: selectedIds,
      },
    ),
  gauntletSelectMinigame: (
    auth: { token?: string | null; masterToken?: string | null },
    minigame: 'topo' | 'wizard' | 'taboo' | 'ostacoli',
  ) =>
    callMutation<{ ok: boolean; minigame: string }>(fnRef.gauntletSelectMinigame, {
      p_token: auth.token ?? null,
      p_master_token: auth.masterToken ?? null,
      p_minigame: minigame,
    }),
  masterStartGauntlet: (masterToken: string) =>
    callMutation<{ ok: boolean; duration_sec?: number; already_live?: boolean }>(fnRef.masterStartGauntlet, {
      p_master_token: masterToken,
    }),
  gauntletSyncScore: (token: string, score: number, progress?: number, finishedLeg?: boolean) =>
    callMutation<{ ok: boolean; score?: number; progress?: number; finished_leg?: boolean }>(fnRef.gauntletSyncScore, {
      p_token: token,
      p_score: score,
      p_progress: progress,
      p_finished_leg: finishedLeg,
    }),
  gauntletTabooAction: (
    auth: { token?: string | null; masterToken?: string | null },
    action: 'guessed' | 'buzz' | 'pass' | 'next_turn',
  ) =>
    callMutation<{ ok: boolean; action: string; pos_a: number; pos_b: number; active_team: string }>(
      fnRef.gauntletTabooAction,
      {
        p_token: auth.token ?? null,
        p_master_token: auth.masterToken ?? null,
        p_action: action,
      },
    ),
  masterFinishGauntlet: (masterToken: string) =>
    callMutation<{ ok: boolean; results: unknown }>(fnRef.masterFinishGauntlet, { p_master_token: masterToken }),
  masterCloseGauntlet: (masterToken: string) =>
    callMutation<{ ok: boolean; phase?: string; stage?: number; round?: number }>(fnRef.masterCloseGauntlet, {
      p_master_token: masterToken,
    }),
};

export interface PlayerSession {
  gameId: string;
  code: string;
  playerId: string;
  characterId: CharacterId;
  token: string;
}

export interface MasterSession {
  gameId: string;
  code: string;
  masterToken: string;
}

export const sessionStore = {
  getPlayer: (code: string): PlayerSession | null => {
    try {
      const raw = localStorage.getItem(`cb_player_${code.toUpperCase()}`);
      return raw ? (JSON.parse(raw) as PlayerSession) : null;
    } catch {
      return null;
    }
  },
  setPlayer: (s: PlayerSession) => {
    try {
      localStorage.setItem(`cb_player_${s.code.toUpperCase()}`, JSON.stringify(s));
    } catch {
      /* ignore */
    }
  },
  clearPlayer: (code: string) => {
    try {
      localStorage.removeItem(`cb_player_${code.toUpperCase()}`);
    } catch {
      /* ignore */
    }
  },
  getMaster: (code: string): MasterSession | null => {
    try {
      const raw = localStorage.getItem(`cb_master_${code.toUpperCase()}`);
      return raw ? (JSON.parse(raw) as MasterSession) : null;
    } catch {
      return null;
    }
  },
  setMaster: (s: MasterSession) => {
    try {
      localStorage.setItem(`cb_master_${s.code.toUpperCase()}`, JSON.stringify(s));
      localStorage.setItem('cb_last_master_code', s.code.toUpperCase());
    } catch {
      /* ignore */
    }
  },
  getLastMasterCode: (): string | null => {
    try {
      return localStorage.getItem('cb_last_master_code');
    } catch {
      /* ignore */
    }
    return null;
  },
};
