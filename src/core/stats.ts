import type { Idea, IdeaStatus } from './types.js';
import { IDEA_STATUSES } from './types.js';

export interface Stats {
  total: number;
  byStatus: Record<IdeaStatus, number>;
  doneRatio: number; // 0..1, done / (total - archived) or done/total? define: done / non-archived
  perTag: Record<string, number>;
  active: number; // total - archived
}

export function computeStats(ideas: Idea[]): Stats {
  const byStatus = Object.fromEntries(IDEA_STATUSES.map((s) => [s, 0])) as Record<IdeaStatus, number>;
  const perTag: Record<string, number> = {};
  for (const i of ideas) {
    byStatus[i.status] = (byStatus[i.status] ?? 0) + 1;
    for (const t of i.tags) perTag[t] = (perTag[t] ?? 0) + 1;
  }
  const archived = byStatus.archived;
  const active = ideas.length - archived;
  const done = byStatus.done;
  const doneRatio = active > 0 ? done / active : 0;
  return { total: ideas.length, byStatus, doneRatio, perTag, active };
}
