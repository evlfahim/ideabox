import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryStore, capture, list, get, updateStatus, cycleStatus, addTag, removeTag, addLink, removeLink, search } from '../src/core/index.js';

let store: InMemoryStore;
beforeEach(() => { store = new InMemoryStore(); });

describe('capture', () => {
  it('creates an idea with normalized tags and inbox status', async () => {
    const idea = await capture(store, { title: '  My idea  ', tags: ['#AI', 'ai', 'web'] });
    expect(idea.title).toBe('My idea');
    expect(idea.tags).toEqual(['ai', 'web']);
    expect(idea.status).toBe('inbox');
    expect(idea.id).toBeTruthy();
  });
  it('rejects empty title', async () => {
    await expect(capture(store, { title: '  ' })).rejects.toThrow();
  });
  it('rejects invalid link kind', async () => {
    await expect(capture(store, { title: 'x', links: [{ kind: 'bogus' as any, label: 'l', url: 'u' }] })).rejects.toThrow();
  });
});

describe('list/get/search', () => {
  it('lists and filters by status, tag and query', async () => {
    await capture(store, { title: 'Alpha idea', tags: ['ai'], body: 'about models' });
    await capture(store, { title: 'Beta idea', tags: ['web'] });
    const all = await list(store);
    expect(all).toHaveLength(2);
    expect(await list(store, { tag: 'ai' })).toHaveLength(1);
    expect(await list(store, { query: 'models' })).toHaveLength(1);
    expect(await search(store, 'beta')).toHaveLength(1);
  });
  it('get returns null for missing id', async () => {
    expect(await get(store, 'nope')).toBeNull();
  });
});

describe('status', () => {
  it('updates status and cycles', async () => {
    const idea = await capture(store, { title: 'x' });
    const updated = await updateStatus(store, idea.id, 'doing');
    expect(updated?.status).toBe('doing');
    const cycled = await cycleStatus(store, idea.id);
    expect(cycled?.status).toBe('done');
  });
  it('returns null for missing id', async () => {
    expect(await updateStatus(store, 'nope', 'done')).toBeNull();
  });
});

describe('tags and links', () => {
  it('adds and removes tags', async () => {
    const idea = await capture(store, { title: 'x', tags: ['a'] });
    const withTag = await addTag(store, idea.id, '#B');
    expect(withTag?.tags).toEqual(['a', 'b']);
    const without = await removeTag(store, idea.id, 'a');
    expect(without?.tags).toEqual(['b']);
  });
  it('adds and removes links', async () => {
    const idea = await capture(store, { title: 'x' });
    const withLink = await addLink(store, idea.id, { kind: 'url', label: 'site', url: 'https://example.com' });
    expect(withLink?.links).toHaveLength(1);
    const without = await removeLink(store, idea.id, withLink!.links[0].id);
    expect(without?.links).toHaveLength(0);
  });
});
