import { scaledManaRefund } from './i18n';
import type { Character, CharacterId, Player, PowerEvent, PowerImpact } from './types';

/**
 * Calcola lato client un PowerEvent di anteprima (0 MANA spesi, 0 scritture DB)
 * rispecchiando esattamente la matematica di executePowerEvent in convex/game.ts.
 */
export function buildPowerPreviewEvent(params: {
  caster: Player;
  players: Player[];
  characters: Character[];
  manaThreshold: number;
  copiedPower?: CharacterId | null;
  chosenTargets?: string[];
  roundTimeSec?: number;
  lang?: 'it' | 'en';
}): PowerEvent {
  const {
    caster,
    players,
    characters,
    manaThreshold,
    copiedPower = null,
    chosenTargets = [],
    roundTimeSec = 10,
    lang = 'it',
  } = params;
  const en = lang === 'en';
  const effPower: string = caster.character_id === 'humberto' ? (copiedPower ?? 'bepi') : caster.character_id;
  const effChar = characters.find((c) => c.id === effPower);
  const opponents = players
    .filter((p) => p.id !== caster.id)
    .sort((a, b) => b.premio - a.premio || b.mana - a.mana);

  const impacts: PowerImpact[] = [];
  const deltas: Record<string, { premio: number; mana: number }> = {};

  const push = (pl: Player, role: 'caster' | 'target', dp: number, dm: number) => {
    deltas[pl.id] = { premio: dp, mana: dm };
    impacts.push({
      player_id: pl.id,
      character_id: pl.character_id,
      role,
      premio_before: pl.premio,
      premio_after: Math.max(0, pl.premio + dp),
      d_premio: dp,
      mana_before: pl.mana,
      mana_after: Math.max(0, pl.mana + dm),
      d_mana: dm,
    });
  };

  const pickTargets = (count: number): Player[] => {
    if (chosenTargets.length > 0) {
      const fromChosen = chosenTargets
        .map((id) => opponents.find((o) => o.id === id))
        .filter((x): x is Player => Boolean(x));
      if (fromChosen.length > 0) return fromChosen.slice(0, count);
    }
    return opponents.slice(0, Math.min(count, opponents.length));
  };

  let summary = '';

  if (effPower === 'giovanni') {
    const r = scaledManaRefund(7, manaThreshold);
    const tgt = pickTargets(1)[0];
    if (tgt) push(tgt, 'target', 10, 0);
    push(caster, 'caster', 5, r);
    summary = en
      ? `[TEST] Gifts +10 PRIZE and restores +5 PRIZE, +${r} MANA!`
      : `[TEST] Dona +10 PREMIO e ricarica +5 PREMIO, +${r} MANA!`;
  } else if (effPower === 'elvira') {
    const r = scaledManaRefund(5, manaThreshold);
    const tgt = pickTargets(1)[0];
    const take = tgt ? Math.min(tgt.premio, 10) : 0;
    if (tgt) push(tgt, 'target', -take, 0);
    push(caster, 'caster', take, r);
    summary = en
      ? `[TEST] Steals ${take} PRIZE and restores +${r} MANA!`
      : `[TEST] Ruba ${take} PREMIO e ricarica +${r} MANA!`;
  } else if (effPower === 'roberto') {
    const r = scaledManaRefund(5, manaThreshold);
    const tgts = pickTargets(3);
    let erased = 0;
    for (const t of tgts) {
      const loss = Math.min(t.premio, 10);
      push(t, 'target', -loss, 0);
      erased += loss;
    }
    push(caster, 'caster', 5, r);
    summary = en
      ? `[TEST] Erases ${erased} PRIZE across ${tgts.length} rivals (+5 PRIZE, +${r} MANA)!`
      : `[TEST] Cancella ${erased} PREMIO a ${tgts.length} rivali (+5 PREMIO, +${r} MANA)!`;
  } else if (effPower === 'angelo') {
    let stolen = 0;
    for (const o of opponents) {
      const take = Math.min(o.premio, 2);
      push(o, 'target', -take, 0);
      stolen += take;
    }
    push(caster, 'caster', stolen, 0);
    summary = en
      ? `[TEST] Steals ${stolen} PRIZE total across ${opponents.length} rivals!`
      : `[TEST] Ruba ${stolen} PREMIO totali da ${opponents.length} avversari!`;
  } else if (effPower === 'bepi') {
    const r = scaledManaRefund(5, manaThreshold);
    const tops = opponents.slice(0, 2);
    let stolen = 0;
    for (const o of tops) {
      const take = Math.min(o.premio, 4);
      push(o, 'target', -take, 0);
      stolen += take;
    }
    push(caster, 'caster', stolen, r);
    summary = en
      ? `[TEST] Alchemical Erosion: steals ${stolen} PRIZE from top ${tops.length} leaders (+${r} MANA)!`
      : `[TEST] Erosione Alchemica: preleva ${stolen} PREMIO dai primi ${tops.length} leader (+${r} MANA)!`;
  } else if (effPower === 'enzo') {
    const leaderPremio = Math.max(0, ...opponents.map((o) => o.premio));
    const manaTargets = new Set(pickTargets(3).map((t) => t.id));
    let totalErased = 0;
    let totalManaDrained = 0;
    for (const o of opponents) {
      let pLoss = 0;
      if (leaderPremio > 0 && o.premio > 0) {
        const raw = o.premio >= leaderPremio ? 14 : Math.max(1, Math.round(14 * (o.premio / leaderPremio)));
        pLoss = Math.min(o.premio, raw);
      }
      const mLoss = manaTargets.has(o.id) ? Math.min(o.mana, 2) : 0;
      if (pLoss > 0 || mLoss > 0 || manaTargets.has(o.id)) {
        totalErased += pLoss;
        totalManaDrained += mLoss;
        push(o, 'target', -pLoss, -mLoss);
      }
    }
    const cap = Math.max(1, manaThreshold - 2);
    const gain = Math.min(cap, scaledManaRefund(3, manaThreshold) + Math.min(4, totalManaDrained));
    push(caster, 'caster', 0, gain);
    summary = en
      ? `[TEST] Universal Erasure: erases ${totalErased} PRIZE, drains ${totalManaDrained} MANA (+${gain} MANA)!`
      : `[TEST] Cancellazione Universale: annulla ${totalErased} PREMIO, drena ${totalManaDrained} MANA (+${gain} MANA)!`;
  } else if (effPower === 'marco') {
    const r = scaledManaRefund(5, manaThreshold);
    push(caster, 'caster', 0, r);
    summary = en
      ? `[TEST] Time boost: ${roundTimeSec + 5}s for you vs ${Math.max(3, roundTimeSec - 5)}s for rivals (+${r} MANA)!`
      : `[TEST] Bonus tempo: ${roundTimeSec + 5}s per te vs ${Math.max(3, roundTimeSec - 5)}s per gli altri (+${r} MANA)!`;
  } else if (effPower === 'salvatore') {
    for (const o of opponents.slice(0, 3)) {
      push(o, 'target', -Math.min(o.premio, 3), 0);
    }
    push(caster, 'caster', Math.min(opponents.length, 3) * 3, 0);
    summary = en
      ? `[TEST] Launches EXTREME single-shot quiz: wrong answers lose up to 3 PRIZE to you!`
      : `[TEST] Lancia un quiz EXTREME single-shot: chi sbaglia cede fino a 3 PREMIO a te!`;
  } else if (effPower.startsWith('custom_') && effChar) {
    const arch = effChar.power_archetype ?? 'anti_leader';
    const param = Math.max(1, Math.min(20, Math.floor(effChar.power_param ?? 5)));
    if (arch === 'steal_one') {
      const r = scaledManaRefund(5, manaThreshold);
      const tgt = pickTargets(1)[0];
      const take = tgt ? Math.min(tgt.premio, param) : 0;
      if (tgt) push(tgt, 'target', -take, 0);
      push(caster, 'caster', take, r);
      summary = en
        ? `[TEST] ${effChar.short_name}: steals ${take} PRIZE +${r} MANA!`
        : `[TEST] ${effChar.short_name}: ruba ${take} PREMIO +${r} MANA!`;
    } else if (arch === 'steal_all') {
      const r = scaledManaRefund(3, manaThreshold);
      let tot = 0;
      for (const o of opponents) {
        const take = Math.min(o.premio, param);
        push(o, 'target', -take, 0);
        tot += take;
      }
      push(caster, 'caster', tot, r);
      summary = en
        ? `[TEST] ${effChar.short_name}: steals ${tot} PRIZE from all +${r} MANA!`
        : `[TEST] ${effChar.short_name}: ruba ${tot} PREMIO a tutti +${r} MANA!`;
    } else if (arch === 'erase_three') {
      const r = scaledManaRefund(5, manaThreshold);
      let tot = 0;
      for (const t of pickTargets(3)) {
        const loss = Math.min(t.premio, param);
        push(t, 'target', -loss, 0);
        tot += loss;
      }
      push(caster, 'caster', 4, r);
      summary = en
        ? `[TEST] ${effChar.short_name}: erases ${tot} PRIZE (+4 PRIZE, +${r} MANA)!`
        : `[TEST] ${effChar.short_name}: cancella ${tot} PREMIO (+4 PREMIO, +${r} MANA)!`;
    } else if (arch === 'gift_ally') {
      const r = scaledManaRefund(6, manaThreshold);
      const tgt = pickTargets(1)[0];
      if (tgt) push(tgt, 'target', param, 0);
      push(caster, 'caster', 5, r);
      summary = en
        ? `[TEST] ${effChar.short_name}: gifts +${param} PRIZE (+5 PRIZE, +${r} MANA)!`
        : `[TEST] ${effChar.short_name}: dona +${param} PREMIO (+5 PREMIO, +${r} MANA)!`;
    } else if (arch === 'anti_leader') {
      const r = scaledManaRefund(5, manaThreshold);
      let tot = 0;
      for (const o of opponents.slice(0, 2)) {
        const take = Math.min(o.premio, param);
        push(o, 'target', -take, 0);
        tot += take;
      }
      push(caster, 'caster', tot, r);
      summary = en
        ? `[TEST] ${effChar.short_name}: hits top 2 leaders (${tot} PRIZE) +${r} MANA!`
        : `[TEST] ${effChar.short_name}: colpisce i top 2 (${tot} PREMIO) +${r} MANA!`;
    } else if (arch === 'drain_mana') {
      let md = 0;
      for (const t of pickTargets(2)) {
        const mLoss = Math.min(t.mana, 3);
        const pLoss = Math.min(t.premio, param);
        push(t, 'target', -pLoss, -mLoss);
        md += mLoss;
      }
      const cap = Math.max(1, manaThreshold - 2);
      const gain = Math.min(cap, scaledManaRefund(3, manaThreshold) + Math.min(4, md));
      push(caster, 'caster', 0, gain);
      summary = en
        ? `[TEST] ${effChar.short_name}: drains ${md} MANA (+${gain} MANA)!`
        : `[TEST] ${effChar.short_name}: drena ${md} MANA (+${gain} MANA)!`;
    } else {
      const r = scaledManaRefund(5, manaThreshold);
      push(caster, 'caster', 0, r);
      summary = en
        ? `[TEST] ${effChar.short_name}: +5s/−5s next round +${r} MANA!`
        : `[TEST] ${effChar.short_name}: +5s/−5s nella prossima manche +${r} MANA!`;
    }
  }

  return {
    id: `preview-${caster.id}-${Date.now()}`,
    game_id: caster.game_id,
    caster_id: caster.id,
    power_id: caster.character_id,
    copied_power: caster.character_id === 'humberto' ? effPower : null,
    targets: impacts.filter((i) => i.role === 'target').map((i) => i.player_id),
    status: 'playing',
    result: {
      deltas,
      impacts,
      summary,
      effective_power: effPower,
    },
    created_at: new Date().toISOString(),
  };
}
