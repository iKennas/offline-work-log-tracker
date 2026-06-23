import { describe, expect, it } from 'vitest';
import { createEntry } from './db';

describe('createEntry', () => {
  it('creates optimistic unsynced entries', () => {
    const e = createEntry('Code review', 45);
    expect(e.task).toBe('Code review');
    expect(e.minutes).toBe(45);
    expect(e.synced).toBe(false);
    expect(e.optimistic).toBe(true);
    expect(e.id).toBeTruthy();
  });
});

describe('sync queue ordering', () => {
  it('sorts by createdAt descending for display', () => {
    const entries = [
      createEntry('a', 10),
      createEntry('b', 20),
    ];
    entries[0].createdAt = '2026-01-01T10:00:00Z';
    entries[1].createdAt = '2026-01-02T10:00:00Z';
    const sorted = [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    expect(sorted[0].task).toBe('b');
  });
});
