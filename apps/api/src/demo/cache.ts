// The public demo's responses, kept for an hour. The data
// changes hourly, so an hour-old answer is as current as a fresh one, and a
// visitor hammering the demo cannot load the database.

const TTL_MS = 3_600_000;
const MAX_ENTRIES = 500;

type Entry<T> = { expires: number; value: T };
const entries = new Map<string, Entry<unknown>>();

export function cachedDemo<T>(key: string, now = Date.now()): T | undefined {
    const entry = entries.get(key);
    if (!entry) return undefined;
    if (entry.expires <= now) {
        entries.delete(key);
        return undefined;
    }
    return entry.value as T;
}

export function storeDemo<T>(key: string, value: T, now = Date.now()): void {
    // Oldest first, which Map keeps in insertion order.
    while (entries.size >= MAX_ENTRIES) entries.delete(entries.keys().next().value!);
    entries.set(key, { expires: now + TTL_MS, value });
}

export function clearDemoCache(): void {
    entries.clear();
}
