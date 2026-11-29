import { describe, it, expect, beforeEach } from 'vitest';
import { SqliteStore, capture, list, get, updateStatus, cycleStatus, addTag, removeTag, addLink, removeLink, search } from '../src/core/index.js';

let store: SqliteStore;
beforeEach(() => { store = new SqliteStore(':memory:'); });

describe('core queue functions against SqliteStore', () => {
  it('capture/list/search/status/tags/links', async () => {
    const idea = await capture(store, { title: 'Alpha', tags: ['#AI', 'ai', 'web'], body: 'about models' });
    expect(idea.tags).toEqual(['ai', 'web']);
    await capture(store, { title: 'Beta', tags: ['web'] });
    expect(await list(store)).toHaveLength(2);
    expect(await list(store, { tag: 'ai' })).toHaveLength(1);
    expect(await list(store, { query: 'models' })).toHaveLength(1);
    expect(await search(store, 'beta')).toHaveLength(1);
    const updated = await updateStatus(store, idea.id, 'doing');
    expect(updated?.status).toBe('doing');
    const cycled = await cycleStatus(store, idea.id);
    expect(cycled?.status).toBe('done');
    const withTag = await addTag(store, idea.id, '#B');
    expect(withTag?.tags).toContain('b');
    const without = await removeTag(store, idea.id, 'ai');
    expect(without?.tags).not.toContain('ai');
    const withLink = await addLink(store, idea.id, { kind: 'project', label: 'P', url: 'https://x' });
    expect(withLink?.links).toHaveLength(1);
    const noLink = await removeLink(store, idea.id, withLink!.links[0].id);
    expect(noLink?.links).toHaveLength(0);
    expect(await get(store, 'nope')).toBeNull();
    store.close();
  });
});
