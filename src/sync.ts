import type { SyncOp, WorkEntry } from './db';
import { WorkLogStore } from './db';

export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error';

export interface SyncResult {
  processed: number;
  failed: number;
}

export class SyncEngine {
  constructor(
    private store: WorkLogStore,
    private wsUrl: string,
    private onStatus: (s: SyncStatus) => void = () => {}
  ) {}

  private ws: WebSocket | null = null;

  connect(): void {
    try {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.onopen = () => {
        this.onStatus('idle');
        void this.flush();
      };
      this.ws.onclose = () => this.onStatus('offline');
      this.ws.onerror = () => this.onStatus('error');
    } catch {
      this.onStatus('offline');
    }
  }

  async enqueueCreate(entry: WorkEntry): Promise<void> {
    const op: SyncOp = {
      id: entry.id,
      type: 'create',
      payload: entry,
      attempts: 0,
      createdAt: new Date().toISOString(),
    };
    await this.store.enqueue(op);
    void this.flush();
  }

  async flush(): Promise<SyncResult> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.onStatus('offline');
      return { processed: 0, failed: 0 };
    }

    this.onStatus('syncing');
    const queue = await this.store.getQueue();
    let processed = 0;
    let failed = 0;

    for (const op of queue) {
      try {
        await this.sendOp(op);
        await this.store.dequeue(op.id);
        await this.store.markSynced(op.id);
        processed++;
      } catch {
        failed++;
      }
    }

    this.onStatus(failed > 0 ? 'error' : 'idle');
    return { processed, failed };
  }

  private sendOp(op: SyncOp): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        reject(new Error('offline'));
        return;
      }
      const timeout = setTimeout(() => reject(new Error('timeout')), 5000);
      const handler = (ev: MessageEvent) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.ack === op.id) {
          clearTimeout(timeout);
          this.ws?.removeEventListener('message', handler);
          resolve();
        }
      };
      this.ws.addEventListener('message', handler);
      this.ws.send(JSON.stringify({ type: op.type, entry: op.payload }));
    });
  }
}

export async function addEntryOptimistic(
  store: WorkLogStore,
  engine: SyncEngine,
  task: string,
  minutes: number
): Promise<WorkEntry> {
  const { createEntry } = await import('./db');
  const entry = createEntry(task, minutes);
  await store.addEntry(entry);
  await engine.enqueueCreate(entry);
  return entry;
}
