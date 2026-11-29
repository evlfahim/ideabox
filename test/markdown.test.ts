import { describe, it, expect } from 'vitest';
import { renderMarkdown } from '../src/core/index.js';
import type { Idea } from '../src/core/index.js';

function idea(overrides: Partial<Idea> = {}): Idea {
  return {
    id: '1',
    title: 'Test idea',
    body: 'Some body text',
    tags: ['productivity', 'web'],
    links: [{ id: 'l1', kind: 'url', label: 'Example', url: 'https://example.com', createdAt: '2026-01-01T00:00:00.000Z' }],
    status: 'inbox',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('renderMarkdown', () => {
  it('renders frontmatter and heading', () => {
    const md = renderMarkdown([idea()], { title: 'Test Queue', generatedAt: '2026-01-02T00:00:00.000Z' });
    expect(md).toContain('---');
    expect(md).toContain('title: "Test Queue"');
    expect(md).toContain('generated: "2026-01-02T00:00:00.000Z"');
    expect(md).toContain('total: 1');
    expect(md).toContain('# Test Queue');
  });

  it('renders idea with status, tags, links and body', () => {
    const md = renderMarkdown([idea()]);
    expect(md).toContain('## Test idea');
    expect(md).toContain('**Status:** inbox');
    expect(md).toContain('#productivity #web');
    expect(md).toContain('Some body text');
    expect(md).toContain('[Example](https://example.com)');
  });

  it('shows updated line only when updated differs', () => {
    const md = renderMarkdown([idea({ updatedAt: '2026-01-05T00:00:00.000Z' })]);
    expect(md).toContain('**Updated:** 2026-01-05T00:00:00.000Z');
    const md2 = renderMarkdown([idea()]);
    expect(md2).not.toContain('**Updated:**');
  });

  it('includes filter metadata in frontmatter', () => {
    const md = renderMarkdown([idea()], { status: 'inbox', tag: 'web', query: 'test' });
    expect(md).toContain('status: "inbox"');
    expect(md).toContain('tag: "web"');
    expect(md).toContain('query: "test"');
  });

  it('renders empty queue gracefully', () => {
    const md = renderMarkdown([], { title: 'Empty' });
    expect(md).toContain('total: 0');
    expect(md).toContain('No ideas match');
  });

  it('escapes quotes and newlines in frontmatter strings', () => {
    const md = renderMarkdown([idea({ title: 'He said "hi"\nnew' })], { title: 'T "quoted"' });
    expect(md).toContain('title: "T \\"quoted\\""');
  });

  it('renders multiple ideas with separators', () => {
    const md = renderMarkdown([idea({ id: '1', title: 'A' }), idea({ id: '2', title: 'B' })]);
    expect(md).toContain('## A');
    expect(md).toContain('## B');
    expect(md.match(/---/g)?.length).toBeGreaterThanOrEqual(2);
  });
});

describe('status_counts YAML map', () => {
  it('renders status_counts as a YAML map', () => {
    const md = renderMarkdown([idea({ status: 'inbox' }), idea({ id: '2', status: 'done' }), idea({ id: '3', status: 'done' })]);
    expect(md).toContain('status_counts:\n  done: 2\n  inbox: 1');
    expect(md).not.toContain('status_counts: "');
  });
  it('renders empty status_counts as {}', () => {
    const md = renderMarkdown([]);
    expect(md).toContain('status_counts: {}');
  });
});
