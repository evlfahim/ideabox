import type { Idea, IdeaLink, IdeaStatus, LinkKind } from './types.js';
import { ValidationError } from './errors.js';
import { isIdeaStatus, isLinkKind, normalizeTags } from './types.js';
import type { StoreAdapter } from './store.js';

export const JSON_EXPORT_VERSION = 1;

export interface QueueExport {
  version: number;
  exportedAt: string;
  ideas: Idea[];
}

export function exportQueue(ideas: Idea[], exportedAt?: string): string {
  const payload: QueueExport = {
    version: JSON_EXPORT_VERSION,
    exportedAt: exportedAt ?? new Date().toISOString(),
    ideas: ideas.map((i) => ({
      id: i.id,
      title: i.title,
      body: i.body,
      tags: [...i.tags],
      links: i.links.map((l) => ({ ...l })),
      status: i.status,
      createdAt: i.createdAt,
      updatedAt: i.updatedAt,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

function parseLink(raw: unknown, ctx: string): IdeaLink {
  if (typeof raw !== 'object' || raw === null) throw new ValidationError(`${ctx}: link must be an object`);
  const r = raw as Record<string, unknown>;
  if (!isLinkKind(r.kind)) throw new ValidationError(`${ctx}: invalid link kind: ${String(r.kind)}`);
  if (typeof r.url !== 'string' || !r.url.trim()) throw new ValidationError(`${ctx}: link url is required`);
  return {
    id: typeof r.id === 'string' && r.id ? r.id : `${ctx}-link-${Math.random().toString(36).slice(2, 10)}`,
    kind: r.kind as LinkKind,
    label: typeof r.label === 'string' && r.label.trim() ? r.label : r.url,
    url: r.url.trim(),
    createdAt: typeof r.createdAt === 'string' && r.createdAt ? r.createdAt : new Date().toISOString(),
  };
}

function parseIdea(raw: unknown, index: number): Idea {
  const ctx = `idea[${index}]`;
  if (typeof raw !== 'object' || raw === null) throw new ValidationError(`${ctx}: must be an object`);
  const r = raw as Record<string, unknown>;
  if (typeof r.title !== 'string' || !r.title.trim()) throw new ValidationError(`${ctx}: title is required`);
  if (typeof r.id !== 'string' || !r.id) throw new ValidationError(`${ctx}: id is required`);
  const status: IdeaStatus = isIdeaStatus(r.status) ? r.status : 'inbox';
  const tags = Array.isArray(r.tags) ? normalizeTags(r.tags.filter((t): t is string => typeof t === 'string')) : [];
  const links = Array.isArray(r.links) ? r.links.map((l, i) => parseLink(l, `${ctx}.links[${i}]`)) : [];
  const now = new Date().toISOString();
  return {
    id: r.id,
    title: r.title.trim(),
    body: typeof r.body === 'string' ? r.body : '',
    tags,
    links,
    status,
    createdAt: typeof r.createdAt === 'string' && r.createdAt ? r.createdAt : now,
    updatedAt: typeof r.updatedAt === 'string' && r.updatedAt ? r.updatedAt : (typeof r.createdAt === 'string' && r.createdAt ? r.createdAt : now),
  };
}

export function importQueue(json: string): Idea[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    throw new ValidationError(`Invalid JSON: ${(e as Error).message}`);
  }
  let rawIdeas: unknown;
  if (Array.isArray(parsed)) {
    rawIdeas = parsed;
  } else if (typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as Record<string, unknown>).ideas)) {
    rawIdeas = (parsed as Record<string, unknown>).ideas;
  } else {
    throw new ValidationError('Invalid queue JSON: expected an array or an object with an "ideas" array');
  }
  return (rawIdeas as unknown[]).map((raw, i) => parseIdea(raw, i));
}

export async function exportQueueFromStore(store: StoreAdapter, exportedAt?: string): Promise<string> {
  return exportQueue(await store.list(), exportedAt);
}

export async function importQueueIntoStore(store: StoreAdapter, json: string, opts: { replace?: boolean } = {}): Promise<Idea[]> {
  const ideas = importQueue(json);
  if (opts.replace) {
    await store.replaceAll(ideas);
  } else {
    const existing = await store.list();
    const existingIds = new Set(existing.map((i) => i.id));
    for (const idea of ideas) {
      if (!existingIds.has(idea.id)) await store.create(idea);
    }
  }
  return ideas;
}
