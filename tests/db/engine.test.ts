import { describe, it, expect, beforeEach } from 'vitest';
import { convexTest } from 'convex-test';
import { makeFunctionReference } from 'convex/server';
import schema from '../../convex/schema';
import * as gameMod from '../../convex/game';
import { MINIGAME_CATALOG, MINIGAME_TYPES } from '../../convex/minigameCatalog';
import { QUIZ_BANK } from '../../convex/quizBank';
import { computeBoardPositions } from '../../src/lib/board';

const modules = {
  '../../convex/game.ts': () => Promise.resolve(gameMod),
  '../../convex/_generated/api.js': () => Promise.resolve({}),
};

const fn = {
  serverTime: makeFunctionReference<'query'>('game:serverTime'),
  lookupGameByCode: makeFunctionReference<'query'>('game:lookupGameByCode'),
  getSnapshot: makeFunctionReference<'query'>('game:getSnapshot'),
  createGame: makeFunctionReference<'mutation'>('game:createGame'),
  masterLogin: makeFunctionReference<'mutation'>('game:masterLogin'),
  joinGame: makeFunctionReference<'mutation'>('game:joinGame'),
  masterStart: makeFunctionReference<'mutation'>('game:masterStart'),
  masterStartOpening: makeFunctionReference<'mutation'>('game:masterStartOpening'),
  masterLaunchOpening: makeFunctionReference<'mutation'>('game:masterLaunchOpening'),
  submitOpening: makeFunctionReference<'mutation'>('game:submitOpening'),
  masterCloseOpening: makeFunctionReference<'mutation'>('game:masterCloseOpening'),
  masterFinishOpening: makeFunctionReference<'mutation'>('game:masterFinishOpening'),
  masterSetRoundTime: makeFunctionReference<'mutation'>('game:masterSetRoundTime'),
  masterPrepare: makeFunctionReference<'mutation'>('game:masterPrepare'),
  chooseTopic: makeFunctionReference<'mutation'>('game:chooseTopic'),
  masterResolveTopic: makeFunctionReference<'mutation'>('game:masterResolveTopic'),
  chooseLevel: makeFunctionReference<'mutation'>('game:chooseLevel'),
  masterGo: makeFunctionReference<'mutation'>('game:masterGo'),
  submitAnswer: makeFunctionReference<'mutation'>('game:submitAnswer'),
  submitMinigame: makeFunctionReference<'mutation'>('game:submitMinigame'),
  masterClose: makeFunctionReference<'mutation'>('game:masterClose'),
  masterRedoQuestion: makeFunctionReference<'mutation'>('game:masterRedoQuestion'),
  masterFinishRound: makeFunctionReference<'mutation'>('game:masterFinishRound'),
  masterSetRevealOrder: makeFunctionReference<'mutation'>('game:masterSetRevealOrder'),
  masterRevealNext: makeFunctionReference<'mutation'>('game:masterRevealNext'),
  masterShowOverall: makeFunctionReference<'mutation'>('game:masterShowOverall'),
  masterCloseOverall: makeFunctionReference<'mutation'>('game:masterCloseOverall'),
  masterSetManaThreshold: makeFunctionReference<'mutation'>('game:masterSetManaThreshold'),
  masterSetGiftReverseThreshold: makeFunctionReference<'mutation'>('game:masterSetGiftReverseThreshold'),
  masterSetGiftReverseThresholds: makeFunctionReference<'mutation'>('game:masterSetGiftReverseThresholds'),
  launchGiftReverse: makeFunctionReference<'mutation'>('game:launchGiftReverse'),
  confirmGiftReverseTargets: makeFunctionReference<'mutation'>('game:confirmGiftReverseTargets'),
  masterResumeGiftReverse: makeFunctionReference<'mutation'>('game:masterResumeGiftReverse'),
  masterOpenMana: makeFunctionReference<'mutation'>('game:masterOpenMana'),
  usePower: makeFunctionReference<'mutation'>('game:usePower'),
  finishPowerAnimation: makeFunctionReference<'mutation'>('game:finishPowerAnimation'),
  masterPlayNextPower: makeFunctionReference<'mutation'>('game:masterPlayNextPower'),
  masterCloseShot: makeFunctionReference<'mutation'>('game:masterCloseShot'),
  masterPowerDone: makeFunctionReference<'mutation'>('game:masterPowerDone'),
  masterNext: makeFunctionReference<'mutation'>('game:masterNext'),
  masterAdjust: makeFunctionReference<'mutation'>('game:masterAdjust'),
  masterTogglePause: makeFunctionReference<'mutation'>('game:masterTogglePause'),
  masterResetGame: makeFunctionReference<'mutation'>('game:masterResetGame'),
  masterEndGame: makeFunctionReference<'mutation'>('game:masterEndGame'),
  masterExport: makeFunctionReference<'mutation'>('game:masterExport'),
};

const CHARS = ['giovanni', 'elvira', 'roberto', 'angelo', 'salvatore', 'marco', 'humberto'] as const;

describe('CHRISTMAS BATTLE — Motore Convex (convex-test + QA fixes)', () => {
  let t: ReturnType<typeof convexTest>;

  beforeEach(() => {
    t = convexTest(schema, modules);
  });

  it('crea partita con 130 slot e 390/390 domande uniche, lockout PIN dopo 5 tentativi (M2)', async () => {
    const created = (await t.mutation(fn.createGame, { p_pin: '2512' })) as any;
    expect(created.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);

    // Verifica unicità delle 390 domande su 130 slot
    const uniqueness = await t.run(async (ctx) => {
      const plans = await ctx.db.query('round_plan').collect();
      const ids = new Set<string>();
      for (const p of plans) {
        ids.add(p.q_basic);
        ids.add(p.q_medium);
        ids.add(p.q_advanced);
      }
      return { slots: plans.length, unique: ids.size };
    });
    expect(uniqueness.slots).toBe(130);
    expect(uniqueness.unique).toBe(390);

    // Login OK
    const login = (await t.mutation(fn.masterLogin, { p_code: created.code.toLowerCase(), p_pin: '2512' })) as any;
    expect(login.ok).toBe(true);
    expect(login.master_token).toBe(created.master_token);

    // 5 tentativi errati -> lockout 60s (restituisce {ok:false} così la transazione commette il contatore!)
    for (let i = 0; i < 4; i++) {
      const bad = (await t.mutation(fn.masterLogin, { p_code: created.code, p_pin: '9999' })) as any;
      expect(bad.ok).toBe(false);
      expect(bad.error).toMatch(/PIN Master errato/);
    }
    const fifth = (await t.mutation(fn.masterLogin, { p_code: created.code, p_pin: '9999' })) as any;
    expect(fifth.ok).toBe(false);
    expect(fifth.error).toMatch(/Troppi tentativi/);

    const locked = (await t.mutation(fn.masterLogin, { p_code: created.code, p_pin: '2512' })) as any;
    expect(locked.ok).toBe(false);
    expect(locked.error).toMatch(/Troppi tentativi/);
  });

  it('join 7 giocatori, blocca slot occupato e nuovi ingressi dopo la lobby (M3), nasconde campi segreti', async () => {
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, { p_pin: '2512' })) as any;
    const players: Record<string, any> = {};
    for (const c of CHARS.slice(0, 6)) {
      players[c] = await t.mutation(fn.joinGame, { p_code: code, p_character_id: c, p_token: null });
    }
    await expect(
      t.mutation(fn.joinGame, { p_code: code, p_character_id: 'giovanni', p_token: null }),
    ).rejects.toThrow(/già scelta/);

    // Rientro consentito
    const rejoin = (await t.mutation(fn.joinGame, {
      p_code: code,
      p_character_id: 'giovanni',
      p_token: players.giovanni.token,
    })) as any;
    expect(rejoin.rejoined).toBe(true);

    // Snapshot pubblico non espone token né hash
    const snap = (await t.query(fn.getSnapshot, { game_id, token: players.giovanni.token })) as any;
    expect(snap.game.master_token).toBeUndefined();
    expect(snap.game.pin_hash).toBeUndefined();
    expect(snap.players[0].token).toBeUndefined();
    expect(snap.master_preview).toBeNull();

    // Avvio -> nuovo giocatore bloccato dopo lobby (M3), rientro ancora consentito!
    await t.mutation(fn.masterStart, { p_master_token: master_token });
    await expect(
      t.mutation(fn.joinGame, { p_code: code, p_character_id: 'humberto', p_token: null }),
    ).rejects.toThrow(/già iniziata/);
    const rejoinAfter = (await t.mutation(fn.joinGame, {
      p_code: code,
      p_character_id: 'giovanni',
      p_token: players.giovanni.token,
    })) as any;
    expect(rejoinAfter.rejoined).toBe(true);
  });

  it('A1 + A2 + manche completa (PREMIO 7..1, MANA 7..3 esclusi ultimi 2, ripeti quiz, pausa)', async () => {
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_include_minigame: false,
    })) as any;
    const players: Record<string, any> = {};
    for (const c of CHARS) {
      players[c] = await t.mutation(fn.joinGame, { p_code: code, p_character_id: c, p_token: null });
    }
    await t.mutation(fn.masterStart, { p_master_token: master_token });

    // A2: apri e chiudi classifica generale da round_intro senza saltare la manche!
    await t.mutation(fn.masterShowOverall, { p_master_token: master_token });
    await expect(t.mutation(fn.masterNext, { p_master_token: master_token })).rejects.toThrow(/Chiudi prima/);
    const closedOverall = (await t.mutation(fn.masterCloseOverall, { p_master_token: master_token })) as any;
    expect(closedOverall.phase).toBe('round_intro');

    const levels: Record<string, string> = {
      giovanni: 'advanced',
      elvira: 'medium',
      roberto: 'medium',
      angelo: 'basic',
      salvatore: 'basic',
      marco: 'basic',
      humberto: 'basic',
    };
    const delaysMs: Record<string, number> = {
      giovanni: 3000,
      elvira: 1200,
      roberto: 4500,
      angelo: 4000,
      salvatore: 1000,
      marco: 500,
      humberto: 10000,
    };

    for (let q = 1; q <= 5; q++) {
      const prepRes = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
      if (prepRes.phase === 'topic_pick') {
        await t.mutation(fn.masterResolveTopic, { p_master_token: master_token });
      }
      for (const c of CHARS) {
        await t.mutation(fn.chooseLevel, { p_token: players[c].token, p_level: levels[c] });
      }
      await t.mutation(fn.masterGo, { p_master_token: master_token });

      if (q === 2) {
        const mTmp = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
        await t.mutation(fn.submitAnswer, {
          p_token: players.giovanni.token,
          p_choice: mTmp.master_preview.correct.advanced,
        });
        await t.mutation(fn.masterRedoQuestion, { p_master_token: master_token });
        for (const c of CHARS) {
          await t.mutation(fn.chooseLevel, { p_token: players[c].token, p_level: levels[c] });
        }
        await t.mutation(fn.masterGo, { p_master_token: master_token });
      }

      const mSnap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
      const cMap = mSnap.master_preview.correct;

      for (const c of CHARS) {
        if (c === 'humberto') continue;
        const lvl = levels[c];
        const correctIdx = cMap[lvl];
        const choice = c === 'marco' ? (correctIdx + 1) % 4 : correctIdx;
        await t.run(async (ctx) => {
          await ctx.db.patch(game_id, { q_opened_at: Date.now() - delaysMs[c] });
        });
        const ansRes = (await t.mutation(fn.submitAnswer, { p_token: players[c].token, p_choice: choice })) as any;
        // FIX A1: mentre la domanda è live NON viene restituito correct/correct_index/minidoni!
        expect(ansRes.correct).toBeUndefined();
        expect(ansRes.correct_index).toBeUndefined();
        expect(ansRes.minidoni).toBeUndefined();
      }

      // Verifica che getSnapshot nasconda correct/minidoni mentre live
      const livePSnap = (await t.query(fn.getSnapshot, { game_id, token: players.giovanni.token })) as any;
      expect(livePSnap.me.answer.correct).toBeNull();
      expect(livePSnap.me.answer.minidoni).toBeNull();

      await t.mutation(fn.masterClose, { p_master_token: master_token });

      // Dopo chiusura, esito visibile!
      const closedPSnap = (await t.query(fn.getSnapshot, { game_id, token: players.giovanni.token })) as any;
      expect(closedPSnap.me.answer.correct).toBe(true);
      expect(closedPSnap.me.answer.minidoni).toBe(3);
    }

    await t.mutation(fn.masterFinishRound, { p_master_token: master_token });
    const snap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    const statsByChar: Record<string, any> = {};
    for (const st of snap.round_stats) {
      const p = snap.players.find((x: any) => x.id === st.player_id);
      statsByChar[p.character_id] = st;
    }

    expect(statsByChar.giovanni.premio_gain).toBe(7);
    expect(statsByChar.elvira.premio_gain).toBe(6);
    expect(statsByChar.roberto.premio_gain).toBe(5);
    expect(statsByChar.salvatore.premio_gain).toBe(4);
    expect(statsByChar.angelo.premio_gain).toBe(3);
    expect(statsByChar.marco.premio_gain).toBe(2);
    expect(statsByChar.humberto.premio_gain).toBe(1);

    expect(statsByChar.salvatore.mana_gain).toBe(7);
    expect(statsByChar.elvira.mana_gain).toBe(6);
    expect(statsByChar.giovanni.mana_gain).toBe(5);
    expect(statsByChar.angelo.mana_gain).toBe(4);
    expect(statsByChar.roberto.mana_gain).toBe(3);
    expect(statsByChar.marco.mana_gain).toBe(0);
    expect(statsByChar.humberto.mana_gain).toBe(0);
  });

  it('7 poteri MANA (soglia 11, floor 0, Salvatore shot, Marco boost, Humberto copia) + Finale x2', async () => {
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_include_minigame: false,
    })) as any;
    const players: Record<string, any> = {};
    for (const c of CHARS) {
      players[c] = await t.mutation(fn.joinGame, { p_code: code, p_character_id: c, p_token: null });
    }
    await t.mutation(fn.masterStart, { p_master_token: master_token });
    await t.run(async (ctx) => {
      await ctx.db.patch(game_id, { phase: 'round_results', stage: 1, round: 1, q_index: 5 });
      await ctx.db.insert('round_stats', {
        game_id,
        player_id: players.giovanni.player_id,
        stage: 1,
        round: 1,
        minidoni: 5,
        total_ms: 5000,
        answered: 5,
        rank: 1,
        speed_rank: 1,
        premio_gain: 7,
        mana_gain: 7,
      });
    });

    // Tutti con 12 MANA e 2..7 PREMIO (Marco=2 per test floor 0)
    for (const [idx, c] of CHARS.entries()) {
      await t.mutation(fn.masterAdjust, {
        p_master_token: master_token,
        p_player_id: players[c].player_id,
        p_d_premio: c === 'marco' ? 2 : 10 - idx,
        p_d_mana: c === 'giovanni' ? 9 : 12,
        p_reason: 'setup',
      });
    }

    // Verifica blocco durante manche attiva (question_prep / question_live)
    await t.run(async (ctx) => {
      await ctx.db.patch(game_id, { phase: 'question_live' });
    });
    await expect(
      t.mutation(fn.usePower, { p_token: players.giovanni.token, p_targets: [players.elvira.player_id], p_copied_power: null }),
    ).rejects.toThrow(/nessuna manche attiva/i);

    // Ritorna a round_results: NESSUNA apertura Master richiesta!
    await t.run(async (ctx) => {
      await ctx.db.patch(game_id, { phase: 'round_results' });
    });

    // Opzione B1: Giovanni ha 9 -> rifiutato! A 10 -> attivo istantaneamente!
    await expect(
      t.mutation(fn.usePower, { p_token: players.giovanni.token, p_targets: [players.elvira.player_id], p_copied_power: null }),
    ).rejects.toThrow(/10 punti MANA/);

    await t.mutation(fn.masterAdjust, {
      p_master_token: master_token,
      p_player_id: players.giovanni.player_id,
      p_d_premio: 0,
      p_d_mana: 1,
      p_reason: '+1 (arriva a 10)',
    });

    const getP = async () => {
      const s = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
      const m: Record<string, any> = {};
      for (const p of s.players) m[p.character_id] = p;
      return { snap: s, p: m };
    };

    // 1. Giovanni — esecuzione ISTANTANEA senza masterOpenMana/masterPlayNextPower!
    const gEv = (await t.mutation(fn.usePower, { p_token: players.giovanni.token, p_targets: [players.humberto.player_id], p_copied_power: null })) as any;
    expect((await getP()).snap.game.phase).toBe('power_playing');
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: gEv.event_id });
    expect((await getP()).snap.game.phase).toBe('round_results');

    // 2. Elvira su Marco (floor 0!)
    const eEv = (await t.mutation(fn.usePower, { p_token: players.elvira.token, p_targets: [players.marco.player_id], p_copied_power: null })) as any;
    let after = await getP();
    expect(after.p.marco.premio).toBe(0);
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: eEv.event_id });

    // 3. Roberto
    const rEv = (await t.mutation(fn.usePower, {
      p_token: players.roberto.token,
      p_targets: [players.angelo.player_id, players.salvatore.player_id, players.humberto.player_id],
      p_copied_power: null,
    })) as any;
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: rEv.event_id });

    // 4. Angelo
    const aEv = (await t.mutation(fn.usePower, { p_token: players.angelo.token, p_targets: [], p_copied_power: null })) as any;
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: aEv.event_id });

    // 5. Marco boost
    const mEv = (await t.mutation(fn.usePower, { p_token: players.marco.token, p_targets: [], p_copied_power: null })) as any;
    after = await getP();
    expect(after.snap.game.boost_round_key).toBe('1-2');
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: mEv.event_id });

    // 6. Salvatore shot (istantaneo!)
    const sEv = (await t.mutation(fn.usePower, { p_token: players.salvatore.token, p_targets: [], p_copied_power: null })) as any;
    expect(sEv.shot).toBe(true);
    const shotSnap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    await t.mutation(fn.submitAnswer, {
      p_token: players.giovanni.token,
      p_choice: shotSnap.master_preview.correct.extreme,
    });
    await t.mutation(fn.masterCloseShot, { p_master_token: master_token });
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: sEv.event_id });

    // 7. Humberto copia Elvira
    const beforeH = await getP();
    const hEv = (await t.mutation(fn.usePower, {
      p_token: players.humberto.token,
      p_targets: [players.giovanni.player_id],
      p_copied_power: 'elvira',
    })) as any;
    const afterH = await getP();
    const expected = Math.min(beforeH.p.giovanni.premio, 10);
    expect(afterH.p.giovanni.premio).toBe(beforeH.p.giovanni.premio - expected);
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: hEv.event_id });
    expect((await getP()).snap.game.phase).toBe('round_results');

    // Boost Marco attivo in 1-2
    await t.mutation(fn.masterNext, { p_master_token: master_token });
    await t.mutation(fn.masterPrepare, { p_master_token: master_token });
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    const gBoost = (await t.query(fn.getSnapshot, { game_id, token: players.giovanni.token })) as any;
    const mBoost = (await t.query(fn.getSnapshot, { game_id, token: players.marco.token })) as any;
    expect(gBoost.me.allowed_ms).toBe(5000);
    expect(mBoost.me.allowed_ms).toBe(15000);
    await t.mutation(fn.masterClose, { p_master_token: master_token });

    // Finale x2 + nessuna finestra MANA
    await t.run(async (ctx) => {
      await ctx.db.patch(game_id, { stage: 6, round: 1, q_index: 0, q_kind: 'normal', phase: 'round_intro' });
    });
    const preFin = (await getP()).p.giovanni.premio;
    for (let q = 1; q <= 5; q++) {
      const prepFin = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
      if (prepFin.phase === 'topic_pick') {
        await t.mutation(fn.masterResolveTopic, { p_master_token: master_token });
      }
      const lvlRes = (await t.mutation(fn.chooseLevel, { p_token: players.giovanni.token, p_level: 'basic' })) as any;
      expect(lvlRes.level).toBe('advanced');
      await t.mutation(fn.masterGo, { p_master_token: master_token });
      const ms = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
      await t.mutation(fn.submitAnswer, {
        p_token: players.giovanni.token,
        p_choice: ms.master_preview.correct.advanced,
      });
      await t.mutation(fn.masterClose, { p_master_token: master_token });
    }
    await t.mutation(fn.masterFinishRound, { p_master_token: master_token });
    const postFin = (await getP()).p.giovanni.premio;
    expect(postFin - preFin).toBe(14);
    await expect(t.mutation(fn.masterOpenMana, { p_master_token: master_token, p_seconds: 30 })).rejects.toThrow(/Tappa Finale/);
  });

  it('A6: Roberto funziona anche con 3 giocatori (2 bersagli invece di 3)', async () => {
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, { p_pin: '2512' })) as any;
    const rob = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'roberto', p_token: null })) as any;
    const gio = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'giovanni', p_token: null })) as any;
    const elv = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'elvira', p_token: null })) as any;
    await t.mutation(fn.masterStart, { p_master_token: master_token });
    await t.run(async (ctx) => {
      await ctx.db.patch(game_id, { phase: 'round_results', stage: 1, round: 1, q_index: 5 });
      await ctx.db.insert('round_stats', {
        game_id,
        player_id: rob.player_id,
        stage: 1,
        round: 1,
        minidoni: 5,
        total_ms: 5000,
        answered: 5,
        rank: 1,
        speed_rank: 1,
        premio_gain: 7,
        mana_gain: 7,
      });
    });
    await t.mutation(fn.masterAdjust, { p_master_token: master_token, p_player_id: rob.player_id, p_d_premio: 0, p_d_mana: 12 });
    await t.mutation(fn.masterAdjust, { p_master_token: master_token, p_player_id: gio.player_id, p_d_premio: 15, p_d_mana: 0 });
    await t.mutation(fn.masterAdjust, { p_master_token: master_token, p_player_id: elv.player_id, p_d_premio: 15, p_d_mana: 0 });
    await t.mutation(fn.masterOpenMana, { p_master_token: master_token, p_seconds: 60 });

    const useRes = (await t.mutation(fn.usePower, {
      p_token: rob.token,
      p_targets: [gio.player_id, elv.player_id],
      p_copied_power: null,
    })) as any;
    expect(useRes.ok).toBe(true);
  });

  it('Configurazione sessione personalizzata (2T x 2M x 3Q + Finale) e chosen_count', async () => {
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 2,
      p_rounds_per_stage: 2,
      p_quizzes_per_round: 3,
      p_include_final: true,
      p_include_minigame: false,
    })) as any;

    const plans = await t.run(async (ctx: any) =>
      ctx.db.query('round_plan').withIndex('by_game', (q: any) => q.eq('game_id', game_id)).collect(),
    );
    // (2*2 + 1 finale) * 3 quiz = 15 slot
    expect(plans.length).toBe(15);

    const p1 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'giovanni', p_token: null })) as any;
    const p2 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'elvira', p_token: null })) as any;
    await t.mutation(fn.masterStart, { p_master_token: master_token });

    const snap0 = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(snap0.game.stages_count).toBe(2);
    expect(snap0.game.rounds_per_stage).toBe(2);
    expect(snap0.game.quizzes_per_round).toBe(3);
    expect(snap0.game.include_final).toBe(true);
    expect(snap0.game.total_rounds).toBe(5);

    for (let q = 1; q <= 3; q++) {
      const pRes = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
      if (pRes.phase === 'topic_pick') {
        await t.mutation(fn.masterResolveTopic, { p_master_token: master_token });
      }
      await t.mutation(fn.chooseLevel, { p_token: p1.token, p_level: 'medium' });
      let s = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
      expect(s.chosen_count).toBe(1);
      await t.mutation(fn.chooseLevel, { p_token: p2.token, p_level: 'basic' });
      s = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
      expect(s.chosen_count).toBe(2);
      await t.mutation(fn.masterGo, { p_master_token: master_token });
      await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: 0 });
      await t.mutation(fn.submitAnswer, { p_token: p2.token, p_choice: 0 });
      await t.mutation(fn.masterClose, { p_master_token: master_token });
    }

    // 4th quiz rejected because quizzes_per_round = 3
    await expect(t.mutation(fn.masterPrepare, { p_master_token: master_token })).rejects.toThrow(/3 turni/);
    const fin = (await t.mutation(fn.masterFinishRound, { p_master_token: master_token })) as any;
    expect(fin.ok).toBe(true);

    // 2 giocatori adattivo: il 1° prende +7 MANA (non 0!)
    const snapAfter = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    const totalMana = snapAfter.players.reduce((acc: number, p: any) => acc + p.mana, 0);
    expect(totalMana).toBe(7);

    // Ordine di svelamento top_down e svelamento diretto per player_id
    await t.mutation(fn.masterSetRevealOrder, { p_master_token: master_token, p_order: 'top_down' });
    const rev1 = (await t.mutation(fn.masterRevealNext, {
      p_master_token: master_token,
      p_player_id: p2.player_id,
    })) as any;
    expect(rev1.revealed_id).toBe(p2.player_id);
    expect(rev1.reveal_step).toBe(1);

    const rev2 = (await t.mutation(fn.masterRevealNext, { p_master_token: master_token })) as any;
    expect(rev2.revealed_id).toBe(p1.player_id);
    expect(rev2.reveal_step).toBe(2);

    // Master abbassa soglia MANA live a 7 -> chi ha 7 MANA può attivare il potere SENZA apertura Master!
    const winner = snapAfter.players.find((p: any) => p.mana === 7);
    const loser = snapAfter.players.find((p: any) => p.mana === 0);
    const winnerToken = winner.character_id === 'giovanni' ? p1.token : p2.token;
    await t.mutation(fn.masterSetManaThreshold, { p_master_token: master_token, p_threshold: 7 });
    const powRes = (await t.mutation(fn.usePower, {
      p_token: winnerToken,
      p_targets: [loser.id],
      p_copied_power: null,
    })) as any;
    expect(powRes.ok).toBe(true);
    const snapAfterPow = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(snapAfterPow.game.mana_threshold).toBe(7);
    expect(snapAfterPow.game.phase).toBe('power_playing');
    const winnerAfter = snapAfterPow.players.find((p: any) => p.id === winner.id);
    // Esecuzione ISTANTANEA con scaling anti-loop: soglia 7 -> Giovanni +5 / Elvira +4 (mai loop infinito!)
    const expectedMana = winner.character_id === 'giovanni' ? 5 : 4;
    expect(winnerAfter.mana).toBe(expectedMana);
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: powRes.event_id });
    expect(((await t.query(fn.getSnapshot, { game_id, token: master_token })) as any).game.phase).toBe('round_results');

    // Cooldown 1 potere per pausa: anche ricaricando MANA, un 2° lancio nella stessa pausa è bloccato!
    await t.mutation(fn.masterAdjust, { p_master_token: master_token, p_player_id: winner.id, p_d_premio: 0, p_d_mana: 10 });
    await expect(
      t.mutation(fn.usePower, { p_token: winnerToken, p_targets: [loser.id], p_copied_power: null }),
    ).rejects.toThrow(/già usato il tuo MANAPOWER/i);

    const next1 = (await t.mutation(fn.masterNext, { p_master_token: master_token })) as any;
    expect(next1.stage).toBe(1);
    expect(next1.round).toBe(2);
  });

  it('48 mini-game (6x8, timer >= 30s) + tempo risposta per manche personalizzato', async () => {
    expect(MINIGAME_TYPES.length).toBe(8);
    expect(MINIGAME_CATALOG.length).toBe(48);
    for (const type of MINIGAME_TYPES) {
      const ofType = MINIGAME_CATALOG.filter((m) => m.type === type);
      expect(ofType.length).toBe(6);
      for (const m of ofType) {
        expect(m.durations.basic).toBeGreaterThanOrEqual(30);
        expect(m.durations.medium).toBeGreaterThan(m.durations.basic);
        expect(m.durations.advanced).toBeGreaterThan(m.durations.medium);
      }
    }

    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 1,
      p_rounds_per_stage: 1,
      p_quizzes_per_round: 1,
      p_include_final: false,
      p_include_minigame: true,
    })) as any;
    const p1 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'giovanni', p_token: null })) as any;
    const p2 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'elvira', p_token: null })) as any;
    await t.mutation(fn.masterStart, { p_master_token: master_token });

    // Master imposta tempo quiz personalizzato per la manche -> 15 s
    await t.mutation(fn.masterSetRoundTime, { p_master_token: master_token, p_seconds: 15 });
    await t.mutation(fn.masterPrepare, { p_master_token: master_token });
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    const sQuiz = (await t.query(fn.getSnapshot, { game_id, token: p1.token })) as any;
    expect(sQuiz.me.allowed_ms).toBe(15000);
    await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: 0 });
    await t.mutation(fn.submitAnswer, { p_token: p2.token, p_choice: 0 });
    await t.mutation(fn.masterClose, { p_master_token: master_token });

    // Slot 2 = Mini-Game!
    const prepMg = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    expect(prepMg.kind).toBe('minigame');
    if (prepMg.phase === 'topic_pick') {
      await t.mutation(fn.masterResolveTopic, { p_master_token: master_token });
    }
    await t.mutation(fn.chooseLevel, { p_token: p1.token, p_level: 'advanced' });
    await t.mutation(fn.chooseLevel, { p_token: p2.token, p_level: 'basic' });
    const goMg = (await t.mutation(fn.masterGo, { p_master_token: master_token })) as any;
    expect(goMg.duration_sec).toBeGreaterThanOrEqual(30);

    const sMg = (await t.query(fn.getSnapshot, { game_id, token: p1.token })) as any;
    expect(sMg.me.allowed_ms).toBeGreaterThanOrEqual(50000);

    const r1 = (await t.mutation(fn.submitMinigame, { p_token: p1.token, p_solved: true })) as any;
    expect(r1.solved).toBe(true);
    // Verifica immediata mentre question_live: l'esito del mini-game NON viene mascherato a null/false!
    const sMgLive = (await t.query(fn.getSnapshot, { game_id, token: p1.token })) as any;
    expect(sMgLive.me.answer.correct).toBe(true);
    expect(sMgLive.me.answer.minidoni).toBeGreaterThan(0);
    await t.mutation(fn.submitMinigame, { p_token: p2.token, p_solved: false });
    await t.mutation(fn.masterClose, { p_master_token: master_token });

    const fin = (await t.mutation(fn.masterFinishRound, { p_master_token: master_token })) as any;
    expect(fin.ok).toBe(true);
  });

  it('Regressione GTFPM9: MANAPOWER dopo mini-game (q_index > quizzes_per_round) non fa crashare getSnapshot Master', async () => {
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 1,
      p_rounds_per_stage: 2,
      p_quizzes_per_round: 3,
      p_include_final: false,
      p_include_minigame: true,
    })) as any;
    const p1 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'roberto', p_token: null })) as any;
    const p2 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'angelo', p_token: null })) as any;
    await t.mutation(fn.masterStart, { p_master_token: master_token });

    // 3 quiz normali
    for (let i = 0; i < 3; i++) {
      const pr = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
      if (pr.phase === 'topic_pick') {
        await t.mutation(fn.masterResolveTopic, { p_master_token: master_token });
      }
      await t.mutation(fn.masterGo, { p_master_token: master_token });
      await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: 0 });
      await t.mutation(fn.submitAnswer, { p_token: p2.token, p_choice: 0 });
      await t.mutation(fn.masterClose, { p_master_token: master_token });
    }
    // 4° slot = Mini-Game (q_index = 4 > quizzes_per_round = 3)
    const mgPrep = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    expect(mgPrep.kind).toBe('minigame');
    if (mgPrep.phase === 'topic_pick') {
      await t.mutation(fn.masterResolveTopic, { p_master_token: master_token });
    }
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    await t.mutation(fn.submitMinigame, { p_token: p1.token, p_solved: true });
    await t.mutation(fn.submitMinigame, { p_token: p2.token, p_solved: false });
    await t.mutation(fn.masterClose, { p_master_token: master_token });
    await t.mutation(fn.masterFinishRound, { p_master_token: master_token });

    // Roberto ottiene 10 MANA e lancia il potere durante round_results
    await t.mutation(fn.masterAdjust, { p_master_token: master_token, p_player_id: p1.player_id, p_d_premio: 12, p_d_mana: 10 });
    const pow = (await t.mutation(fn.usePower, {
      p_token: p1.token,
      p_targets: [p2.player_id],
      p_copied_power: null,
    })) as any;
    expect(pow.ok).toBe(true);

    // Chiusura animazione -> getSnapshot Master NON deve lanciare errori!
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: pow.event_id });
    const masterSnap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(masterSnap.game.phase).toBe('round_results');
    expect(masterSnap.game.qkey).toBeNull();
    expect(masterSnap.master_preview).toBeNull();
  });

  it('v3.0 bilingue: 16 temi, 729 domande con text_en e 4 options_en distinte + shuffle allineato', async () => {
    const themes = new Set(QUIZ_BANK.map((q) => q.theme));
    expect(themes.size).toBe(16);
    for (const reqTheme of [
      'cocktail_alcolici',
      'cucina_italiana',
      'cucina_cubana',
      'musical',
      'citta_usa',
      'storia_arte',
    ]) {
      expect(themes.has(reqTheme)).toBe(true);
    }
    expect(QUIZ_BANK.length).toBe(729);
    for (const q of QUIZ_BANK) {
      expect(typeof q.text_en).toBe('string');
      expect((q.text_en ?? '').trim().length).toBeGreaterThan(5);
      expect(Array.isArray(q.options_en)).toBe(true);
      expect(q.options_en?.length).toBe(4);
      expect(new Set(q.options_en).size).toBe(4);
    }

    // Verifica che getSnapshot restituisca text_en e options_en coerenti con correct_index
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 1,
      p_rounds_per_stage: 1,
      p_quizzes_per_round: 1,
      p_include_final: false,
      p_include_minigame: false,
    })) as any;
    const p1 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'giovanni', p_token: null })) as any;
    const p2 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'elvira', p_token: null })) as any;
    await t.mutation(fn.masterStart, { p_master_token: master_token });
    await t.mutation(fn.masterPrepare, { p_master_token: master_token });
    await t.mutation(fn.chooseLevel, { p_token: p1.token, p_level: 'basic' });
    await t.mutation(fn.chooseLevel, { p_token: p2.token, p_level: 'basic' });
    await t.mutation(fn.masterGo, { p_master_token: master_token });

    const mSnap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    const v = mSnap.master_preview.variants.basic;
    const cIdx = mSnap.master_preview.correct.basic;
    expect(typeof v.text_en).toBe('string');
    expect(v.text_en.length).toBeGreaterThan(5);
    expect(v.options_en.length).toBe(4);
    const orig = QUIZ_BANK.find((q) => q.text === v.text);
    expect(orig).toBeDefined();
    expect(v.options_en[cIdx]).toBe(orig!.options_en[orig!.correct]);
  });

  it('v4.0: scelta argomento/minigame 3s dal vincitore + GIFT REVERSE (soglia, 2ª manche, freeze, azzeramento globale)', async () => {
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 1,
      p_rounds_per_stage: 2,
      p_quizzes_per_round: 2,
      p_include_final: false,
      p_include_minigame: true,
      p_gift_reverse_threshold: 3,
    })) as any;

    const p1 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'giovanni', p_token: null })) as any;
    const p2 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'elvira', p_token: null })) as any;
    await t.mutation(fn.masterStart, { p_master_token: master_token });

    // 1ª domanda assoluta -> tema casuale diretto (nessun topic_pick!)
    const q1Prep = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    expect(q1Prep.phase).toBeUndefined();
    await t.mutation(fn.chooseLevel, { p_token: p1.token, p_level: 'advanced' });
    await t.mutation(fn.chooseLevel, { p_token: p2.token, p_level: 'medium' });
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    const ms1 = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;

    // Giovanni risponde esatto più veloce di Elvira -> guadagna +3 GIFT REVERSE e la mano!
    await t.run(async (ctx) => {
      await ctx.db.patch(game_id, { q_opened_at: Date.now() - 1200 });
    });
    await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: ms1.master_preview.correct.advanced });
    await t.run(async (ctx) => {
      await ctx.db.patch(game_id, { q_opened_at: Date.now() - 3500 });
    });
    await t.mutation(fn.submitAnswer, { p_token: p2.token, p_choice: ms1.master_preview.correct.medium });
    const close1 = (await t.mutation(fn.masterClose, { p_master_token: master_token })) as any;
    expect(close1.winner_player_id).toBe(p1.player_id);

    // GIFT REVERSE bloccato nella 1ª manche anche con barra piena!
    await expect(t.mutation(fn.launchGiftReverse, { p_token: p1.token })).rejects.toThrow(/2ª manche/);

    // 2ª domanda -> topic_pick aperto con Giovanni come picker!
    const q2Prep = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    expect(q2Prep.phase).toBe('topic_pick');
    expect(q2Prep.picker_id).toBe(p1.player_id);
    await expect(
      t.mutation(fn.chooseTopic, { p_token: p2.token, p_choice: 'cucina_cubana' }),
    ).rejects.toThrow(/Non hai la mano/);
    const chosen2 = (await t.mutation(fn.chooseTopic, { p_token: p1.token, p_choice: 'cucina_cubana' })) as any;
    expect(chosen2.theme).toBe('cucina_cubana');

    await t.mutation(fn.chooseLevel, { p_token: p1.token, p_level: 'basic' });
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    const ms2 = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(ms2.master_preview.theme).toBe('cucina_cubana');
    await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: ms2.master_preview.correct.basic });
    await t.mutation(fn.submitAnswer, { p_token: p2.token, p_choice: (ms2.master_preview.correct.basic + 1) % 4 });
    await t.mutation(fn.masterClose, { p_master_token: master_token });

    // Mini-Game -> topic_pick con kind='minigame', Giovanni sceglie 'uno'!
    const mgPrep = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    expect(mgPrep.phase).toBe('topic_pick');
    expect(mgPrep.kind).toBe('minigame');
    const chosenMg = (await t.mutation(fn.chooseTopic, { p_token: p1.token, p_choice: 'uno' })) as any;
    expect(chosenMg.theme).toBe('uno');
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    await t.mutation(fn.submitMinigame, { p_token: p1.token, p_solved: true });
    await t.mutation(fn.submitMinigame, { p_token: p2.token, p_solved: true });
    await t.mutation(fn.masterClose, { p_master_token: master_token });
    await t.mutation(fn.masterFinishRound, { p_master_token: master_token });

    // Passa alla 2ª manche!
    await t.mutation(fn.masterNext, { p_master_token: master_token });

    // Master imposta le 3 soglie GIFT REVERSE (3 / 4 / 6); Giovanni ha 4 -> Soglia 2!
    await t.mutation(fn.masterSetGiftReverseThresholds, { p_master_token: master_token, p_t1: 3, p_t2: 4, p_t3: 6 });
    const p1SnapBefore = (await t.query(fn.getSnapshot, { game_id, token: p1.token })) as any;
    expect(p1SnapBefore.me.gift_reverse).toBe(4);
    expect(p1SnapBefore.game.gift_reverse_threshold).toBe(3);
    expect(p1SnapBefore.game.gift_reverse_t2).toBe(4);
    expect(p1SnapBefore.game.gift_reverse_t3).toBe(6);

    // Avvia Q1 di manche 2 e congela a metà domanda con GIFT REVERSE!
    const r2q1 = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    if (r2q1.phase === 'topic_pick') {
      await t.mutation(fn.masterResolveTopic, { p_master_token: master_token });
    }
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    const beforeFreeze = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    const deadlineBefore = new Date(beforeFreeze.game.q_deadline).getTime();

    const launched = (await t.mutation(fn.launchGiftReverse, { p_token: p1.token })) as any;
    expect(launched.ok).toBe(true);
    expect(launched.return_phase).toBe('question_live');
    expect(launched.tier).toBe(2);

    const frozenSnap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(frozenSnap.game.phase).toBe('gift_reverse');
    expect(frozenSnap.game.gift_reverse_tier).toBe(2);
    expect(frozenSnap.game.gift_reverse_targets).toEqual([]);
    // TUTTI i giocatori azzerati a 0!
    for (const pl of frozenSnap.players) {
      expect(pl.gift_reverse).toBe(0);
    }

    // Conferma bersagli sulla pista (con 2 giocatori totali, required = min(2, 1) = 1 avversario!)
    await expect(
      t.mutation(fn.confirmGiftReverseTargets, { p_token: p2.token, p_targets: [p1.player_id] }),
    ).rejects.toThrow(/Solo chi ha lanciato/);
    const conf = (await t.mutation(fn.confirmGiftReverseTargets, { p_token: p1.token, p_targets: [p2.player_id] })) as any;
    expect(conf.ok).toBe(true);
    expect(conf.targets).toEqual([p2.player_id]);

    // Master riavvia -> torna esattamente a question_live con deadline traslata in avanti e stato GR pulito!
    await t.mutation(fn.masterResumeGiftReverse, { p_master_token: master_token });
    const resumedSnap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(resumedSnap.game.phase).toBe('question_live');
    expect(resumedSnap.game.gift_reverse_tier).toBeNull();
    expect(resumedSnap.game.gift_reverse_targets).toEqual([]);
    expect(new Date(resumedSnap.game.q_deadline).getTime()).toBeGreaterThanOrEqual(deadlineBefore);
  });

  it('Regressione a2363cbca760862d: chiusura mini-game mentre in pausa auto-riprende e non va in Server Error', async () => {
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 1,
      p_rounds_per_stage: 1,
      p_quizzes_per_round: 1,
      p_include_final: false,
      p_include_minigame: true,
    })) as any;
    const p1 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'giovanni', p_token: null })) as any;
    const p2 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'elvira', p_token: null })) as any;
    await t.mutation(fn.masterStart, { p_master_token: master_token });
    await t.mutation(fn.masterPrepare, { p_master_token: master_token });
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: 0 });
    await t.mutation(fn.submitAnswer, { p_token: p2.token, p_choice: 0 });
    await t.mutation(fn.masterClose, { p_master_token: master_token });

    // Mini-game
    const mg = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    if (mg.phase === 'topic_pick') await t.mutation(fn.masterResolveTopic, { p_master_token: master_token });
    await t.mutation(fn.masterGo, { p_master_token: master_token });

    // Metti in pausa durante mini-game
    await t.mutation(fn.masterTogglePause, { p_master_token: master_token });
    await expect(
      t.mutation(fn.submitMinigame, { p_token: p1.token, p_solved: false }),
    ).rejects.toThrow(/in pausa/);

    // Master chiude esplicitamente il mini-game mentre è in pausa -> auto-riprende e chiude pulito!
    const closed = (await t.mutation(fn.masterClose, { p_master_token: master_token })) as any;
    expect(closed.ok).toBe(true);
    const snap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(snap.game.paused).toBe(false);
    expect(snap.game.phase).toBe('question_closed');
  });

  it('v4.3: masterPowerDone idempotente (42798d8c435d2a02), masterResetGame e masterEndGame', async () => {
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 1,
      p_rounds_per_stage: 2,
      p_quizzes_per_round: 1,
      p_include_final: false,
      p_include_minigame: false,
    })) as any;
    const p1 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'roberto', p_token: null })) as any;
    const p2 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'angelo', p_token: null })) as any;

    // 1) masterPowerDone quando nessun potere è attivo deve restituire ok:true, already_done:true (mai errore!)
    const noopDone = (await t.mutation(fn.masterPowerDone, { p_master_token: master_token })) as any;
    expect(noopDone.ok).toBe(true);
    expect(noopDone.already_done).toBe(true);

    // 2) Avvia partita e assegna punti + mana
    await t.mutation(fn.masterStart, { p_master_token: master_token });
    await t.mutation(fn.masterAdjust, { p_master_token: master_token, p_player_id: p1.player_id, p_d_premio: 12, p_d_mana: 4 });
    await t.mutation(fn.masterAdjust, { p_master_token: master_token, p_player_id: p2.player_id, p_d_premio: 5, p_d_mana: 2 });

    // 3) masterEndGame chiude immediatamente la partita con podio finale
    const endRes = (await t.mutation(fn.masterEndGame, { p_master_token: master_token })) as any;
    expect(endRes.ok).toBe(true);
    expect(endRes.phase).toBe('finished');
    const endedSnap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(endedSnap.game.phase).toBe('finished');
    expect(endedSnap.game.reveal_kind).toBe('final');
    expect(endedSnap.game.reveal_step).toBe(2);

    // 4) masterResetGame mantiene stesso codice/giocatori, azzera punti/mana e riporta in lobby
    const resetRes = (await t.mutation(fn.masterResetGame, { p_master_token: master_token })) as any;
    expect(resetRes.ok).toBe(true);
    expect(resetRes.phase).toBe('lobby');
    const resetSnap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(resetSnap.game.code).toBe(code);
    expect(resetSnap.game.phase).toBe('lobby');
    expect(resetSnap.game.stage).toBe(1);
    expect(resetSnap.game.round).toBe(1);
    expect(resetSnap.game.completed_rounds).toBe(0);
    expect(resetSnap.players).toHaveLength(2);
    for (const pl of resetSnap.players) {
      expect(pl.premio).toBe(0);
      expect(pl.mana).toBe(0);
      expect(pl.gift_reverse).toBe(0);
    }

    // 5) Dopo reset si può riavviare la partita regolarmente
    await t.mutation(fn.masterStart, { p_master_token: master_token });
    const restartedSnap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(restartedSnap.game.phase).toBe('round_intro');
  });

  it('v4.4: Opening Slitta (countdown 5s, rompicapo, 3/2/2/1 regali, vantaggio pista) + timer 7s argomento e risultato esatto', async () => {
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 1,
      p_rounds_per_stage: 2,
      p_quizzes_per_round: 2,
      p_include_final: false,
      p_include_minigame: false,
    })) as any;

    const fiveChars = ['giovanni', 'elvira', 'roberto', 'angelo', 'salvatore'] as const;
    const pl: Record<string, any> = {};
    for (const c of fiveChars) {
      pl[c] = await t.mutation(fn.joinGame, { p_code: code, p_character_id: c, p_token: null });
    }

    // 1) Master avvia opening -> countdown 5s, blocca nuovi join e non svela prompt/tessere ai player
    const startBefore = Date.now();
    const startOp = (await t.mutation(fn.masterStartOpening, { p_master_token: master_token })) as any;
    expect(startOp.ok).toBe(true);
    const cdSnap = (await t.query(fn.getSnapshot, { game_id, token: pl.giovanni.token })) as any;
    expect(cdSnap.game.phase).toBe('opening_countdown');
    const cdMs = new Date(cdSnap.game.opening_deadline).getTime() - startBefore;
    expect(cdMs).toBeGreaterThanOrEqual(4500);
    expect(cdMs).toBeLessThanOrEqual(6500);
    expect(cdSnap.opening_puzzle.tiles).toBeNull();
    await expect(
      t.mutation(fn.joinGame, { p_code: code, p_character_id: 'marco', p_token: null }),
    ).rejects.toThrow(/già iniziata/);

    // 2) Fine countdown -> opening_live con 4 tessere mescolate non banali
    const launchRes = (await t.mutation(fn.masterLaunchOpening, { p_master_token: master_token })) as any;
    expect(launchRes.ok).toBe(true);
    const liveSnap = (await t.query(fn.getSnapshot, { game_id, token: pl.giovanni.token })) as any;
    expect(liveSnap.game.phase).toBe('opening_live');
    expect(liveSnap.opening_puzzle.tiles).toHaveLength(4);
    const tileOrder = liveSnap.opening_puzzle.tiles.map((x: any) => x.idx);
    expect(tileOrder).not.toEqual([0, 1, 2, 3]);

    // 3) 4 invii (esattezze e tempi diversi) + 1 non risponde (salvatore)
    // elvira: 4/4 veloce (1.0s) -> 1° (+3)
    await t.run(async (ctx) => ctx.db.patch(game_id, { opening_started_at: Date.now() - 1000 }));
    await t.mutation(fn.submitOpening, { p_token: pl.elvira.token, p_sequence: [0, 1, 2, 3] });
    // giovanni: 4/4 lento (2.5s) -> 2° (+2)
    await t.run(async (ctx) => ctx.db.patch(game_id, { opening_started_at: Date.now() - 2500 }));
    await t.mutation(fn.submitOpening, { p_token: pl.giovanni.token, p_sequence: [0, 1, 2, 3] });
    // roberto: 2/4 (1.5s) -> 3° (+2)
    await t.run(async (ctx) => ctx.db.patch(game_id, { opening_started_at: Date.now() - 1500 }));
    await t.mutation(fn.submitOpening, { p_token: pl.roberto.token, p_sequence: [0, 1, 3, 2] });
    // angelo: 0/4 (1.8s) -> 4° (+1)
    await t.run(async (ctx) => ctx.db.patch(game_id, { opening_started_at: Date.now() - 1800 }));
    await t.mutation(fn.submitOpening, { p_token: pl.angelo.token, p_sequence: [3, 2, 1, 0] });
    // salvatore: non invia -> 5° (+1)

    // 4) Chiudi prova -> opening_ceremony, premi esatti 3 / 2 / 2 / 1 / 1
    const closedOp = (await t.mutation(fn.masterCloseOpening, { p_master_token: master_token })) as any;
    expect(closedOp.ok).toBe(true);
    expect(closedOp.results.map((r: any) => [r.character_id, r.rank, r.gifts_awarded, r.tile])).toEqual([
      ['elvira', 1, 3, 3],
      ['giovanni', 2, 2, 2],
      ['roberto', 3, 2, 2],
      ['angelo', 4, 1, 1],
      ['salvatore', 5, 1, 1],
    ]);

    // 5) Termina cerimonia -> round_intro con posizioni iniziali vantaggiose sulla pista (3, 2, 2, 1, 1)
    const finOp = (await t.mutation(fn.masterFinishOpening, { p_master_token: master_token })) as any;
    expect(finOp.ok).toBe(true);
    const introSnap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(introSnap.game.phase).toBe('round_intro');
    expect(introSnap.game.completed_rounds).toBe(0);
    const positions = computeBoardPositions(introSnap.players, 0, introSnap.game.total_rounds);
    const posByChar = Object.fromEntries(
      introSnap.players.map((p: any) => [p.character_id, positions[p.id]]),
    );
    expect(posByChar).toEqual({
      elvira: 3,
      giovanni: 2,
      roberto: 2,
      angelo: 1,
      salvatore: 1,
    });

    // 6) Verifica timer 7s per visione risultato esatto (q_closed_deadline) e 7s per scelta argomento (topic_pick_deadline)
    await t.mutation(fn.masterPrepare, { p_master_token: master_token });
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    const ms1 = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    await t.mutation(fn.submitAnswer, { p_token: pl.elvira.token, p_choice: ms1.master_preview.correct.basic });
    const closeBefore = Date.now();
    await t.mutation(fn.masterClose, { p_master_token: master_token });
    const closedSnap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    const closedMs = new Date(closedSnap.game.q_closed_deadline).getTime() - closeBefore;
    expect(closedMs).toBeGreaterThanOrEqual(6500);
    expect(closedMs).toBeLessThanOrEqual(8500);

    const pickBefore = Date.now();
    const prep2 = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    expect(prep2.phase).toBe('topic_pick');
    const pickSnap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    const pickMs = new Date(pickSnap.game.topic_pick_deadline).getTime() - pickBefore;
    expect(pickMs).toBeGreaterThanOrEqual(6500);
    expect(pickMs).toBeLessThanOrEqual(8500);

    // 7) masterResetGame pulisce opening_submissions e azzera tutti i regali in lobby
    await t.mutation(fn.masterResetGame, { p_master_token: master_token });
    const resetSnap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(resetSnap.game.phase).toBe('lobby');
    expect(resetSnap.game.opening_results).toBeNull();
    expect(resetSnap.game.q_closed_deadline).toBeNull();
    for (const plDoc of resetSnap.players) {
      expect(plDoc.premio).toBe(0);
    }
    const leftSubs = await t.run(async (ctx) => ctx.db.query('opening_submissions').collect());
    expect(leftSubs).toHaveLength(0);
  });
});
