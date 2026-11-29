export type IdeaStatus = 'inbox' | 'triaged' | 'doing' | 'done' | 'archived';

export const IDEA_STATUSES: readonly IdeaStatus[] = ['inbox', 'triaged', 'doing', 'done', 'archived'];

export type LinkKind = 'url' | 'note' | 'project';

export const LINK_KINDS: readonly LinkKind[] = ['url', 'note', 'project'];

export interface IdeaLink {
  id: string;
  kind: LinkKind;
  label: string;
  url: string;
  createdAt: string;
}

export interface Idea {
  id: string;
  title: string;
  body: string;
  tags: string[];
  links: IdeaLink[];
  status: IdeaStatus;
  createdAt: string;
  updatedAt: string;
}

export interface NewIdeaInput {
  title: string;
  body?: string;
  tags?: string[];
  links?: Array<Omit<IdeaLink, 'id' | 'createdAt'>>;
  status?: IdeaStatus;
}

export function isIdeaStatus(value: unknown): value is IdeaStatus {
  return typeof value === 'string' && (IDEA_STATUSES as readonly string[]).includes(value);
}

export function isLinkKind(value: unknown): value is LinkKind {
  return typeof value === 'string' && (LINK_KINDS as readonly string[]).includes(value);
}

export function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/^#/, '');
}

export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tags) {
    const n = normalizeTag(t);
    if (n && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}
