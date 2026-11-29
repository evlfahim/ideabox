import Database from 'better-sqlite3';
import type { Idea, IdeaLink, NewIdeaInput } from './types.js';
import type { StoreAdapter } from './store.js';

interface Row {
  id: string;
  title: string;
  body: string;
  tags: string;
  links: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function rowToIdea(row: Row): Idea {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    tags: JSON.parse(row.tags) as string[],
    links: JSON.parse(row.links) as IdeaLink[],
    status: row.status as Idea['status'],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class SqliteStore implements StoreAdapter {
  private db: Database.Database;

  constructor(path = ':memory:') {
    this.db = new Database(path);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS ideas (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '[]',
        links TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'inbox',
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_ideas_createdAt ON ideas(createdAt DESC);
    `);
  }

  close(): void {
    this.db.close();
  }

  async list(): Promise<Idea[]> {
    const rows = this.db.prepare('SELECT * FROM ideas ORDER BY createdAt DESC').all() as Row[];
    return rows.map(rowToIdea);
  }

  async get(id: string): Promise<Idea | null> {
    const row = this.db.prepare('SELECT * FROM ideas WHERE id = ?').get(id) as Row | undefined;
    return row ? rowToIdea(row) : null;
  }

  async create(input: NewIdeaInput & { id: string; createdAt: string; updatedAt: string }): Promise<Idea> {
    const idea: Idea = {
      id: input.id,
      title: input.title,
      body: input.body ?? '',
      tags: [...(input.tags ?? [])],
      links: (input.links ?? []).map((l, i) => ({
        id: `${input.id}-link-${i}`,
        kind: l.kind,
        label: l.label,
        url: l.url,
        createdAt: input.createdAt,
      })),
      status: input.status ?? 'inbox',
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
    };
    this.db.prepare(`
      INSERT INTO ideas (id, title, body, tags, links, status, createdAt, updatedAt)
      VALUES (@id, @title, @body, @tags, @links, @status, @createdAt, @updatedAt)
    `).run({
      id: idea.id,
      title: idea.title,
      body: idea.body,
      tags: JSON.stringify(idea.tags),
      links: JSON.stringify(idea.links),
      status: idea.status,
      createdAt: idea.createdAt,
      updatedAt: idea.updatedAt,
    });
    return clone(idea);
  }

  async update(id: string, patch: Partial<Omit<Idea, 'id' | 'createdAt'>>): Promise<Idea | null> {
    const existing = await this.get(id);
    if (!existing) return null;
    const next: Idea = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      tags: patch.tags ? [...patch.tags] : existing.tags,
      links: patch.links ? clone(patch.links) : existing.links,
    };
    this.db.prepare(`
      UPDATE ideas SET title=@title, body=@body, tags=@tags, links=@links, status=@status, updatedAt=@updatedAt
      WHERE id=@id
    `).run({
      id: next.id,
      title: next.title,
      body: next.body,
      tags: JSON.stringify(next.tags),
      links: JSON.stringify(next.links),
      status: next.status,
      updatedAt: next.updatedAt,
    });
    return clone(next);
  }

  async delete(id: string): Promise<boolean> {
    const res = this.db.prepare('DELETE FROM ideas WHERE id = ?').run(id);
    return res.changes > 0;
  }

  async replaceAll(ideas: Idea[]): Promise<void> {
    const tx = this.db.transaction((list: Idea[]) => {
      this.db.prepare('DELETE FROM ideas').run();
      const stmt = this.db.prepare(`
        INSERT INTO ideas (id, title, body, tags, links, status, createdAt, updatedAt)
        VALUES (@id, @title, @body, @tags, @links, @status, @createdAt, @updatedAt)
      `);
      for (const idea of list) {
        stmt.run({
          id: idea.id,
          title: idea.title,
          body: idea.body,
          tags: JSON.stringify(idea.tags),
          links: JSON.stringify(idea.links),
          status: idea.status,
          createdAt: idea.createdAt,
          updatedAt: idea.updatedAt,
        });
      }
    });
    tx(ideas);
  }
}
