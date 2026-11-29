import { describe, it, expect } from 'vitest';
import { InMemoryStore } from '../src/core/memory-store.js';
import { capture } from '../src/core/queue.js';
import { exportQueue, importQueue, exportQueueFromStore, importQueueIntoStore } from '../src/core/json.js';
import type { Idea } from '../src/core/types.js';

const sampleIdea = (over: Partial<Idea> = {}): Idea => ({
  id: 'a1',
  title: 'Test idea',
  body: 'body',
  tags: ['x'],
  links: [{ id: 'l1', kind: 'url', label: 'L', url: 'https://example.com', createdAt: '2026-01-01T00:00:00.000Z' }],
  status: 'triaged',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  ...over,
});

describe('exportQueue', () => {
  it('produces versioned JSON with ideas', () => {
    const json = exportQueue([sampleIdea()], '2026-06-01T00:00:00.000Z');
    const parsed = JSON.parse(json);
    expect(parsed.version).toBe(1);
    expect(parsed.exportedAt).toBe('2026-06-01T00:00:00.000Z');
    expect(parsed.ideas).toHaveLength(1);
    expect(parsed.ideas[0].title).toBe('Test idea');
  });
});

describe('importQueue', () => {
  it('round-trips exported JSON', () => {
    const ideas = [sampleIdea(), sampleIdea({ id: 'a2', title: 'Second', tags: ['#Y', 'y'] })];
    const back = importQueue(exportQueue(ideas));
    expect(back).toHaveLength(2);
    expect(back[0].id).toBe('a1');
    expect(back[1].tags).toEqual(['y']);
  });

  it('accepts a bare array', () => {
    const back = importQueue(JSON.stringify([sampleIdea()]));
    expect(back).toHaveLength(1);
  });

  it('rejects invalid JSON', () => {
    expect(() => importQueue('not json')).toThrow(/Invalid JSON/);
  });

  it('rejects wrong shape', () => {
    expect(() => importQueue('{"foo": 1}')).toThrow(/Invalid queue JSON/);
  });

  it('rejects ideas missing title', () => {
    expect(() => importQueue(JSON.stringify([{ id: 'x' }]))).toThrow(/title is required/);
  });

  it('normalizes tags and defaults status', () => {
    const back = importQueue(JSON.stringify([{ id: 'x', title: 'T', tags: ['#A', 'a', ''], status: 'bogus' }]));
    expect(back[0].tags).toEqual(['a']);
    expect(back[0].status).toBe('inbox');
  });
});

describe('store round-trip', () => {
  it('exports and re-imports into a fresh store', async () => {
    const store = new InMemoryStore();
    await capture(store, { title: 'One', tags: ['a'] });
    await capture(store, { title: 'Two' });
    const json = await exportQueueFromStore(store);
    const fresh = new InMemoryStore();
    await importQueueIntoStore(fresh, json, { replace: true });
    expect(await fresh.list()).toHaveLength(2);
  });

  it('merge mode skips duplicate ids', async () => {
    const store = new InMemoryStore();
    const idea = await capture(store, { title: 'Existing' });
    const json = exportQueue([idea, sampleIdea({ id: 'new-id', title: 'New' })]);
    await importQueueIntoStore(store, json);
    const all = await store.list();
    expect(all).toHaveLength(2);
    expect(all.some((i) => i.id === 'new-id')).toBe(true);
  });
});
