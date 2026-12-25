import { api } from './api';

let offsetMs = 0;
let synced = false;

/**
 * Estimates server_time - Date.now() using the median of 5 RTT-compensated samples.
 */
export async function syncClock(): Promise<number> {
  const samples: number[] = [];
  for (let i = 0; i < 5; i++) {
    try {
      const t0 = Date.now();
      const serverIso = await api.serverTime();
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
    synced = true;
  }
  return offsetMs;
}

export function nudgeClock(serverIso: string | undefined) {
  if (!serverIso || synced) return;
  const serverMs = new Date(serverIso).getTime();
  if (Number.isFinite(serverMs)) {
    offsetMs = serverMs - Date.now();
  }
}

export function serverNowMs(): number {
  return Date.now() + offsetMs;
}

export function remainingMs(deadlineIso: string | null | undefined): number {
  if (!deadlineIso) return 0;
  return Math.max(0, new Date(deadlineIso).getTime() - serverNowMs());
}
