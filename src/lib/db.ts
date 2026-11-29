import type { Note } from "./types";

const DB_NAME = "talk2me";
const DB_VERSION = 1;
const STORE = "notes";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readNotesFromDb(): Promise<Note[]> {
  const db = await openDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => {
      const rows = (request.result as Note[]).sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(rows);
    };
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
  });
}

export async function listNotes(): Promise<Note[]> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await readNotesFromDb();
    } catch {
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 160));
    }
  }
  try {
    const raw = localStorage.getItem("talk2me:notes");
    return raw ? (JSON.parse(raw) as Note[]).sort((a, b) => b.updatedAt - a.updatedAt) : [];
  } catch {
    return [];
  }
}

export async function saveNote(note: Note): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(note);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const notes = await listNotes();
    const next = [note, ...notes.filter((n) => n.id !== note.id)];
    localStorage.setItem("talk2me:notes", JSON.stringify(next));
  }
}

export async function removeNote(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const notes = await listNotes();
    localStorage.setItem("talk2me:notes", JSON.stringify(notes.filter((n) => n.id !== id)));
  }
}

export async function clearNotes(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.removeItem("talk2me:notes");
  }
}
