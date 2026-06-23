import { describe, expect, it } from 'vitest';

function mergeSyncResult(a: { processed: number; failed: number }, b: { processed: number; failed: number }) {
  return { processed: a.processed + b.processed, failed: a.failed + b.failed };
}

describe('sync result', () => {
  it('aggregates flush results', () => {
    expect(mergeSyncResult({ processed: 2, failed: 0 }, { processed: 1, failed: 1 })).toEqual({
      processed: 3,
      failed: 1,
    });
  });
});
