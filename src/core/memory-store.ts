const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

import type { Idea, NewIdeaInput } from './types.js';
import type { StoreAdapter } from './store.js';

export class InMemoryStore implements StoreAdapter {
  private ideas = new Map<string, Idea>();

  async list(): Promise<Idea[]> {
    return [...this.ideas.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async get(id: string): Promise<Idea | null> {
    const found = this.ideas.get(id);
    return found ? clone(found) : null;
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
    this.ideas.set(idea.id, clone(idea));
    return clone(idea);
  }

  async update(id: string, patch: Partial<Omit<Idea, 'id' | 'createdAt'>>): Promise<Idea | null> {
    const existing = this.ideas.get(id);
    if (!existing) return null;
    const next: Idea = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      tags: patch.tags ? [...patch.tags] : existing.tags,
      links: patch.links ? clone(patch.links) : existing.links,
    };
    this.ideas.set(id, clone(next));
    return clone(next);
  }

  async delete(id: string): Promise<boolean> {
    return this.ideas.delete(id);
  }

  async replaceAll(ideas: Idea[]): Promise<void> {
    this.ideas.clear();
    for (const idea of ideas) this.ideas.set(idea.id, clone(idea));
  }
}
