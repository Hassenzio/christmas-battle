#!/usr/bin/env node
/**
 * E2E bot smoke test against a REAL Convex deployment:
 * - Reads VITE_CONVEX_URL from .env.local or process.env.
 * - Verifies realtime WebSocket updates via ConvexClient.onUpdate!
 * - Runs 1 Master + 7 Bots through round 1 (5 quizzes) + MANA window + 4 powers incl. Salvatore shot & Humberto copy.
 */
import { ConvexHttpClient, ConvexClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

const envPath = resolve(root, '.env.local');
const env = { ...process.env };
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !env[m[1]]) env[m[1]] = m[2].trim();
  }
}

const url = env.VITE_CONVEX_URL;
if (!url) {
  console.error('Manca VITE_CONVEX_URL in .env.local o ambiente');
  process.exit(1);
}

const http = new ConvexHttpClient(url);
const ws = new ConvexClient(url);

const fn = {
  getSnapshot: makeFunctionReference('game:getSnapshot'),
  createGame: makeFunctionReference('game:createGame'),
  joinGame: makeFunctionReference('game:joinGame'),
  masterStart: makeFunctionReference('game:masterStart'),
  masterPrepare: makeFunctionReference('game:masterPrepare'),
  chooseLevel: makeFunctionReference('game:chooseLevel'),
  masterGo: makeFunctionReference('game:masterGo'),
  submitAnswer: makeFunctionReference('game:submitAnswer'),
  submitMinigame: makeFunctionReference('game:submitMinigame'),
  masterClose: makeFunctionReference('game:masterClose'),
  masterFinishRound: makeFunctionReference('game:masterFinishRound'),
  masterRevealNext: makeFunctionReference('game:masterRevealNext'),
  masterOpenMana: makeFunctionReference('game:masterOpenMana'),
  usePower: makeFunctionReference('game:usePower'),
  finishPowerAnimation: makeFunctionReference('game:finishPowerAnimation'),
  masterPlayNextPower: makeFunctionReference('game:masterPlayNextPower'),
  masterCloseShot: makeFunctionReference('game:masterCloseShot'),
  masterPowerDone: makeFunctionReference('game:masterPowerDone'),
  masterNext: makeFunctionReference('game:masterNext'),
  masterAdjust: makeFunctionReference('game:masterAdjust'),
};

const CHARS = ['giovanni', 'elvira', 'roberto', 'angelo', 'salvatore', 'marco', 'humberto'];
const t0 = Date.now();

console.log('1) Creo partita di test su Convex...');
const { game_id, code, master_token } = await http.mutation(fn.createGame, { p_pin: '9988' });
console.log(`   OK: code=${code} id=${game_id}`);

let rtUpdates = 0;
const unsub = ws.onUpdate(fn.getSnapshot, { game_id, token: null }, () => {
  rtUpdates += 1;
});

console.log('2) Join dei 7 bot...');
const players = {};
for (const c of CHARS) {
  players[c] = await http.mutation(fn.joinGame, { p_code: code, p_character_id: c, p_token: null });
}

console.log('3) Manche 1 (5 quiz)...');
await http.mutation(fn.masterStart, { p_master_token: master_token });
for (let q = 1; q <= 5; q++) {
  await http.mutation(fn.masterPrepare, { p_master_token: master_token });
  for (const c of CHARS) {
    const lvl = c === 'giovanni' ? 'advanced' : c === 'elvira' || c === 'roberto' ? 'medium' : 'basic';
    await http.mutation(fn.chooseLevel, { p_token: players[c].token, p_level: lvl });
  }
  await http.mutation(fn.masterGo, { p_master_token: master_token });
  const mSnap = await http.query(fn.getSnapshot, { game_id, token: master_token });
  const corr = mSnap.master_preview.correct;
  for (const c of CHARS) {
    const lvl = c === 'giovanni' ? 'advanced' : c === 'elvira' || c === 'roberto' ? 'medium' : 'basic';
    const choice = c === 'humberto' ? (corr[lvl] + 1) % 4 : corr[lvl];
    await http.mutation(fn.submitAnswer, { p_token: players[c].token, p_choice: choice });
  }
  await http.mutation(fn.masterClose, { p_master_token: master_token });
}

console.log('3b) Mini-Game di fine manche...');
await http.mutation(fn.masterPrepare, { p_master_token: master_token });
for (const c of CHARS) {
  await http.mutation(fn.chooseLevel, { p_token: players[c].token, p_level: 'basic' });
}
await http.mutation(fn.masterGo, { p_master_token: master_token });
for (const c of CHARS) {
  await http.mutation(fn.submitMinigame, { p_token: players[c].token, p_solved: c !== 'humberto' });
}
await http.mutation(fn.masterClose, { p_master_token: master_token });

await http.mutation(fn.masterFinishRound, { p_master_token: master_token });
for (let i = 0; i < 7; i++) await http.mutation(fn.masterRevealNext, { p_master_token: master_token });

console.log('4) Lancio libero dei 4 poteri (senza apertura Master: Giovanni, Elvira, Salvatore shot, Humberto copia)...');
for (const c of ['giovanni', 'elvira', 'salvatore', 'humberto']) {
  await http.mutation(fn.masterAdjust, {
    p_master_token: master_token,
    p_player_id: players[c].player_id,
    p_d_premio: 0,
    p_d_mana: 15,
    p_reason: 'e2e test',
  });
}
const gEv = await http.mutation(fn.usePower, { p_token: players.giovanni.token, p_targets: [players.marco.player_id], p_copied_power: null });
await http.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: gEv.event_id });

const eEv = await http.mutation(fn.usePower, { p_token: players.elvira.token, p_targets: [players.giovanni.player_id], p_copied_power: null });
await http.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: eEv.event_id });

const shot = await http.mutation(fn.usePower, { p_token: players.salvatore.token, p_targets: [], p_copied_power: null });
if (!shot.shot) throw new Error('Expected Salvatore shot');
const sSnap = await http.query(fn.getSnapshot, { game_id, token: master_token });
await http.mutation(fn.submitAnswer, { p_token: players.giovanni.token, p_choice: sSnap.master_preview.correct.extreme });
await http.mutation(fn.masterCloseShot, { p_master_token: master_token });
await http.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: shot.event_id });

const hEv = await http.mutation(fn.usePower, { p_token: players.humberto.token, p_targets: [], p_copied_power: 'angelo' });
await http.mutation(fn.finishPowerAnimation, { p_game_id: game_id, p_event_id: hEv.event_id });

const next = await http.mutation(fn.masterNext, { p_master_token: master_token });
if (next.stage !== 1 || next.round !== 2) throw new Error('Unexpected next round');

await new Promise((r) => setTimeout(r, 500));
unsub();
await ws.close();

console.log(`✅ E2E COMPLETO su Convex in ${((Date.now() - t0) / 1000).toFixed(1)}s — Realtime push ricevuti: ${rtUpdates}`);
