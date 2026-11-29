import { describe, it, expect } from 'vitest';
import { computeStats } from '../src/core/index.js';
import type { Idea } from '../src/core/index.js';

function idea(partial: Partial<Idea>): Idea {
  return { id: Math.random().toString(), title: 't', body: '', tags: [], links: [], status: 'inbox', createdAt: '', updatedAt: '', ...partial };
}

describe('computeStats', () => {
  it('counts by status and per-tag', () => {
    const ideas = [
      idea({ status: 'inbox', tags: ['a', 'b'] }),
      idea({ status: 'done', tags: ['a'] }),
      idea({ status: 'done', tags: ['b'] }),
      idea({ status: 'archived', tags: [] }),
    ];
    const s = computeStats(ideas);
    expect(s.total).toBe(4);
    expect(s.byStatus.inbox).toBe(1);
    expect(s.byStatus.done).toBe(2);
    expect(s.byStatus.archived).toBe(1);
    expect(s.perTag).toEqual({ a: 2, b: 2 });
    expect(s.active).toBe(3);
    expect(s.doneRatio).toBeCloseTo(2 / 3);
  });
  it('handles empty queue', () => {
    const s = computeStats([]);
    expect(s.total).toBe(0);
    expect(s.doneRatio).toBe(0);
    expect(s.active).toBe(0);
  });
});
