export interface WorkEntry {
  id: string;
  task: string;
  minutes: number;
  createdAt: string;
  synced: boolean;
  optimistic?: boolean;
}

export interface SyncOp {
  id: string;
  type: 'create' | 'update' | 'delete';
  payload: WorkEntry;
  attempts: number;
  createdAt: string;
}

const DB_NAME = 'work-log-db';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('entries')) {
        db.createObjectStore('entries', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('syncQueue')) {
        db.createObjectStore('syncQueue', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(db: IDBDatabase, store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    const req = fn(s);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export class WorkLogStore {
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    this.db = await openDb();
  }

  private requireDb(): IDBDatabase {
    if (!this.db) throw new Error('Store not initialized');
    return this.db;
  }

  async addEntry(entry: WorkEntry): Promise<void> {
    await tx(this.requireDb(), 'entries', 'readwrite', (s) => s.put(entry));
  }

  async getEntries(): Promise<WorkEntry[]> {
    return tx(this.requireDb(), 'entries', 'readonly', (s) => s.getAll());
  }

  async enqueue(op: SyncOp): Promise<void> {
    await tx(this.requireDb(), 'syncQueue', 'readwrite', (s) => s.put(op));
  }

  async getQueue(): Promise<SyncOp[]> {
    return tx(this.requireDb(), 'syncQueue', 'readonly', (s) => s.getAll());
  }

  async dequeue(id: string): Promise<void> {
    await tx(this.requireDb(), 'syncQueue', 'readwrite', (s) => s.delete(id));
  }

  async markSynced(id: string): Promise<void> {
    const entries = await this.getEntries();
    const entry = entries.find((e) => e.id === id);
    if (entry) {
      await this.addEntry({ ...entry, synced: true, optimistic: false });
    }
  }
}

export function createEntry(task: string, minutes: number): WorkEntry {
  return {
    id: crypto.randomUUID(),
    task,
    minutes,
    createdAt: new Date().toISOString(),
    synced: false,
    optimistic: true,
  };
}
