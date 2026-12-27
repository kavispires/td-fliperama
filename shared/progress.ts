/**
 * How far a player is through a game's main campaign, for the hub's progress bars. Each game exports a pure
 * `campaignProgress(state)` from `games/<id>/src/progress.ts` that reads its own persisted save.
 */
export interface CampaignProgress {
  /** 0..1; always 1 once the campaign is beaten. */
  fraction: number;
  complete: boolean;
}

/** The `state` a zustand `persist` store wrote under `key`, or null with no (or unreadable) save. */
export function readPersisted(key: string, storage: Pick<Storage, 'getItem'> = localStorage): unknown {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) && isRecord(parsed.state) ? parsed.state : null;
  } catch {
    return null;
  }
}

/** Progress from `done` of `total` steps; null (bar hidden) until something is done. */
export function progressOf(done: number, total: number, complete: boolean): CampaignProgress | null {
  if (complete) return { fraction: 1, complete: true };
  const fraction = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
  return fraction > 0 ? { fraction, complete: false } : null;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A persisted array field, or empty when missing or malformed. */
export function arrayField(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}
