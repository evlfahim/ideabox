import { randomUUID } from 'node:crypto';
import { ValidationError } from './errors.js';
import type { Idea, IdeaLink, IdeaStatus, LinkKind, NewIdeaInput } from './types.js';
import { isIdeaStatus, isLinkKind, normalizeTags } from './types.js';
import type { StoreAdapter } from './store.js';

export interface SearchOptions {
  query?: string;
  tag?: string;
  status?: IdeaStatus;
}

export async function capture(store: StoreAdapter, input: NewIdeaInput): Promise<Idea> {
  const title = input.title?.trim();
  if (!title) throw new ValidationError('Idea title is required');
  const now = new Date().toISOString();
  const id = randomUUID();
  const tags = normalizeTags(input.tags ?? []);
  const links = (input.links ?? []).map((l) => {
    if (!isLinkKind(l.kind)) throw new ValidationError(`Invalid link kind: ${l.kind}`);
    if (!l.url?.trim()) throw new ValidationError('Link url is required');
    return { kind: l.kind, label: (l.label ?? '').trim() || l.url, url: l.url.trim() };
  });
  const status: IdeaStatus = input.status && isIdeaStatus(input.status) ? input.status : 'inbox';
  return store.create({ id, title, body: (input.body ?? '').trim(), tags, links, status, createdAt: now, updatedAt: now });
}

export async function list(store: StoreAdapter, opts: SearchOptions = {}): Promise<Idea[]> {
  let ideas = await store.list();
  if (opts.status) ideas = ideas.filter((i) => i.status === opts.status);
  if (opts.tag) {
    const tag = opts.tag.trim().toLowerCase().replace(/^#/, '');
    ideas = ideas.filter((i) => i.tags.includes(tag));
  }
  if (opts.query) {
    const q = opts.query.trim().toLowerCase();
    if (q) {
      ideas = ideas.filter((i) =>
        i.title.toLowerCase().includes(q) ||
        i.body.toLowerCase().includes(q) ||
        i.tags.some((t) => t.includes(q)) ||
        i.links.some((l) => l.label.toLowerCase().includes(q) || l.url.toLowerCase().includes(q))
      );
    }
  }
  return ideas;
}

export async function get(store: StoreAdapter, id: string): Promise<Idea | null> {
  return store.get(id);
}

export async function updateStatus(store: StoreAdapter, id: string, status: IdeaStatus): Promise<Idea | null> {
  if (!isIdeaStatus(status)) throw new ValidationError(`Invalid status: ${status}`);
  const existing = await store.get(id);
  if (!existing) return null;
  return store.update(id, { status, updatedAt: new Date().toISOString() });
}

export async function cycleStatus(store: StoreAdapter, id: string): Promise<Idea | null> {
  const existing = await store.get(id);
  if (!existing) return null;
  const order: IdeaStatus[] = ['inbox', 'triaged', 'doing', 'done', 'archived'];
  const next = order[(order.indexOf(existing.status) + 1) % order.length];
  return updateStatus(store, id, next);
}

export async function addTag(store: StoreAdapter, id: string, tag: string): Promise<Idea | null> {
  const existing = await store.get(id);
  if (!existing) return null;
  const tags = normalizeTags([...existing.tags, tag]);
  return store.update(id, { tags, updatedAt: new Date().toISOString() });
}

export async function removeTag(store: StoreAdapter, id: string, tag: string): Promise<Idea | null> {
  const existing = await store.get(id);
  if (!existing) return null;
  const t = tag.trim().toLowerCase().replace(/^#/, '');
  return store.update(id, { tags: existing.tags.filter((x) => x !== t), updatedAt: new Date().toISOString() });
}

export async function addLink(store: StoreAdapter, id: string, link: { kind: LinkKind; label: string; url: string }): Promise<Idea | null> {
  const existing = await store.get(id);
  if (!existing) return null;
  if (!isLinkKind(link.kind)) throw new ValidationError(`Invalid link kind: ${link.kind}`);
  if (!link.url?.trim()) throw new ValidationError('Link url is required');
  const newLink: IdeaLink = {
    id: randomUUID(),
    kind: link.kind,
    label: (link.label ?? '').trim() || link.url,
    url: link.url.trim(),
    createdAt: new Date().toISOString(),
  };
  return store.update(id, { links: [...existing.links, newLink], updatedAt: new Date().toISOString() });
}

export async function removeLink(store: StoreAdapter, id: string, linkId: string): Promise<Idea | null> {
  const existing = await store.get(id);
  if (!existing) return null;
  return store.update(id, { links: existing.links.filter((l) => l.id !== linkId), updatedAt: new Date().toISOString() });
}

export async function search(store: StoreAdapter, query: string): Promise<Idea[]> {
  return list(store, { query });
}
