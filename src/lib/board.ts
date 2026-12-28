import type { Player } from './types';

export const TOTAL_TILES = 60; // 6 tappe x 10 caselle (settore 6 = Finale)
export const TOTAL_ROUNDS = 26; // 5x5 + 1 finale

/**
 * Calcola la casella (0..59) per ogni giocatore:
 * - Posizione leader = progresso partita (manche completate / 26 * 59)
 * - Altri giocatori = posizione leader * (premio / premioLeader), arrotondata
 */
export function computeBoardPositions(
  players: Player[],
  completedRounds: number,
  totalRounds = TOTAL_ROUNDS,
): Record<string, number> {
  const result: Record<string, number> = {};
  if (players.length === 0) return result;
  const maxPremio = Math.max(0, ...players.map((p) => p.premio));
  const safeTotal = Math.max(1, totalRounds);
  const leaderTile =
    completedRounds > 0
      ? Math.min(
          TOTAL_TILES - 1,
          Math.max(5, Math.round((completedRounds / safeTotal) * (TOTAL_TILES - 1))),
        )
      : maxPremio > 0
        ? Math.min(4, Math.max(1, Math.round(maxPremio)))
        : 0;
  for (const p of players) {
    if (maxPremio <= 0 || p.premio <= 0) {
      result[p.id] = 0;
    } else {
      const rawTile = Math.round(leaderTile * (p.premio / maxPremio));
      result[p.id] = Math.min(TOTAL_TILES - 1, Math.max(1, rawTile));
    }
  }
  return result;
}

/**
 * Restituisce le coordinate (x, y) su una pista ovale (viewBox 0 0 380 600)
 * parametrizzate per indice casella (0..59), indice corsia (0..N-1) e numero corsie (default 7).
 * Con laneCount = 7 mantiene la geometria esatta v5.0.1; in modalità custom si adatta a 2..12 corsie!
 */
export function trackPoint(tileIndex: number, laneIndex: number, laneCount = 7): { x: number; y: number; angle: number } {
  const cx = 190;
  const cy = 302;
  const n = Math.max(1, Math.min(12, Math.floor(laneCount)));
  const laneOffset =
    n <= 1
      ? 0
      : (() => {
          const totalSpan = Math.min(36, Math.max(14, (n - 1) * 5.4));
          const laneSpacing = totalSpan / (n - 1);
          return (laneIndex - (n - 1) / 2) * laneSpacing;
        })();
  const rx = 114 + laneOffset;
  const ry = 196 + laneOffset * 1.05;
  // Start at bottom-left, go clockwise around the stadium track
  const t = (Math.max(0, Math.min(TOTAL_TILES - 1, tileIndex)) / TOTAL_TILES) * Math.PI * 2;
  const theta = Math.PI * 0.65 + t;
  // Capsule-oval superellipse aligned with the diorama's center turf
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const pow = 0.72;
  const sx = Math.sign(cos) * Math.pow(Math.abs(cos), pow);
  const sy = Math.sign(sin) * Math.pow(Math.abs(sin), pow);
  const x = cx + rx * sx;
  const y = cy + ry * sy;
  const angle = Math.atan2(ry * cos, -rx * sin);
  return { x, y, angle };
}

export function lanePathD(laneIndex: number, steps = 96, laneCount = 7): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * TOTAL_TILES;
    const { x, y } = trackPoint(t % TOTAL_TILES, laneIndex, laneCount);
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ') + ' Z';
}
