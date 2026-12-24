interface CacheEnvelope<T> {
  value: T;
  storedAt: number;
  ttlMs: number;
}

const STORAGE_PREFIX = 'skypulse:v2:';

export function readCache<T>(key: string): { value: T; isFresh: boolean; storedAt: number } | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      typeof parsed.storedAt !== 'number' ||
      typeof parsed.ttlMs !== 'number' ||
      !('value' in parsed)
    ) {
      return null;
    }
    const age = Date.now() - parsed.storedAt;
    return {
      value: parsed.value,
      isFresh: age >= 0 && age < parsed.ttlMs,
      storedAt: parsed.storedAt,
    };
  } catch {
    return null;
  }
}

export function writeCache<T>(key: string, value: T, ttlMs: number): void {
  try {
    const envelope: CacheEnvelope<T> = {
      value,
      storedAt: Date.now(),
      ttlMs,
    };
    window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(envelope));
  } catch {
    // Ignore quota errors (private browsing / full storage)
  }
}

export function makeCoordKey(lat: number, lon: number): string {
  return `${lat.toFixed(2)},${lon.toFixed(2)}`;
}
