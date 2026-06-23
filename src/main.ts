import { WorkLogStore, createEntry } from './db';
import { SyncEngine, addEntryOptimistic } from './sync';

const WS_URL = import.meta.env.VITE_WS_URL ?? 'ws://localhost:8080';

const statusEl = document.getElementById('sync-status')!;
const form = document.getElementById('log-form') as HTMLFormElement;
const list = document.getElementById('entries')!;
const taskInput = document.getElementById('task') as HTMLInputElement;
const minutesInput = document.getElementById('minutes') as HTMLInputElement;

const store = new WorkLogStore();
const engine = new SyncEngine(store, WS_URL, (s) => {
  statusEl.textContent = s;
  statusEl.className = `badge badge-${s}`;
});

async function render() {
  const entries = await store.getEntries();
  list.innerHTML = entries
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(
      (e) =>
        `<li class="${e.synced ? 'synced' : 'pending'}">
          <strong>${escapeHtml(e.task)}</strong> — ${e.minutes}m
          ${e.optimistic && !e.synced ? '<span class="tag">syncing…</span>' : ''}
        </li>`
    )
    .join('');
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const task = taskInput.value.trim();
  const minutes = Number(minutesInput.value);
  if (!task || !minutes) return;
  await addEntryOptimistic(store, engine, task, minutes);
  taskInput.value = '';
  minutesInput.value = '';
  await render();
});

async function init() {
  await store.init();
  engine.connect();
  await render();

  if ('serviceWorker' in navigator) {
    await navigator.serviceWorker.register('/sw.js');
  }
}

init();
