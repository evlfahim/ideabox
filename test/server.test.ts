import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { buildServer } from '../src/server.js';
import { InMemoryStore } from '../src/core/memory-store.js';

let server: Server;
let base: string;
let store: InMemoryStore;

beforeAll(async () => {
  store = new InMemoryStore();
  server = buildServer(store, { publicDir: '/nonexistent-public' });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  await new Promise((r) => server.close(r));
});

async function api(path: string, init?: RequestInit) {
  const res = await fetch(base + path, init);
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text, headers: res.headers };
}

describe('HTTP server smoke', () => {
  it('captures an idea and lists it', async () => {
    const created = await api('/api/ideas', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Smoke idea', tags: ['test'] }),
    });
    expect(created.status).toBe(201);
    expect(created.json.title).toBe('Smoke idea');

    const list = await api('/api/ideas');
    expect(list.status).toBe(200);
    expect(list.json.ideas.some((i: any) => i.title === 'Smoke idea')).toBe(true);
  });

  it('rejects invalid JSON with 400 and a sanitized message', async () => {
    const res = await api('/api/ideas', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{not json',
    });
    expect(res.status).toBe(400);
    expect(res.json.error).toBe('Invalid JSON body');
  });

  it('rejects missing title with 400 and a sanitized message', async () => {
    const res = await api('/api/ideas', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}),
    });
    expect(res.status).toBe(400);
    expect(res.json.error).toBe('Idea title is required');
  });

  it('cycles status and exports markdown', async () => {
    const list = await api('/api/ideas');
    const id = list.json.ideas[0].id;
    const cycled = await api(`/api/ideas/${id}/cycle`, { method: 'POST' });
    expect(cycled.status).toBe(200);
    expect(cycled.json.status).toBe('triaged');

    const md = await api('/api/export');
    expect(md.status).toBe(200);
    expect(md.text).toContain('Smoke idea');
  });

  it('returns 404 for unknown idea', async () => {
    const res = await api('/api/ideas/does-not-exist/cycle', { method: 'POST' });
    expect(res.status).toBe(404);
    expect(res.json.error).toBe('not found');
  });

  it('exports and imports JSON', async () => {
    const exp = await api('/api/export/json');
    expect(exp.status).toBe(200);
    expect(JSON.parse(exp.text).ideas.length).toBeGreaterThan(0);

    const imp = await api('/api/import/json?replace=true', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ideas: [{ id: 'imp-1', title: 'Imported', status: 'inbox' }] }),
    });
    expect(imp.status).toBe(200);
    expect(imp.json.imported).toBe(1);
  });

  it('returns 400 for invalid import JSON', async () => {
    const res = await api('/api/import/json', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: 'not json',
    });
    expect(res.status).toBe(400);
    expect(res.json.error).toMatch(/Invalid JSON/);
  });

  it('serves 404 for unknown API route', async () => {
    const res = await api('/api/nope');
    expect(res.status).toBe(404);
  });
});
