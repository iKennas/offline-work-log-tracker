# Offline Work Log Tracker

An offline-first time logging app. Entries save to **IndexedDB** immediately (optimistic UI), queue for sync when you're back online, and the **service worker** caches the shell so the app loads without network.

## How it works

1. User submits a work entry → written to IndexedDB with `optimistic: true`
2. Operation enqueued in `syncQueue` store
3. When WebSocket connects, `SyncEngine.flush()` replays the queue
4. Server ACK removes the op and marks the entry synced

```
src/
  db.ts       IndexedDB stores (entries + sync queue)
  sync.ts     WebSocket sync engine
  main.ts     UI wiring
public/
  sw.js       Cache-first service worker
```

## Run

```bash
npm install
npm run dev
```

Set `VITE_WS_URL` to point at your sync server (demo uses `ws://localhost:8080`).

## Tests

```bash
npm test
```

Uses Vitest with jsdom for unit tests on entry creation and sync helpers.

## Offline behavior

- App shell served from cache via `sw.js`
- New entries always persist locally
- Sync badge shows `offline` / `syncing` / `idle`

## License

MIT
