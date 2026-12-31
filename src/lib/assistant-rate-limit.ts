/** Sliding window: max assistant questions per user (30 / 10 min). */

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ASKS = 30;

const buckets = new Map<string, number[]>();

function prune(now: number): void {
  if (buckets.size < 500) return;
  for (const [key, stamps] of buckets) {
    const kept = stamps.filter((t) => now - t < WINDOW_MS);
    if (kept.length === 0) buckets.delete(key);
    else buckets.set(key, kept);
  }
}

function stampsInWindow(userId: string, now: number): number[] {
  const prev = buckets.get(userId) ?? [];
  return prev.filter((t) => now - t < WINDOW_MS);
}

export function getAssistantRetryAfterMs(userId: string): number {
  const now = Date.now();
  const stamps = stampsInWindow(userId, now);
  if (stamps.length < MAX_ASKS) return 0;
  const oldest = Math.min(...stamps);
  return Math.max(0, oldest + WINDOW_MS - now);
}

/** @returns null when allowed, or retry-after ms when blocked. */
export function takeAssistantSlot(userId: string): number | null {
  const now = Date.now();
  prune(now);
  const stamps = stampsInWindow(userId, now);
  if (stamps.length >= MAX_ASKS) {
    const oldest = Math.min(...stamps);
    return Math.max(0, oldest + WINDOW_MS - now);
  }
  stamps.push(now);
  buckets.set(userId, stamps);
  return null;
}

export function resetAssistantRateLimitForTests(): void {
  buckets.clear();
}
