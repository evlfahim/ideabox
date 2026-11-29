import type { Idea, IdeaStatus } from './types.js';

export interface MarkdownExportOptions {
  title?: string;
  generatedAt?: string;
  status?: IdeaStatus;
  tag?: string;
  query?: string;
}

function yamlEscape(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ');
}

function fmString(s: string): string {
  return `"${yamlEscape(s)}"`;
}

function statusCounts(ideas: Idea[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const i of ideas) counts[i.status] = (counts[i.status] ?? 0) + 1;
  return counts;
}

function tagCounts(ideas: Idea[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const i of ideas) for (const t of i.tags) counts[t] = (counts[t] ?? 0) + 1;
  return counts;
}

function renderLinks(idea: Idea): string[] {
  if (idea.links.length === 0) return [];
  const lines = ['Links:'];
  for (const l of idea.links) {
    const kind = l.kind === 'url' ? '' : ` (${l.kind})`;
    lines.push(`- [${l.label}](${l.url})${kind}`);
  }
  return lines;
}

export function renderMarkdown(ideas: Idea[], opts: MarkdownExportOptions = {}): string {
  const generatedAt = opts.generatedAt ?? new Date().toISOString();
  const title = opts.title ?? 'IdeaBox Queue';
  const counts = statusCounts(ideas);
  const tags = tagCounts(ideas);
  const tagList = Object.keys(tags).sort();

  const fm: string[] = [
    '---',
    `title: ${fmString(title)}`,
    `generated: ${fmString(generatedAt)}`,
    `total: ${ideas.length}`,
  ];
  if (opts.status) fm.push(`status: ${fmString(opts.status)}`);
  if (opts.tag) fm.push(`tag: ${fmString(opts.tag)}`);
  if (opts.query) fm.push(`query: ${fmString(opts.query)}`);
  const countKeys = Object.keys(counts).sort();
  if (countKeys.length === 0) {
    fm.push('status_counts: {}');
  } else {
    fm.push('status_counts:');
    for (const k of countKeys) fm.push(`  ${k}: ${counts[k]}`);
  }
  if (tagList.length) fm.push(`tags: ${fmString(tagList.join(', '))}`);
  fm.push('---');

  const lines: string[] = [...fm, '', `# ${title}`, ''];
  lines.push(`_${ideas.length} idea${ideas.length === 1 ? '' : 's'} · generated ${generatedAt}_`, '');

  if (ideas.length === 0) {
    lines.push('_No ideas match this export._', '');
    return lines.join('\n');
  }

  for (const idea of ideas) {
    lines.push(`## ${idea.title}`, '');
    lines.push(`- **Status:** ${idea.status}`);
    lines.push(`- **Created:** ${idea.createdAt}`);
    if (idea.updatedAt !== idea.createdAt) lines.push(`- **Updated:** ${idea.updatedAt}`);
    if (idea.tags.length) lines.push(`- **Tags:** ${idea.tags.map((t) => `#${t}`).join(' ')}`);
    lines.push('');
    if (idea.body) {
      lines.push(idea.body, '');
    }
    const linkLines = renderLinks(idea);
    if (linkLines.length) {
      lines.push(...linkLines, '');
    }
    lines.push('---', '');
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}
