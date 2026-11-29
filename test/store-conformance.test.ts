import { describe, it, expect } from 'vitest';
import { InMemoryStore } from '../src/core/memory-store.js';
import { SqliteStore } from '../src/core/sqlite-store.js';
import type { StoreAdapter } from '../src/core/store.js';
import type { Idea } from '../src/core/types.js';

const factories: Array<[string, () => StoreAdapter & { close?: () => void }]> = [
  ['InMemoryStore', () => new InMemoryStore()],
  ['SqliteStore', () => new SqliteStore(':memory:')],
];

for (const [name, make] of factories) {
  describe(`StoreAdapter conformance: ${name}`, () => {
    it('creates, gets and lists ideas (sorted by createdAt desc)', async () => {
      const store = make();
      const a = await store.create({ id: 'a', title: 'A', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' });
      expect(a.status).toBe('inbox');
      expect(a.tags).toEqual([]);
      await store.create({ id: 'b', title: 'B', tags: ['x'], createdAt: '2026-01-02T00:00:00Z', updatedAt: '2026-01-02T00:00:00Z' });
      const list = await store.list();
      expect(list.map(i => i.id)).toEqual(['b', 'a']);
      expect((await store.get('a'))?.title).toBe('A');
      expect(await store.get('missing')).toBeNull();
      store.close?.();
    });

    it('updates and deletes', async () => {
      const store = make();
      await store.create({ id: 'a', title: 'A', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' });
      const updated = await store.update('a', { status: 'done', updatedAt: '2026-01-03T00:00:00Z' });
      expect(updated?.status).toBe('done');
      expect(updated?.createdAt).toBe('2026-01-01T00:00:00Z');
      expect(await store.delete('a')).toBe(true);
      expect(await store.get('a')).toBeNull();
      expect(await store.update('a', { status: 'done' })).toBeNull();
      store.close?.();
    });

    it('replaceAll replaces contents', async () => {
      const store = make();
      await store.create({ id: 'a', title: 'A', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' });
      const idea: Idea = { id: 'b', title: 'B', body: '', tags: [], links: [], status: 'triaged', createdAt: '2026-01-02T00:00:00Z', updatedAt: '2026-01-02T00:00:00Z' };
      await store.replaceAll([idea]);
      expect((await store.list()).map(i => i.id)).toEqual(['b']);
      store.close?.();
    });

    it('returns copies, not references', async () => {
      const store = make();
      await store.create({ id: 'a', title: 'A', tags: ['x'], createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' });
      const got = await store.get('a');
      got!.tags.push('mutated');
      expect((await store.get('a'))?.tags).toEqual(['x']);
      store.close?.();
    });

    it('round-trips links with kinds', async () => {
      const store = make();
      await store.create({
        id: 'a', title: 'A', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
        links: [{ kind: 'project', label: 'P', url: 'https://x' }],
      });
      const got = await store.get('a');
      expect(got?.links).toHaveLength(1);
      expect(got?.links[0].kind).toBe('project');
      store.close?.();
    });
  });
}
