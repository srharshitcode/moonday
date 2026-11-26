"use client";

interface CacheEnvelope<T> {
  data: T;
  savedAt: number;
}

const memoryStore = new Map<string, CacheEnvelope<unknown>>();
const PREFIX = "moonday_swr_v1:";

export function readInstantCache<T>(
  key: string,
  maxAgeMs = 1000 * 60 * 15, // 15 minutes
): T | null {
  const now = Date.now();
  const mem = memoryStore.get(key);
  if (mem && now - mem.savedAt <= maxAgeMs) {
    return mem.data as T;
  }

  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (!parsed || now - parsed.savedAt > maxAgeMs) {
      window.sessionStorage.removeItem(PREFIX + key);
      return null;
    }
    memoryStore.set(key, parsed);
    return parsed.data;
  } catch {
    return null;
  }
}

export function writeInstantCache<T>(key: string, data: T): void {
  const envelope: CacheEnvelope<T> = { data, savedAt: Date.now() };
  memoryStore.set(key, envelope);

  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(PREFIX + key, JSON.stringify(envelope));
  } catch {

    // Ignore quota errors; in-memory cache still works
    
  }
}

export function invalidateInstantCache(keyPrefix?: string): void {
  if (!keyPrefix) {
    memoryStore.clear();
  } else {
    for (const k of memoryStore.keys()) {
      if (k.startsWith(keyPrefix)) memoryStore.delete(k);
    }
  }

  if (typeof window === "undefined") return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(PREFIX + (keyPrefix || ""))) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => window.sessionStorage.removeItem(k));
  } catch {}
}
