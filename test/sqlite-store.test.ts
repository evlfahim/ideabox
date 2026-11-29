import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SqliteStore } from '../src/core/sqlite-store.js';

let dir: string | null = null;
afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); dir = null; });

describe('SqliteStore file persistence', () => {
  it('persists across instances', async () => {
    dir = mkdtempSync(join(tmpdir(), 'ideabox-sqlite-'));
    const path = join(dir, 'ideas.db');
    const s1 = new SqliteStore(path);
    await s1.create({ id: 'a', title: 'Persisted', tags: ['x'], createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' });
    s1.close();
    const s2 = new SqliteStore(path);
    expect((await s2.get('a'))?.title).toBe('Persisted');
    s2.close();
  });
});
