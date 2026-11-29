export interface Tombstone {
  id: string;
  deletedAt: number;
}

const STORAGE_KEY = "talk2me:deleted";
const MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;

function persist(tombstones: Tombstone[]): Tombstone[] {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tombstones));
  } catch {
    /* Storage can be unavailable in private windows; sync still works in memory. */
  }
  return tombstones;
}

export function readTombstones(): Tombstone[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - MAX_AGE_MS;
    return parsed
      .filter(
        (item): item is Tombstone =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof (item as Tombstone).id === "string" &&
          typeof (item as Tombstone).deletedAt === "number" &&
          (item as Tombstone).deletedAt > cutoff
      )
      .sort((a, b) => b.deletedAt - a.deletedAt);
  } catch {
    return [];
  }
}

export function mergeTombstones(local: Tombstone[], incoming: Tombstone[]): Tombstone[] {
  const merged = new Map<string, number>();
  for (const item of [...local, ...incoming]) {
    if (!item?.id) continue;
    merged.set(item.id, Math.max(merged.get(item.id) ?? 0, item.deletedAt));
  }
  const cutoff = Date.now() - MAX_AGE_MS;
  return persist(
    [...merged.entries()]
      .filter(([, deletedAt]) => deletedAt > cutoff)
      .map(([id, deletedAt]) => ({ id, deletedAt }))
      .sort((a, b) => b.deletedAt - a.deletedAt)
  );
}

export function addTombstone(id: string, deletedAt = Date.now()): Tombstone[] {
  return mergeTombstones(readTombstones(), [{ id, deletedAt }]);
}

export function addTombstones(ids: string[], deletedAt = Date.now()): Tombstone[] {
  return mergeTombstones(readTombstones(), ids.map((id) => ({ id, deletedAt })));
}
