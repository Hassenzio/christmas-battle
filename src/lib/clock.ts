import { api } from './api';

let offsetMs = 0;

/**
 * Estimates server_time - Date.now() using the median of 5 RTT-compensated samples.
 */
export async function syncClock(): Promise<number> {
  const samples: number[] = [];
  for (let i = 0; i < 5; i++) {
    try {
      const t0 = Date.now();
      const serverIso = await api.serverTime(t0 + i + Math.random());
      const t1 = Date.now();
      const rtt = t1 - t0;
      const serverMs = new Date(serverIso).getTime();
      if (Number.isFinite(serverMs)) {
        samples.push(serverMs - (t0 + rtt / 2));
      }
    } catch {
      break;
    }
  }
  if (samples.length > 0) {
    samples.sort((a, b) => a - b);
    offsetMs = samples[Math.floor(samples.length / 2)];
  }
  return offsetMs;
}

export function nudgeClock(_serverIso: string | undefined) {
  // Intentionally a no-op: reactive snapshots can carry a cached server_time.
  // syncClock() with a fresh nonce is the single RTT-compensated source of offsetMs.
}

export function serverNowMs(): number {
  return Date.now() + offsetMs;
}

export function remainingMs(deadlineIso: string | null | undefined): number {
  if (!deadlineIso) return 0;
  return Math.max(0, new Date(deadlineIso).getTime() - serverNowMs());
}
