import type { Note } from "./types";
import type { Tombstone } from "./tombstones";

export function mergeNotes(local: Note[], remote: Note[], tombstones: Tombstone[]): Note[] {
  const merged = new Map(local.map((note) => [note.id, note]));
  const deleted = new Map(tombstones.map((item) => [item.id, item.deletedAt]));

  for (const tombstone of tombstones) {
    const current = merged.get(tombstone.id);
    if (current && current.updatedAt <= tombstone.deletedAt) merged.delete(tombstone.id);
  }

  for (const note of remote) {
    const deletedAt = deleted.get(note.id) ?? 0;
    const current = merged.get(note.id);
    if (deletedAt >= note.updatedAt) {
      if (!current || current.updatedAt <= deletedAt) merged.delete(note.id);
      continue;
    }
    if (!current || note.updatedAt > current.updatedAt) merged.set(note.id, note);
  }

  return [...merged.values()].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function pickDraft(local: Note, remote: Note | null): Note {
  if (!remote || !remote.text.trim()) return local;
  return remote.updatedAt > local.updatedAt ? remote : local;
}

export function syncFingerprint(notes: Note[], draft: Note): string {
  const notePart = notes
    .map((note) => note.id + ":" + note.updatedAt + ":" + note.title.length + ":" + note.text.length)
    .sort()
    .join("|");
  return notePart + "#" + draft.id + ":" + draft.updatedAt + ":" + draft.text.length;
}

export function wordCountFor(notes: Note[]): number {
  return notes.reduce((total, note) => total + (note.text.trim() ? note.text.trim().split(/\s+/).length : 0), 0);
}
