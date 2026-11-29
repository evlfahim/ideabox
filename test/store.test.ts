import { describe, it, expect } from 'vitest';
import { InMemoryStore } from '../src/core/memory-store.js';
import { normalizeTags, isIdeaStatus, isLinkKind } from '../src/core/types.js';

describe('types', () => {
  it('normalizes tags', () => {
    expect(normalizeTags([' #Foo ', 'bar', 'foo', '', '#BAR'])).toEqual(['foo', 'bar']);
  });
  it('validates statuses and link kinds', () => {
    expect(isIdeaStatus('inbox')).toBe(true);
    expect(isIdeaStatus('nope')).toBe(false);
    expect(isLinkKind('url')).toBe(true);
    expect(isLinkKind('x')).toBe(false);
  });
});

describe('InMemoryStore', () => {
  it('creates, gets and lists ideas', async () => {
    const store = new InMemoryStore();
    const a = await store.create({ id: 'a', title: 'A', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' });
    expect(a.status).toBe('inbox');
    expect(a.tags).toEqual([]);
    await store.create({ id: 'b', title: 'B', tags: ['x'], createdAt: '2026-01-02T00:00:00Z', updatedAt: '2026-01-02T00:00:00Z' });
    const list = await store.list();
    expect(list.map(i => i.id)).toEqual(['b', 'a']);
    expect((await store.get('a'))?.title).toBe('A');
    expect(await store.get('missing')).toBeNull();
  });

  it('updates and deletes', async () => {
    const store = new InMemoryStore();
    await store.create({ id: 'a', title: 'A', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' });
    const updated = await store.update('a', { status: 'done', updatedAt: '2026-01-03T00:00:00Z' });
    expect(updated?.status).toBe('done');
    expect(updated?.createdAt).toBe('2026-01-01T00:00:00Z');
    expect(await store.delete('a')).toBe(true);
    expect(await store.get('a')).toBeNull();
    expect(await store.update('a', { status: 'done' })).toBeNull();
  });

  it('replaceAll replaces contents', async () => {
    const store = new InMemoryStore();
    await store.create({ id: 'a', title: 'A', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' });
    await store.replaceAll([{ id: 'b', title: 'B', body: '', tags: [], links: [], status: 'triaged', createdAt: '2026-01-02T00:00:00Z', updatedAt: '2026-01-02T00:00:00Z' }]);
    expect((await store.list()).map(i => i.id)).toEqual(['b']);
  });

  it('returns copies, not references', async () => {
    const store = new InMemoryStore();
    await store.create({ id: 'a', title: 'A', tags: ['x'], createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' });
    const got = await store.get('a');
    got!.tags.push('mutated');
    expect((await store.get('a'))?.tags).toEqual(['x']);
  });
});
