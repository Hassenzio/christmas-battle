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
  masterSetGrStepPct: makeFunctionReference<'mutation'>('game:masterSetGrStepPct'),
  masterPrepare: makeFunctionReference<'mutation'>('game:masterPrepare'),
  toggleRoundPoolTopic: makeFunctionReference<'mutation'>('game:toggleRoundPoolTopic'),
  confirmRoundTopicPool: makeFunctionReference<'mutation'>('game:confirmRoundTopicPool'),
  masterResolveTopicPool: makeFunctionReference<'mutation'>('game:masterResolveTopicPool'),
  chooseTopic: makeFunctionReference<'mutation'>('game:chooseTopic'),
  masterResolveTopic: makeFunctionReference<'mutation'>('game:masterResolveTopic'),
  chooseLevel: makeFunctionReference<'mutation'>('game:chooseLevel'),
  masterGo: makeFunctionReference<'mutation'>('game:masterGo'),
  masterStartMinigame: makeFunctionReference<'mutation'>('game:masterStartMinigame'),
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
  masterCreateCustomCharacter: makeFunctionReference<'mutation'>('game:masterCreateCustomCharacter'),
  masterDeleteCustomCharacter: makeFunctionReference<'mutation'>('game:masterDeleteCustomCharacter'),
  masterConfigureCustomMode: makeFunctionReference<'mutation'>('game:masterConfigureCustomMode'),
  masterSetMilestones: makeFunctionReference<'mutation'>('game:masterSetMilestones'),
  masterSetGauntletDuration: makeFunctionReference<'mutation'>('game:masterSetGauntletDuration'),
  gauntletSelectRivals: makeFunctionReference<'mutation'>('game:gauntletSelectRivals'),
  gauntletSelectMinigame: makeFunctionReference<'mutation'>('game:gauntletSelectMinigame'),
  masterStartGauntlet: makeFunctionReference<'mutation'>('game:masterStartGauntlet'),
  gauntletSyncScore: makeFunctionReference<'mutation'>('game:gauntletSyncScore'),
  gauntletTabooAction: makeFunctionReference<'mutation'>('game:gauntletTabooAction'),
  masterFinishGauntlet: makeFunctionReference<'mutation'>('game:masterFinishGauntlet'),
  masterCloseGauntlet: makeFunctionReference<'mutation'>('game:masterCloseGauntlet'),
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

  it('v5.0: manche completa (PREMIO base+velocità solo corretti, MANA 4/3/2/1 solo corretti, ripeti quiz, pausa)', async () => {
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
      giovanni: 'advanced', // base +7
      elvira: 'medium', // base +4
      roberto: 'medium', // base +4
      angelo: 'basic', // base +2
      salvatore: 'basic', // base +2
      marco: 'basic', // wrong -> 0 PREMIO, 0 MANA
      humberto: 'basic', // timeout -> 0 PREMIO, 0 MANA
    };
    // Correct answers fastest->slowest: salvatore (1.0s), elvira (1.2s), giovanni (3.0s), angelo (4.0s), roberto (4.5s)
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
      if (prepRes.phase === 'round_topic_pool') {
        await t.mutation(fn.masterResolveTopicPool, { p_master_token: master_token });
      } else if (prepRes.phase === 'topic_pick') {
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

      const closeRes = (await t.mutation(fn.masterClose, { p_master_token: master_token })) as any;
      // v5.0 winner priority: Correct -> Highest Level (Giovanni ADVANCED) -> Fastest
      expect(closeRes.winner_player_id).toBe(players.giovanni.player_id);

      // Dopo chiusura, esito e breakdown v5.0 visibili!
      const closedPSnap = (await t.query(fn.getSnapshot, { game_id, token: players.giovanni.token })) as any;
      expect(closedPSnap.me.answer.correct).toBe(true);
      expect(closedPSnap.me.answer.speed_rank).toBe(3); // salvatore #1, elvira #2, giovanni #3
      expect(closedPSnap.me.answer.premio_awarded).toBe(8); // adv 7 + 3rd speed 1
      expect(closedPSnap.me.answer.mana_awarded).toBe(2); // 3rd fastest correct
    }

    await t.mutation(fn.masterFinishRound, { p_master_token: master_token });
    const snap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    const statsByChar: Record<string, any> = {};
    for (const st of snap.round_stats) {
      const p = snap.players.find((x: any) => x.id === st.player_id);
      statsByChar[p.character_id] = st;
    }

    // Per-question * 5 quizzes (no double-counting at round end!)
    expect(statsByChar.giovanni.premio_gain).toBe(40); // (7+1)*5
    expect(statsByChar.elvira.premio_gain).toBe(30); // (4+2)*5
    expect(statsByChar.salvatore.premio_gain).toBe(25); // (2+3)*5
    expect(statsByChar.roberto.premio_gain).toBe(20); // (4+0)*5
    expect(statsByChar.angelo.premio_gain).toBe(10); // (2+0)*5
    expect(statsByChar.marco.premio_gain).toBe(0);
    expect(statsByChar.humberto.premio_gain).toBe(0);

    // MANA: 1st +4, 2nd +3, 3rd +2, 4th+ +1 among correct only; wrong/timeout = 0
    expect(statsByChar.salvatore.mana_gain).toBe(20); // 4*5
    expect(statsByChar.elvira.mana_gain).toBe(15); // 3*5
    expect(statsByChar.giovanni.mana_gain).toBe(10); // 2*5
    expect(statsByChar.angelo.mana_gain).toBe(5); // 1*5
    expect(statsByChar.roberto.mana_gain).toBe(5); // 1*5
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

    // 5. Marco boost (v5.0: stacking via boost_player_ids)
    const mEv = (await t.mutation(fn.usePower, { p_token: players.marco.token, p_targets: [], p_copied_power: null })) as any;
    after = await getP();
    expect(after.snap.game.boost_round_key).toBe('1-2');
    expect(after.snap.game.boost_player_ids).toContain(players.marco.player_id);
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: mEv.event_id });

    // 6. Salvatore shot (istantaneo — difensore corretto perde 0 MANA!)
    const sEv = (await t.mutation(fn.usePower, { p_token: players.salvatore.token, p_targets: [], p_copied_power: null })) as any;
    expect(sEv.shot).toBe(true);
    const shotSnap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    const gioManaBeforeShot = shotSnap.players.find((x: any) => x.character_id === 'giovanni').mana;
    await t.mutation(fn.submitAnswer, {
      p_token: players.giovanni.token,
      p_choice: shotSnap.master_preview.correct.extreme,
    });
    await t.mutation(fn.masterCloseShot, { p_master_token: master_token });
    const afterShot = await getP();
    expect(afterShot.p.giovanni.mana).toBe(gioManaBeforeShot); // 0 MANA persi!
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
    const hEvDoc = afterH.snap.power_events.find((e: any) => e.id === hEv.event_id);
    expect(Array.isArray(hEvDoc?.result?.impacts)).toBe(true);
    expect(hEvDoc.result.impacts.length).toBeGreaterThanOrEqual(2);
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: hEv.event_id });
    expect((await getP()).snap.game.phase).toBe('round_results');

    // Boost Marco attivo in 1-2 (+ verifica Marco in round_intro + stacking con Humberto copy!)
    await t.mutation(fn.masterNext, { p_master_token: master_token });
    await t.run(async (ctx) => {
      await ctx.db.patch(game_id, { boost_player_id: null, boost_player_ids: [], boost_round_key: null });
      await ctx.db.patch(players.marco.player_id, { mana: 12, power_used_round_key: null });
      await ctx.db.patch(players.humberto.player_id, { mana: 12, power_used_round_key: null });
    });
    const mIntroEv = (await t.mutation(fn.usePower, { p_token: players.marco.token, p_targets: [], p_copied_power: null })) as any;
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: mIntroEv.event_id });
    const hIntroEv = (await t.mutation(fn.usePower, { p_token: players.humberto.token, p_targets: [], p_copied_power: 'marco' })) as any;
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: hIntroEv.event_id });
    const stackedSnap = (await getP()).snap;
    expect(stackedSnap.game.boost_round_key).toBe('1-2');
    expect(stackedSnap.game.boost_player_ids).toContain(players.marco.player_id);
    expect(stackedSnap.game.boost_player_ids).toContain(players.humberto.player_id);
    const prepR2 = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    if (prepR2.phase === 'round_topic_pool') {
      const poolR2 = (await t.mutation(fn.masterResolveTopicPool, { p_master_token: master_token })) as any;
      if (poolR2.phase === 'topic_pick') {
        await t.mutation(fn.masterResolveTopic, { p_master_token: master_token });
      }
    }
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    const gBoost = (await t.query(fn.getSnapshot, { game_id, token: players.giovanni.token })) as any;
    const mBoost = (await t.query(fn.getSnapshot, { game_id, token: players.marco.token })) as any;
    const hBoost = (await t.query(fn.getSnapshot, { game_id, token: players.humberto.token })) as any;
    expect(gBoost.me.allowed_ms).toBe(5000);
    expect(mBoost.me.allowed_ms).toBe(15000);
    expect(hBoost.me.allowed_ms).toBe(15000);
    await t.mutation(fn.masterClose, { p_master_token: master_token });

    // Finale x2 + nessuna finestra MANA (5 quiz advanced solo: (7+3)*2 = 20 each * 5 = 100!)
    await t.run(async (ctx) => {
      await ctx.db.patch(game_id, { stage: 6, round: 1, q_index: 0, q_kind: 'normal', phase: 'round_intro', round_topic_pool: [], round_used_topics: [] });
    });
    const preFin = (await getP()).p.giovanni.premio;
    for (let q = 1; q <= 5; q++) {
      const prepFin = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
      if (prepFin.phase === 'round_topic_pool') {
        const poolFin = (await t.mutation(fn.masterResolveTopicPool, { p_master_token: master_token })) as any;
        if (poolFin.phase === 'topic_pick') {
          await t.mutation(fn.masterResolveTopic, { p_master_token: master_token });
        }
      } else if (prepFin.phase === 'topic_pick') {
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
    expect(postFin - preFin).toBe(100); // 5 * (7 base + 3 speed) * 2 final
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
      p_milestones: [
        { id: 'm1', tile: 53, kind: 'one_vs_one' },
        { id: 'm2', tile: 54, kind: 'team_vs_team' },
        { id: 'm3', tile: 55, kind: 'gold' },
        { id: 'm4', tile: 56, kind: 'one_vs_one' },
        { id: 'm5', tile: 57, kind: 'team_vs_team' },
        { id: 'm6', tile: 58, kind: 'gold' },
      ],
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
      if (pRes.phase === 'round_topic_pool') {
        await t.mutation(fn.masterResolveTopicPool, { p_master_token: master_token });
      } else if (pRes.phase === 'topic_pick') {
        await t.mutation(fn.masterResolveTopic, { p_master_token: master_token });
      }
      await t.mutation(fn.chooseLevel, { p_token: p1.token, p_level: 'medium' });
      let s = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
      expect(s.chosen_count).toBe(1);
      await t.mutation(fn.chooseLevel, { p_token: p2.token, p_level: 'basic' });
      s = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
      expect(s.chosen_count).toBe(2);
      await t.mutation(fn.masterGo, { p_master_token: master_token });
      const ms = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
      await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: ms.master_preview.correct.medium });
      await t.mutation(fn.submitAnswer, { p_token: p2.token, p_choice: (ms.master_preview.correct.basic + 1) % 4 });
      await t.mutation(fn.masterClose, { p_master_token: master_token });
    }

    // 4th quiz rejected because quizzes_per_round = 3
    await expect(t.mutation(fn.masterPrepare, { p_master_token: master_token })).rejects.toThrow(/3 turni/);
    const fin = (await t.mutation(fn.masterFinishRound, { p_master_token: master_token })) as any;
    expect(fin.ok).toBe(true);

    // v5.0: p1 risponde esatto 3 volte (1° ogni volta -> 3 * 4 = 12 MANA), p2 sbaglia sempre -> 0 MANA
    const snapAfter = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    const totalMana = snapAfter.players.reduce((acc: number, p: any) => acc + p.mana, 0);
    expect(totalMana).toBe(12);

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

    // Master abbassa soglia MANA live a 7 -> chi ha 12 MANA può attivare il potere SENZA apertura Master!
    const winner = snapAfter.players.find((p: any) => p.mana === 12);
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
    // 12 - 7 (costo) + refund anti-loop
    const expectedRefund = winner.character_id === 'giovanni' ? 5 : 4;
    expect(winnerAfter.mana).toBe(12 - 7 + expectedRefund);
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

    // Master imposta tempo quiz personalizzato (Stand-By) -> 45 s
    await t.mutation(fn.masterSetRoundTime, { p_master_token: master_token, p_seconds: 45 });
    const pQuiz = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    if (pQuiz.phase === 'round_topic_pool') {
      await t.mutation(fn.masterResolveTopicPool, { p_master_token: master_token });
    }
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    const sQuiz = (await t.query(fn.getSnapshot, { game_id, token: p1.token })) as any;
    expect(sQuiz.me.allowed_ms).toBe(45000);
    await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: 0 });
    await t.mutation(fn.submitAnswer, { p_token: p2.token, p_choice: 0 });
    await t.mutation(fn.masterClose, { p_master_token: master_token });

    // Slot 2 = Mini-Game! (v5.0: prima tutorial calmo 9s, poi timer reale)
    const prepMg = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    expect(prepMg.kind).toBe('minigame');
    if (prepMg.phase === 'topic_pick') {
      await t.mutation(fn.masterResolveTopic, { p_master_token: master_token });
    }
    await t.mutation(fn.chooseLevel, { p_token: p1.token, p_level: 'advanced' });
    await t.mutation(fn.chooseLevel, { p_token: p2.token, p_level: 'basic' });
    const tutMg = (await t.mutation(fn.masterGo, { p_master_token: master_token })) as any;
    expect(tutMg.kind).toBe('minigame_tutorial');
    expect(tutMg.duration_sec).toBe(9);
    const goMg = (await t.mutation(fn.masterStartMinigame, { p_master_token: master_token })) as any;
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
      if (pr.phase === 'round_topic_pool') {
        await t.mutation(fn.masterResolveTopicPool, { p_master_token: master_token });
      } else if (pr.phase === 'topic_pick') {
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
    await t.mutation(fn.masterStartMinigame, { p_master_token: master_token });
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

  it('v5.0 bilingue: 23 temi, 1182 domande con text_en e 4 options_en distinte + shuffle allineato', async () => {
    const themes = new Set(QUIZ_BANK.map((q) => q.theme));
    expect(themes.size).toBe(23);
    for (const reqTheme of [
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
    ]) {
      expect(themes.has(reqTheme)).toBe(true);
    }
    expect(QUIZ_BANK.length).toBe(1182);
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
    const pr = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    if (pr.phase === 'round_topic_pool') {
      await t.mutation(fn.masterResolveTopicPool, { p_master_token: master_token });
    }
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

  it('v5.0: mazzo da 6 su 23 argomenti + GIFT REVERSE streak (reset solo segmento incompleto, furto esclusivo PREMIO/MANA, reset solo lanciatore)', async () => {
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 1,
      p_rounds_per_stage: 2,
      p_quizzes_per_round: 2,
      p_include_final: false,
      p_include_minigame: true,
      p_gr_step_pct: 50,
      p_milestones: [
        { id: 'm1', tile: 53, kind: 'one_vs_one' },
        { id: 'm2', tile: 54, kind: 'team_vs_team' },
        { id: 'm3', tile: 55, kind: 'gold' },
        { id: 'm4', tile: 56, kind: 'one_vs_one' },
        { id: 'm5', tile: 57, kind: 'team_vs_team' },
        { id: 'm6', tile: 58, kind: 'gold' },
      ],
    })) as any;

    const p1 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'giovanni', p_token: null })) as any;
    const p2 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'elvira', p_token: null })) as any;
    await t.mutation(fn.masterStart, { p_master_token: master_token });

    // Inizio Manche 1 -> apre `round_topic_pool` (selezione 6 argomenti tra 23!)
    const poolPrep = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    expect(poolPrep.phase).toBe('round_topic_pool');
    const selected6 = ['harry_potter', 'barbie', 'logica', 'matematica', 'grammatica', 'fantozzi'];
    const poolRes = (await t.mutation(fn.confirmRoundTopicPool, {
      p_token: poolPrep.picker_id === p1.player_id ? p1.token : p2.token,
      p_themes: selected6,
    })) as any;
    expect(poolRes.ok).toBe(true);
    expect(poolRes.pool).toEqual(selected6);

    await t.mutation(fn.chooseLevel, { p_token: p1.token, p_level: 'advanced' });
    await t.mutation(fn.chooseLevel, { p_token: p2.token, p_level: 'medium' });
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    const ms1 = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;

    // Giovanni esatto (+50% GR), Elvira esatto (+50% GR). Giovanni vince per livello (ADVANCED > MEDIUM)!
    await t.run(async (ctx) => ctx.db.patch(game_id, { q_opened_at: Date.now() - 2500 }));
    await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: ms1.master_preview.correct.advanced });
    await t.run(async (ctx) => ctx.db.patch(game_id, { q_opened_at: Date.now() - 1000 }));
    await t.mutation(fn.submitAnswer, { p_token: p2.token, p_choice: ms1.master_preview.correct.medium });
    const close1 = (await t.mutation(fn.masterClose, { p_master_token: master_token })) as any;
    expect(close1.winner_player_id).toBe(p1.player_id);

    // 2ª domanda -> topic_pick dal mazzo di 6 (escluso quello già usato)!
    const q2Prep = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    expect(q2Prep.phase).toBe('topic_pick');
    expect(q2Prep.picker_id).toBe(p1.player_id);
    await expect(t.mutation(fn.chooseTopic, { p_token: p2.token, p_choice: 'fantozzi' })).rejects.toThrow(/Non hai la mano/);
    const chosen2 = (await t.mutation(fn.chooseTopic, { p_token: p1.token, p_choice: 'fantozzi' })) as any;
    expect(chosen2.theme).toBe('fantozzi');

    await t.mutation(fn.chooseLevel, { p_token: p1.token, p_level: 'basic' });
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    const ms2 = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(ms2.master_preview.theme).toBe('fantozzi');
    // p1 esatto (+50% -> 100% L1!), p2 sbaglia (segmento incompleto 50% -> 0%!)
    await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: ms2.master_preview.correct.basic });
    await t.mutation(fn.submitAnswer, { p_token: p2.token, p_choice: (ms2.master_preview.correct.basic + 1) % 4 });
    await t.mutation(fn.masterClose, { p_master_token: master_token });

    const sAfterQ2 = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(sAfterQ2.players.find((x: any) => x.id === p1.player_id).gift_reverse).toBe(100);
    expect(sAfterQ2.players.find((x: any) => x.id === p2.player_id).gift_reverse).toBe(0);

    // p2 è a 0% -> GIFT REVERSE rifiutato (serve almeno Livello 1 = 100%)
    await expect(t.mutation(fn.launchGiftReverse, { p_token: p2.token })).rejects.toThrow(/Livello 1/);

    // Mini-Game -> tutorial 9s -> start -> finish round
    const mgPrep = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    expect(mgPrep.phase).toBe('topic_pick');
    expect(mgPrep.kind).toBe('minigame');
    await t.mutation(fn.chooseTopic, { p_token: p1.token, p_choice: 'uno' });
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    await t.mutation(fn.masterStartMinigame, { p_master_token: master_token });
    // p1 ora a 100% e sbaglia -> resta a 100% (segmento completo protetto)! p2 fa +50%!
    await t.mutation(fn.submitMinigame, { p_token: p1.token, p_solved: false });
    await t.mutation(fn.submitMinigame, { p_token: p2.token, p_solved: true });
    await t.mutation(fn.masterClose, { p_master_token: master_token });
    await t.mutation(fn.masterFinishRound, { p_master_token: master_token });

    // Verifica protezione del segmento completato di p1 (100%) e barra di p2 (50%)
    const sFinR1 = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(sFinR1.players.find((x: any) => x.id === p1.player_id).gift_reverse).toBe(100);
    expect(sFinR1.players.find((x: any) => x.id === p2.player_id).gift_reverse).toBe(50);

    // Master Stand-By: modifica % GIFT REVERSE e assegna +100% a p1 (arriva a 200% = Livello 2!)
    await t.mutation(fn.masterSetGrStepPct, { p_master_token: master_token, p_step_pct: 34 });
    await t.mutation(fn.masterAdjust, {
      p_master_token: master_token,
      p_player_id: p1.player_id,
      p_d_premio: 0,
      p_d_mana: 0,
      p_d_gift_reverse: 100,
      p_reason: 'Stand-By test L2',
    });

    // Passa alla 2ª manche e lancia GIFT REVERSE L2 rubando SOLO PREMIO (fino a 10)!
    await t.mutation(fn.masterNext, { p_master_token: master_token });
    const sBeforeGr = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(sBeforeGr.game.gr_step_pct).toBe(34);
    const p1Before = sBeforeGr.players.find((x: any) => x.id === p1.player_id);
    const p2Before = sBeforeGr.players.find((x: any) => x.id === p2.player_id);
    expect(p1Before.gift_reverse).toBe(200);

    const launched = (await t.mutation(fn.launchGiftReverse, { p_token: p1.token })) as any;
    expect(launched.ok).toBe(true);
    expect(launched.tier).toBe(2);

    // Solo p1 (caster) torna a 0%; p2 conserva il suo 50%!
    const frozenSnap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(frozenSnap.players.find((x: any) => x.id === p1.player_id).gift_reverse).toBe(0);
    expect(frozenSnap.players.find((x: any) => x.id === p2.player_id).gift_reverse).toBe(50);

    await expect(
      t.mutation(fn.confirmGiftReverseTargets, { p_token: p2.token, p_targets: [p1.player_id], p_resource: 'premio' }),
    ).rejects.toThrow(/Solo chi ha lanciato/);
    const conf = (await t.mutation(fn.confirmGiftReverseTargets, {
      p_token: p1.token,
      p_targets: [p2.player_id],
      p_resource: 'premio',
    })) as any;
    expect(conf.ok).toBe(true);
    expect(conf.resource).toBe('premio');
    const expectedSteal = Math.min(10, p2Before.premio);
    expect(conf.stolen).toBe(expectedSteal);

    const afterSteal = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(afterSteal.players.find((x: any) => x.id === p1.player_id).premio).toBe(p1Before.premio + expectedSteal);
    expect(afterSteal.players.find((x: any) => x.id === p2.player_id).premio).toBe(p2Before.premio - expectedSteal);
    // MANA invariati (risorsa esclusiva!)
    expect(afterSteal.players.find((x: any) => x.id === p1.player_id).mana).toBe(p1Before.mana);
    expect(afterSteal.players.find((x: any) => x.id === p2.player_id).mana).toBe(p2Before.mana);

    await t.mutation(fn.masterResumeGiftReverse, { p_master_token: master_token });
    const resumed = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(resumed.game.phase).toBe('round_intro');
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
    const pr1 = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    if (pr1.phase === 'round_topic_pool') {
      await t.mutation(fn.masterResolveTopicPool, { p_master_token: master_token });
    }
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: 0 });
    await t.mutation(fn.submitAnswer, { p_token: p2.token, p_choice: 0 });
    await t.mutation(fn.masterClose, { p_master_token: master_token });

    // Mini-game (tutorial -> live)
    const mg = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    if (mg.phase === 'topic_pick') await t.mutation(fn.masterResolveTopic, { p_master_token: master_token });
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    await t.mutation(fn.masterStartMinigame, { p_master_token: master_token });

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
    const p1Op = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    expect(p1Op.phase).toBe('round_topic_pool');
    expect(p1Op.picker_id).toBe(pl.elvira.player_id); // Vincitore opening sleigh sceglie i 6 argomenti di Manche 1!
    await t.mutation(fn.masterResolveTopicPool, { p_master_token: master_token });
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

  it('v5.0.1 pre-flight audit: topic_pick su Q1 Manche 2+, rollback completo GR su Ripeti Quiz, streak +33% esatta, Marco a q_index=0 da overall_reveal e pavimento pista', async () => {
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 1,
      p_rounds_per_stage: 2,
      p_quizzes_per_round: 3,
      p_include_final: false,
      p_include_minigame: false,
      p_gr_step_pct: 33,
      p_milestones: [
        { id: 'm1', tile: 53, kind: 'one_vs_one' },
        { id: 'm2', tile: 54, kind: 'team_vs_team' },
        { id: 'm3', tile: 55, kind: 'gold' },
        { id: 'm4', tile: 56, kind: 'one_vs_one' },
        { id: 'm5', tile: 57, kind: 'team_vs_team' },
        { id: 'm6', tile: 58, kind: 'gold' },
      ],
    })) as any;

    const p1 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'giovanni', p_token: null })) as any;
    const p2 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'marco', p_token: null })) as any;
    await t.mutation(fn.masterStart, { p_master_token: master_token });

    // 1) Pavimento pista: dopo Opening Sleigh (3/2/2/1/1) anche se il leader sale a 25 in Manche 1, chi ha 1 resta >= 1!
    const fakePlayers = [
      { id: 'a', premio: 25 },
      { id: 'b', premio: 1 },
      { id: 'c', premio: 0 },
    ] as any;
    expect(computeBoardPositions(fakePlayers, 0, 26)).toEqual({ a: 4, b: 1, c: 0 });
    const openingPlayers = [
      { id: 'p1', premio: 3 },
      { id: 'p2', premio: 2 },
      { id: 'p3', premio: 2 },
      { id: 'p4', premio: 1 },
      { id: 'p5', premio: 1 },
    ] as any;
    expect(computeBoardPositions(openingPlayers, 0, 26)).toEqual({ p1: 3, p2: 2, p3: 2, p4: 1, p5: 1 });

    // 2) Streak +33%: 3 esatte consecutive -> 33 -> 66 -> 100% esatti (zero +2% residuo!)
    const pool1 = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    expect(pool1.phase).toBe('round_topic_pool');
    await t.mutation(fn.confirmRoundTopicPool, {
      p_token: pool1.picker_id === p1.player_id ? p1.token : p2.token,
      p_themes: ['harry_potter', 'barbie', 'logica', 'matematica', 'grammatica', 'fantozzi'],
    });

    for (let q = 1; q <= 3; q++) {
      if (q > 1) {
        const pr = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
        if (pr.phase === 'topic_pick') await t.mutation(fn.masterResolveTopic, { p_master_token: master_token });
      }
      await t.mutation(fn.chooseLevel, { p_token: p1.token, p_level: 'basic' });
      await t.mutation(fn.chooseLevel, { p_token: p2.token, p_level: 'basic' });
      await t.mutation(fn.masterGo, { p_master_token: master_token });
      const ms = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
      // Q1 e Q2 entrambi corretti -> Q3: p1 corretto (100%!), p2 corretto (100%!) ma proviamo prima rollback su Q3!
      if (q === 3) {
        // Prima di chiudere Q3: entrambi sono a 66%
        const beforeQ3 = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
        expect(beforeQ3.players.find((x: any) => x.id === p1.player_id).gift_reverse).toBe(66);
        expect(beforeQ3.players.find((x: any) => x.id === p2.player_id).gift_reverse).toBe(66);
        const p1PremBefore = beforeQ3.players.find((x: any) => x.id === p1.player_id).premio;
        const p1ManaBefore = beforeQ3.players.find((x: any) => x.id === p1.player_id).mana;

        // Chiudi Q3 con p1 corretto (+33% -> 100%) e p2 errato (66% -> 0%!)
        await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: ms.master_preview.correct.basic });
        await t.mutation(fn.submitAnswer, { p_token: p2.token, p_choice: (ms.master_preview.correct.basic + 1) % 4 });
        await t.mutation(fn.masterClose, { p_master_token: master_token });
        const afterQ3Close = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
        expect(afterQ3Close.players.find((x: any) => x.id === p1.player_id).gift_reverse).toBe(100);
        expect(afterQ3Close.players.find((x: any) => x.id === p2.player_id).gift_reverse).toBe(0);

        // 3) Master preme RIPETI QUESTO QUIZ dopo la chiusura -> rollback TOTALE di PREMIO, MANA, GR% e streak!
        await t.mutation(fn.masterRedoQuestion, { p_master_token: master_token });
        const afterRedo = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
        expect(afterRedo.players.find((x: any) => x.id === p1.player_id).premio).toBe(p1PremBefore);
        expect(afterRedo.players.find((x: any) => x.id === p1.player_id).mana).toBe(p1ManaBefore);
        expect(afterRedo.players.find((x: any) => x.id === p1.player_id).gift_reverse).toBe(66);
        expect(afterRedo.players.find((x: any) => x.id === p1.player_id).gr_streak).toBe(2);
        expect(afterRedo.players.find((x: any) => x.id === p2.player_id).gift_reverse).toBe(66);
        expect(afterRedo.players.find((x: any) => x.id === p2.player_id).gr_streak).toBe(2);

        // Ripeti Q3: p1 vince (ADV > BAS) e arriva a 100%, p2 sbaglia e scende a 0%
        await t.mutation(fn.chooseLevel, { p_token: p1.token, p_level: 'advanced' });
        await t.mutation(fn.chooseLevel, { p_token: p2.token, p_level: 'basic' });
        await t.mutation(fn.masterGo, { p_master_token: master_token });
        const ms3r = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
        await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: ms3r.master_preview.correct.advanced });
        await t.mutation(fn.submitAnswer, { p_token: p2.token, p_choice: (ms3r.master_preview.correct.basic + 1) % 4 });
        const c3 = (await t.mutation(fn.masterClose, { p_master_token: master_token })) as any;
        expect(c3.winner_player_id).toBe(p1.player_id);
        const s3r = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
        expect(s3r.players.find((x: any) => x.id === p1.player_id).gift_reverse).toBe(100);
        expect(s3r.players.find((x: any) => x.id === p2.player_id).gift_reverse).toBe(0);
      } else {
        await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: ms.master_preview.correct.basic });
        await t.mutation(fn.submitAnswer, { p_token: p2.token, p_choice: ms.master_preview.correct.basic });
        await t.mutation(fn.masterClose, { p_master_token: master_token });
      }
    }

    await t.mutation(fn.masterFinishRound, { p_master_token: master_token });
    await t.mutation(fn.masterNext, { p_master_token: master_token });

    // 4) Marco lancia potere da `overall_reveal` aperto prima di Q1 (q_index === 0) -> boost immediato su 1-2!
    await t.mutation(fn.masterAdjust, {
      p_master_token: master_token,
      p_player_id: p2.player_id,
      p_d_premio: 0,
      p_d_mana: 12,
      p_d_gift_reverse: 0,
      p_reason: 'Marco overall_reveal test',
    });
    await t.mutation(fn.masterShowOverall, { p_master_token: master_token });
    const mOvEv = (await t.mutation(fn.usePower, { p_token: p2.token, p_targets: [], p_copied_power: null })) as any;
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: mOvEv.event_id });
    const afterMarcoOv = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(afterMarcoOv.game.boost_round_key).toBe('1-2');
    expect(afterMarcoOv.game.boost_player_ids).toContain(p2.player_id);
    await t.mutation(fn.masterCloseOverall, { p_master_token: master_token });

    // 5) Manche 2 Q1: dopo la conferma del mazzo da 6 (pool_picker = #1 Generale = p1),
    //    apre `topic_pick` (7s) per il vincitore dell'ultimo turno di Manche 1 (`p1`)!
    const pool2Prep = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    expect(pool2Prep.phase).toBe('round_topic_pool');
    const pool2Res = (await t.mutation(fn.confirmRoundTopicPool, {
      p_token: pool2Prep.picker_id === p1.player_id ? p1.token : p2.token,
      p_themes: ['harry_potter', 'barbie', 'logica', 'matematica', 'grammatica', 'cartoni_tristi'],
    })) as any;
    expect(pool2Res.phase).toBe('topic_pick');
    expect(pool2Res.picker_id).toBe(p1.player_id);
    const chosenQ1R2 = (await t.mutation(fn.chooseTopic, { p_token: p1.token, p_choice: 'cartoni_tristi' })) as any;
    expect(chosenQ1R2.theme).toBe('cartoni_tristi');
  });

  it('v6.0: poteri BEPI e ENZO + copia HUMBERTO + Modalità Custom & pedina personalizzata', async () => {
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 2,
      p_rounds_per_stage: 2,
      p_quizzes_per_round: 2,
      p_include_final: false,
      p_include_minigame: false,
      p_mana_threshold: 10,
      p_custom_mode: true,
      p_declared_players_count: 10,
    })) as any;

    // Crea pedina custom (archetipo anti_leader, param=5)
    const customChar = (await t.mutation(fn.masterCreateCustomCharacter, {
      p_master_token: master_token,
      p_name: 'Giulia',
      p_power_name: 'Sberla Natalizia',
      p_power_desc: 'Ruba 5 PREMIO ai primi 2 leader.',
      p_color: '#EC4899',
      p_accent_color: '#FDE047',
      p_power_archetype: 'anti_leader',
      p_power_param: 5,
    })) as any;
    expect(customChar.char_id).toMatch(/^custom_/);

    const bepi = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'bepi', p_token: null })) as any;
    const enzo = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'enzo', p_token: null })) as any;
    const gio = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'giovanni', p_token: null })) as any;
    const elv = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'elvira', p_token: null })) as any;
    const hum = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'humberto', p_token: null })) as any;
    const giu = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: customChar.char_id, p_token: null })) as any;

    await t.mutation(fn.masterStart, { p_master_token: master_token });

    // Imposta punteggi iniziali per verificare BEPI (top 2 leader) ed ENZO (14 al #1 + % a scalare + drain MANA)
    await t.mutation(fn.masterAdjust, { p_master_token: master_token, p_player_id: bepi.player_id, p_d_premio: 2, p_d_mana: 10 });
    await t.mutation(fn.masterAdjust, { p_master_token: master_token, p_player_id: enzo.player_id, p_d_premio: 5, p_d_mana: 10 });
    await t.mutation(fn.masterAdjust, { p_master_token: master_token, p_player_id: gio.player_id, p_d_premio: 20, p_d_mana: 6 });
    await t.mutation(fn.masterAdjust, { p_master_token: master_token, p_player_id: elv.player_id, p_d_premio: 10, p_d_mana: 4 });
    await t.mutation(fn.masterAdjust, { p_master_token: master_token, p_player_id: hum.player_id, p_d_premio: 6, p_d_mana: 10 });
    await t.mutation(fn.masterAdjust, { p_master_token: master_token, p_player_id: giu.player_id, p_d_premio: 4, p_d_mana: 10 });

    // 1) BEPI: ruba fino a 4 PREMIO ciascuno ai primi 2 avversari (gio 20->16, elv 10->6) => +8 PREMIO, +5 MANA
    const bepiEv = (await t.mutation(fn.usePower, { p_token: bepi.token, p_targets: [], p_copied_power: null })) as any;
    expect(bepiEv.ok).toBe(true);
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: bepiEv.event_id });
    let snap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(snap.players.find((p: any) => p.id === bepi.player_id).premio).toBe(10); // 2 + 8
    expect(snap.players.find((p: any) => p.id === bepi.player_id).mana).toBe(5); // 10 - 10 + 5
    expect(snap.players.find((p: any) => p.id === gio.player_id).premio).toBe(16);
    expect(snap.players.find((p: any) => p.id === elv.player_id).premio).toBe(6);

    // 2) ENZO: leader avversario = gio (16 PREMIO). Cancella 14 a gio (16->2), % a scalare agli altri (bepi 10->1), drena 2 MANA da gio/elv/hum (tot 6 drained -> Enzo +4 + 3 = 7 MANA!)
    const enzoEv = (await t.mutation(fn.usePower, {
      p_token: enzo.token,
      p_targets: [gio.player_id, elv.player_id, hum.player_id],
      p_copied_power: null,
    })) as any;
    expect(enzoEv.ok).toBe(true);
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: enzoEv.event_id });
    snap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(snap.players.find((p: any) => p.id === gio.player_id).premio).toBe(2); // 16 - 14
    expect(snap.players.find((p: any) => p.id === gio.player_id).mana).toBe(4); // 6 - 2
    expect(snap.players.find((p: any) => p.id === elv.player_id).mana).toBe(2); // 4 - 2
    expect(snap.players.find((p: any) => p.id === enzo.player_id).mana).toBe(7); // 10 - 10 + min(8, 3+4)

    // 3) HUMBERTO copia BEPI (ripristina i 2 MANA drenati da ENZO)!
    await t.mutation(fn.masterAdjust, { p_master_token: master_token, p_player_id: hum.player_id, p_d_premio: 0, p_d_mana: 2 });
    const humEv = (await t.mutation(fn.usePower, {
      p_token: hum.token,
      p_targets: [],
      p_copied_power: 'bepi',
    })) as any;
    expect(humEv.ok).toBe(true);
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: humEv.event_id });

    // 4) Pedina custom Giulia usa il suo potere anti_leader!
    const giuEv = (await t.mutation(fn.usePower, {
      p_token: giu.token,
      p_targets: [],
      p_copied_power: null,
    })) as any;
    expect(giuEv.ok).toBe(true);
    await t.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: giuEv.event_id });
  });

  it('v6.0: 6 traguardi Guanto di Sfida (1v1, Team uneven + MVP, Gold, Tabù card redaction & Relay)', async () => {
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 2,
      p_rounds_per_stage: 2,
      p_quizzes_per_round: 1,
      p_include_final: false,
      p_include_minigame: false,
      p_milestones: [
        { id: 'm1', tile: 5, kind: 'team_vs_team' },
        { id: 'm2', tile: 18, kind: 'one_vs_one' },
        { id: 'm3', tile: 26, kind: 'gold' },
        { id: 'm4', tile: 34, kind: 'one_vs_one' },
        { id: 'm5', tile: 42, kind: 'team_vs_team' },
        { id: 'm6', tile: 50, kind: 'gold' },
      ],
    })) as any;

    const p1 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'bepi', p_token: null })) as any;
    const p2 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'enzo', p_token: null })) as any;
    const p3 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'giovanni', p_token: null })) as any;
    await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'elvira', p_token: null });
    await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'roberto', p_token: null });

    await t.mutation(fn.masterStart, { p_master_token: master_token });
    // Completa rapidamente manche 1 così leader è alla casella >= 14 (> traguardo 5!)
    const prep = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    if (prep.phase === 'round_topic_pool') await t.mutation(fn.masterResolveTopicPool, { p_master_token: master_token });
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    const ms = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: ms.master_preview.correct.basic });
    await t.mutation(fn.masterClose, { p_master_token: master_token });
    await t.mutation(fn.masterFinishRound, { p_master_token: master_token });

    const triggerRes = (await t.mutation(fn.masterNext, { p_master_token: master_token })) as any;
    expect(triggerRes.phase).toBe('gauntlet_setup');
    expect(triggerRes.milestone).toBe('m1');

    // Team vs Team sbilanciato: 2 (Team A: p1 + p2) vs 3 (Team B: p3 + p4 + p5)
    await t.mutation(fn.gauntletSelectRivals, {
      p_token: p1.token,
      p_selected_ids: [p2.player_id],
    });
    await t.mutation(fn.gauntletSelectMinigame, {
      p_token: p1.token,
      p_minigame: 'taboo',
    });
    await t.mutation(fn.masterStartGauntlet, { p_master_token: master_token });

    // Verifica redazione carta Tabù per il compagno indovinatore p2 (stessa squadra attiva A, non suggeritore!)
    const clueSnap = (await t.query(fn.getSnapshot, { game_id, token: p1.token })) as any;
    const guesserSnap = (await t.query(fn.getSnapshot, { game_id, token: p2.token })) as any;
    const watcherSnap = (await t.query(fn.getSnapshot, { game_id, token: p3.token })) as any;
    expect(clueSnap.taboo_card.hidden_for_guesser).toBe(false);
    expect(guesserSnap.taboo_card.hidden_for_guesser).toBe(true);
    expect(watcherSnap.taboo_card.hidden_for_guesser).toBe(false);

    // Indovina +1 casella, poi avversario Buzzer -1 casella
    await t.mutation(fn.gauntletTabooAction, { p_token: p1.token, p_action: 'guessed' });
    let sTab = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(sTab.game.active_gauntlet.taboo_state.pos_a).toBe(1);
    await t.mutation(fn.gauntletTabooAction, { p_token: p3.token, p_action: 'buzz' });
    sTab = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(sTab.game.active_gauntlet.taboo_state.pos_a).toBe(0);

    // Altre 2 indovinate per far vincere Team A (+2 caselle)
    await t.mutation(fn.gauntletTabooAction, { p_token: p1.token, p_action: 'guessed' });
    await t.mutation(fn.gauntletTabooAction, { p_token: p1.token, p_action: 'guessed' });
    const finG = (await t.mutation(fn.masterFinishGauntlet, { p_master_token: master_token })) as any;
    expect(finG.results.winner_side).toBe('A');
    expect(finG.results.mvp_player_id).toBe(p1.player_id);
    const p1Aw = finG.results.awards.find((a: any) => a.player_id === p1.player_id);
    expect(p1Aw.d_premio).toBe(13); // 10 team win + 3 MVP!
    const p3Aw = finG.results.awards.find((a: any) => a.player_id === p3.player_id);
    expect(p3Aw.d_mana).toBe(1); // consolation mana for losing team

    const closedG = (await t.mutation(fn.masterCloseGauntlet, { p_master_token: master_token })) as any;
    expect(closedG.stage).toBe(1);
    expect(closedG.round).toBe(2);
  });

  it('v6.0.1 audit fixes: F1 tie-break Staffetta, F3 GR block in gauntlet, F4 taboo 1v1 block, F5 next_turn auth, F6 mana cap 25, F7 curve, F9 trap decrease', async () => {
    // 1) F4 + F3 + F6 + F9 in a 1v1 milestone game
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 2,
      p_rounds_per_stage: 2,
      p_quizzes_per_round: 1,
      p_include_final: false,
      p_include_minigame: false,
      p_milestones: [
        { id: 'm1', tile: 5, kind: 'one_vs_one' },
        { id: 'm2', tile: 18, kind: 'team_vs_team' },
        { id: 'm3', tile: 26, kind: 'gold' },
        { id: 'm4', tile: 34, kind: 'one_vs_one' },
        { id: 'm5', tile: 42, kind: 'team_vs_team' },
        { id: 'm6', tile: 50, kind: 'gold' },
      ],
    })) as any;

    const p1 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'giovanni', p_token: null })) as any;
    const p2 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'elvira', p_token: null })) as any;
    const p3 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'roberto', p_token: null })) as any;
    const p4 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'angelo', p_token: null })) as any;
    const p5 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'salvatore', p_token: null })) as any;

    // F6: Master MANA threshold cap is 25 (no longer 20)
    const mtRes = (await t.mutation(fn.masterSetManaThreshold, { p_master_token: master_token, p_threshold: 25 })) as any;
    expect(mtRes.mana_threshold).toBe(25);
    await t.mutation(fn.masterSetManaThreshold, { p_master_token: master_token, p_threshold: 10 });

    await t.mutation(fn.masterStart, { p_master_token: master_token });
    // Give p1 100% GR so we can test F3 block inside gauntlet_*
    await t.mutation(fn.masterAdjust, { p_master_token: master_token, p_player_id: p1.player_id, p_d_premio: 0, p_d_mana: 0, p_d_gift_reverse: 100 });

    // Complete round 1 so p1 crosses tile 5 -> gauntlet_setup (1v1)
    const prep = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    if (prep.phase === 'round_topic_pool') await t.mutation(fn.masterResolveTopicPool, { p_master_token: master_token });
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    const ms = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: ms.master_preview.correct.basic });
    await t.mutation(fn.masterClose, { p_master_token: master_token });
    await t.mutation(fn.masterFinishRound, { p_master_token: master_token });

    const tr = (await t.mutation(fn.masterNext, { p_master_token: master_token })) as any;
    expect(tr.phase).toBe('gauntlet_setup');

    // F3: Gift Reverse blocked during gauntlet_setup
    await expect(t.mutation(fn.launchGiftReverse, { p_token: p1.token })).rejects.toThrow(/non attivabile/);

    // F4: Tabù blocked in 1v1
    await t.mutation(fn.gauntletSelectRivals, { p_token: p1.token, p_selected_ids: [p2.player_id] });
    await expect(t.mutation(fn.gauntletSelectMinigame, { p_token: p1.token, p_minigame: 'taboo' })).rejects.toThrow(/Team vs Team/i);

    // Choose topo -> start gauntlet_live
    await t.mutation(fn.gauntletSelectMinigame, { p_token: p1.token, p_minigame: 'topo' });
    await t.mutation(fn.masterStartGauntlet, { p_master_token: master_token });

    // F3: Gift Reverse also blocked during gauntlet_live
    await expect(t.mutation(fn.launchGiftReverse, { p_token: p1.token })).rejects.toThrow(/non attivabile/);

    // F9: gauntletSyncScore allows legitimate trap decrease (10 -> 8)
    await t.mutation(fn.gauntletSyncScore, { p_token: p1.token, p_score: 10 });
    await t.mutation(fn.gauntletSyncScore, { p_token: p1.token, p_score: 8 });
    const sTrap = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(sTrap.gauntlet_scores.find((r: any) => r.player_id === p1.player_id).score).toBe(8);

    // F10: gauntlet_triggered event is logged in feed
    expect(sTrap.events.some((e: any) => e.type === 'gauntlet_triggered')).toBe(true);
    await t.mutation(fn.masterFinishGauntlet, { p_master_token: master_token });
    await t.mutation(fn.masterCloseGauntlet, { p_master_token: master_token });

    // 2) F1 + F5 in a 2v3 Team vs Team game (Staffetta tie-break & Tabù next_turn auth)
    const g2 = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 2,
      p_rounds_per_stage: 2,
      p_quizzes_per_round: 1,
      p_include_final: false,
      p_include_minigame: false,
      p_milestones: [
        { id: 'm1', tile: 5, kind: 'team_vs_team' },
        { id: 'm2', tile: 18, kind: 'one_vs_one' },
        { id: 'm3', tile: 26, kind: 'gold' },
        { id: 'm4', tile: 34, kind: 'one_vs_one' },
        { id: 'm5', tile: 42, kind: 'team_vs_team' },
        { id: 'm6', tile: 50, kind: 'gold' },
      ],
    })) as any;
    const a1 = (await t.mutation(fn.joinGame, { p_code: g2.code, p_character_id: 'bepi', p_token: null })) as any;
    const a2 = (await t.mutation(fn.joinGame, { p_code: g2.code, p_character_id: 'enzo', p_token: null })) as any;
    const b1 = (await t.mutation(fn.joinGame, { p_code: g2.code, p_character_id: 'marco', p_token: null })) as any;
    const b2 = (await t.mutation(fn.joinGame, { p_code: g2.code, p_character_id: 'humberto', p_token: null })) as any;
    const b3 = (await t.mutation(fn.joinGame, { p_code: g2.code, p_character_id: 'giovanni', p_token: null })) as any;

    await t.mutation(fn.masterStart, { p_master_token: g2.master_token });
    const pr2 = (await t.mutation(fn.masterPrepare, { p_master_token: g2.master_token })) as any;
    if (pr2.phase === 'round_topic_pool') await t.mutation(fn.masterResolveTopicPool, { p_master_token: g2.master_token });
    await t.mutation(fn.masterGo, { p_master_token: g2.master_token });
    const ms2 = (await t.query(fn.getSnapshot, { game_id: g2.game_id, token: g2.master_token })) as any;
    await t.mutation(fn.submitAnswer, { p_token: a1.token, p_choice: ms2.master_preview.correct.basic });
    await t.mutation(fn.masterClose, { p_master_token: g2.master_token });
    await t.mutation(fn.masterFinishRound, { p_master_token: g2.master_token });
    await t.mutation(fn.masterNext, { p_master_token: g2.master_token });

    // Team A (2 runners: a1, a2) vs Team B (3 runners: b1, b2, b3)
    await t.mutation(fn.gauntletSelectRivals, { p_token: a1.token, p_selected_ids: [a2.player_id] });
    await t.mutation(fn.gauntletSelectMinigame, { p_token: a1.token, p_minigame: 'ostacoli' });
    await t.mutation(fn.masterStartGauntlet, { p_master_token: g2.master_token });

    // Both teams finish 100%, Team B has HIGHER raw sum (300 vs 200) but Team A finished EARLIER!
    await t.mutation(fn.gauntletSyncScore, { p_token: a1.token, p_score: 100, p_progress: 100, p_finished_leg: true });
    await t.mutation(fn.gauntletSyncScore, { p_token: a2.token, p_score: 100, p_progress: 100, p_finished_leg: true });
    await t.mutation(fn.gauntletSyncScore, { p_token: b1.token, p_score: 100, p_progress: 100, p_finished_leg: true });
    await t.mutation(fn.gauntletSyncScore, { p_token: b2.token, p_score: 100, p_progress: 100, p_finished_leg: true });
    await t.mutation(fn.gauntletSyncScore, { p_token: b3.token, p_score: 100, p_progress: 100, p_finished_leg: true });
    await t.run(async (ctx) => {
      const rows = await (ctx.db as any)
        .query('gauntlet_scores')
        .withIndex('by_game_milestone', (q: any) => q.eq('game_id', g2.game_id).eq('milestone_id', 'm1'))
        .collect();
      for (const r of rows) {
        const isA = r.player_id === a1.player_id || r.player_id === a2.player_id;
        await ctx.db.patch(r._id, { updated_at: isA ? 1000 : 2000 });
      }
    });
    const finRelay = (await t.mutation(fn.masterFinishGauntlet, { p_master_token: g2.master_token })) as any;
    expect(finRelay.results.winner_side).toBe('A'); // Earlier finish beats larger raw team sum!
    await t.mutation(fn.masterCloseGauntlet, { p_master_token: g2.master_token });

    // 3) F5: Tabù next_turn authorization (opponent rejected before deadline)
    const g3 = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 2,
      p_rounds_per_stage: 2,
      p_quizzes_per_round: 1,
      p_include_final: false,
      p_include_minigame: false,
      p_milestones: [
        { id: 'm1', tile: 5, kind: 'team_vs_team' },
        { id: 'm2', tile: 18, kind: 'one_vs_one' },
        { id: 'm3', tile: 26, kind: 'gold' },
        { id: 'm4', tile: 34, kind: 'one_vs_one' },
        { id: 'm5', tile: 42, kind: 'team_vs_team' },
        { id: 'm6', tile: 50, kind: 'gold' },
      ],
    })) as any;
    const t1 = (await t.mutation(fn.joinGame, { p_code: g3.code, p_character_id: 'giovanni', p_token: null })) as any;
    const t2 = (await t.mutation(fn.joinGame, { p_code: g3.code, p_character_id: 'elvira', p_token: null })) as any;
    const t3 = (await t.mutation(fn.joinGame, { p_code: g3.code, p_character_id: 'roberto', p_token: null })) as any;
    const t4 = (await t.mutation(fn.joinGame, { p_code: g3.code, p_character_id: 'marco', p_token: null })) as any;
    await t.mutation(fn.masterStart, { p_master_token: g3.master_token });
    const pr3 = (await t.mutation(fn.masterPrepare, { p_master_token: g3.master_token })) as any;
    if (pr3.phase === 'round_topic_pool') await t.mutation(fn.masterResolveTopicPool, { p_master_token: g3.master_token });
    await t.mutation(fn.masterGo, { p_master_token: g3.master_token });
    const ms3 = (await t.query(fn.getSnapshot, { game_id: g3.game_id, token: g3.master_token })) as any;
    await t.mutation(fn.submitAnswer, { p_token: t1.token, p_choice: ms3.master_preview.correct.basic });
    await t.mutation(fn.masterClose, { p_master_token: g3.master_token });
    await t.mutation(fn.masterFinishRound, { p_master_token: g3.master_token });
    await t.mutation(fn.masterNext, { p_master_token: g3.master_token });
    await t.mutation(fn.gauntletSelectRivals, { p_token: t1.token, p_selected_ids: [t2.player_id] });
    await t.mutation(fn.gauntletSelectMinigame, { p_token: t1.token, p_minigame: 'taboo' });
    await t.mutation(fn.masterStartGauntlet, { p_master_token: g3.master_token });

    // t3 is opponent and clock has NOT expired -> next_turn must be rejected
    await expect(t.mutation(fn.gauntletTabooAction, { p_token: t3.token, p_action: 'next_turn' })).rejects.toThrow(/cambiare turno/);
    // t1 is active clue giver -> allowed!
    const okTurn = (await t.mutation(fn.gauntletTabooAction, { p_token: t1.token, p_action: 'next_turn' })) as any;
    expect(okTurn.active_team).toBe('B');

    // 4) F7: custom_mode with declared_players_count=10 but only 2 joined players scales on ACTUAL players.length (2), NOT 10!
    const g4 = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 1,
      p_rounds_per_stage: 1,
      p_quizzes_per_round: 1,
      p_include_final: false,
      p_include_minigame: false,
      p_custom_mode: true,
      p_declared_players_count: 10,
      p_milestones: [
        { id: 'm1', tile: 53, kind: 'one_vs_one' },
        { id: 'm2', tile: 54, kind: 'team_vs_team' },
        { id: 'm3', tile: 55, kind: 'gold' },
        { id: 'm4', tile: 56, kind: 'one_vs_one' },
        { id: 'm5', tile: 57, kind: 'team_vs_team' },
        { id: 'm6', tile: 58, kind: 'gold' },
      ],
    })) as any;
    const c1 = (await t.mutation(fn.joinGame, { p_code: g4.code, p_character_id: 'giovanni', p_token: null })) as any;
    await t.mutation(fn.joinGame, { p_code: g4.code, p_character_id: 'elvira', p_token: null });
    await t.mutation(fn.masterStart, { p_master_token: g4.master_token });
    const pr4 = (await t.mutation(fn.masterPrepare, { p_master_token: g4.master_token })) as any;
    if (pr4.phase === 'round_topic_pool') await t.mutation(fn.masterResolveTopicPool, { p_master_token: g4.master_token });
    await t.mutation(fn.masterGo, { p_master_token: g4.master_token });
    const ms4 = (await t.query(fn.getSnapshot, { game_id: g4.game_id, token: g4.master_token })) as any;
    await t.mutation(fn.submitAnswer, { p_token: c1.token, p_choice: ms4.master_preview.correct.basic });
    await t.mutation(fn.masterClose, { p_master_token: g4.master_token });
    const s4 = (await t.query(fn.getSnapshot, { game_id: g4.game_id, token: g4.master_token })) as any;
    const c1Row = s4.players.find((p: any) => p.id === c1.player_id);
    // basic (2) + speedRank 1 for 2 actual players (3) = 5 PREMIO, mana = 4 (if inflated to 10 it would be 6 PREMIO / 5 MANA!)
    expect(c1Row.premio).toBe(5);
    expect(c1Row.mana).toBe(4);

    // Keep unused vars referenced cleanly
    expect([p3.player_id, p4.player_id, p5.player_id, t4.player_id].length).toBe(4);
  });

  it('v6.1: durata Guanto modificabile pre/live, vincitore 1v1 con winner_character e Tabù lampo >50%', async () => {
    const { game_id, code, master_token } = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 2,
      p_rounds_per_stage: 2,
      p_quizzes_per_round: 1,
      p_include_final: false,
      p_include_minigame: false,
      p_milestones: [
        { id: 'm1', tile: 5, kind: 'one_vs_one' },
        { id: 'm2', tile: 18, kind: 'team_vs_team' },
        { id: 'm3', tile: 26, kind: 'gold' },
        { id: 'm4', tile: 34, kind: 'one_vs_one' },
        { id: 'm5', tile: 42, kind: 'team_vs_team' },
        { id: 'm6', tile: 50, kind: 'gold' },
      ],
    })) as any;

    const p1 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'enzo', p_token: null })) as any;
    const p2 = (await t.mutation(fn.joinGame, { p_code: code, p_character_id: 'bepi', p_token: null })) as any;
    await t.mutation(fn.masterStart, { p_master_token: master_token });
    const prep = (await t.mutation(fn.masterPrepare, { p_master_token: master_token })) as any;
    if (prep.phase === 'round_topic_pool') await t.mutation(fn.masterResolveTopicPool, { p_master_token: master_token });
    await t.mutation(fn.masterGo, { p_master_token: master_token });
    const ms = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    await t.mutation(fn.submitAnswer, { p_token: p1.token, p_choice: ms.master_preview.correct.basic });
    await t.mutation(fn.masterClose, { p_master_token: master_token });
    await t.mutation(fn.masterFinishRound, { p_master_token: master_token });
    await t.mutation(fn.masterNext, { p_master_token: master_token });

    // 1) Pre-match duration change in gauntlet_setup (120 -> 90s)
    const setPre = (await t.mutation(fn.masterSetGauntletDuration, { p_master_token: master_token, p_seconds: 90 })) as any;
    expect(setPre.gauntlet_duration_sec).toBe(90);

    await t.mutation(fn.gauntletSelectRivals, { p_token: p1.token, p_selected_ids: [p2.player_id] });
    await t.mutation(fn.gauntletSelectMinigame, { p_token: p1.token, p_minigame: 'topo' });
    await t.mutation(fn.masterStartGauntlet, { p_master_token: master_token });

    // 2) Live duration adjustment during gauntlet_live (+30s, then -15s) — must NOT alter default game.gauntlet_duration_sec (90s)!
    const beforeLive = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    const dl0 = Date.parse(beforeLive.game.active_gauntlet.deadline);
    const adjPlus = (await t.mutation(fn.masterSetGauntletDuration, { p_master_token: master_token, p_delta_seconds: 30 })) as any;
    expect(adjPlus.deadline - dl0).toBeGreaterThanOrEqual(29000);
    const adjMinus = (await t.mutation(fn.masterSetGauntletDuration, { p_master_token: master_token, p_delta_seconds: -15 })) as any;
    expect(adjPlus.deadline - adjMinus.deadline).toBeGreaterThanOrEqual(14000);
    const afterLiveAdj = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    expect(afterLiveAdj.game.gauntlet_duration_sec).toBe(90);

    // 3) F-01 (knockback decimal progress) & F-02 (+88 wizard spell score not truncated at +80)
    await t.mutation(fn.gauntletSyncScore, { p_token: p1.token, p_score: 0, p_progress: 50 });
    await t.mutation(fn.gauntletSyncScore, { p_token: p1.token, p_score: 88, p_progress: 47.5 });
    const sF12 = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    const p1F12 = sF12.gauntlet_scores.find((r: any) => r.player_id === p1.player_id);
    expect(p1F12.score).toBe(88);
    expect(p1F12.progress).toBe(47.5);

    // 4) 1v1 winner logs winner_character (enzo), never just generic team!
    await t.mutation(fn.gauntletSyncScore, { p_token: p1.token, p_score: 94 });
    await t.mutation(fn.gauntletSyncScore, { p_token: p2.token, p_score: 10 });
    await t.mutation(fn.masterFinishGauntlet, { p_master_token: master_token });
    const sFin = (await t.query(fn.getSnapshot, { game_id, token: master_token })) as any;
    const finEv = sFin.events.find((e: any) => e.type === 'gauntlet_finished');
    expect(finEv).toBeDefined();
    expect(finEv.payload.mode).toBe('one_vs_one');
    expect(finEv.payload.winner_character).toBe('enzo');
    expect(sFin.events.some((e: any) => e.type === 'gauntlet_duration_changed')).toBe(true);

    // 4) Tabù blitz escalation after >50% elapsed (20s / 2 passes) and >75% (15s)
    const g2 = (await t.mutation(fn.createGame, {
      p_pin: '2512',
      p_stages_count: 2,
      p_rounds_per_stage: 2,
      p_quizzes_per_round: 1,
      p_include_final: false,
      p_include_minigame: false,
      p_milestones: [
        { id: 'm1', tile: 5, kind: 'team_vs_team' },
        { id: 'm2', tile: 18, kind: 'one_vs_one' },
        { id: 'm3', tile: 26, kind: 'gold' },
        { id: 'm4', tile: 34, kind: 'one_vs_one' },
        { id: 'm5', tile: 42, kind: 'team_vs_team' },
        { id: 'm6', tile: 50, kind: 'gold' },
      ],
    })) as any;
    const t1 = (await t.mutation(fn.joinGame, { p_code: g2.code, p_character_id: 'giovanni', p_token: null })) as any;
    const t2 = (await t.mutation(fn.joinGame, { p_code: g2.code, p_character_id: 'elvira', p_token: null })) as any;
    await t.mutation(fn.joinGame, { p_code: g2.code, p_character_id: 'roberto', p_token: null });
    await t.mutation(fn.joinGame, { p_code: g2.code, p_character_id: 'marco', p_token: null });
    await t.mutation(fn.masterStart, { p_master_token: g2.master_token });
    const pr2 = (await t.mutation(fn.masterPrepare, { p_master_token: g2.master_token })) as any;
    if (pr2.phase === 'round_topic_pool') await t.mutation(fn.masterResolveTopicPool, { p_master_token: g2.master_token });
    await t.mutation(fn.masterGo, { p_master_token: g2.master_token });
    const ms2 = (await t.query(fn.getSnapshot, { game_id: g2.game_id, token: g2.master_token })) as any;
    await t.mutation(fn.submitAnswer, { p_token: t1.token, p_choice: ms2.master_preview.correct.basic });
    await t.mutation(fn.masterClose, { p_master_token: g2.master_token });
    await t.mutation(fn.masterFinishRound, { p_master_token: g2.master_token });
    await t.mutation(fn.masterNext, { p_master_token: g2.master_token });
    await t.mutation(fn.gauntletSelectRivals, { p_token: t1.token, p_selected_ids: [t2.player_id] });
    await t.mutation(fn.gauntletSelectMinigame, { p_token: t1.token, p_minigame: 'taboo' });
    await t.mutation(fn.masterStartGauntlet, { p_master_token: g2.master_token });

    // Simulate 60% elapsed (72s of 120s)
    await t.run(async (ctx) => {
      const gDoc = await ctx.db.get(g2.game_id);
      const now = Date.now();
      await ctx.db.patch(g2.game_id, {
        active_gauntlet: {
          ...(gDoc as any).active_gauntlet,
          started_at: now - 72000,
          deadline: now + 48000,
        },
      });
    });
    await t.mutation(fn.gauntletTabooAction, { p_master_token: g2.master_token, p_action: 'next_turn' });
    const sTab50 = (await t.query(fn.getSnapshot, { game_id: g2.game_id, token: g2.master_token })) as any;
    const ts50 = sTab50.game.active_gauntlet.taboo_state;
    expect(ts50.passes_left).toBe(2);
    expect(Date.parse(ts50.turn_deadline) - Date.parse(ts50.turn_started_at)).toBe(20000);
  });
});
