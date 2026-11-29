# IdeaBox

A local-first idea queue that treats every capture as a triaged item with status, tags and links, and exports to markdown in one click — built to be the fast capture-and-ship layer note apps lack.

No account, no network, no telemetry. Ideas live in a local SQLite file (or in memory) and export to plain markdown/JSON you own.

## Features

- One-keystroke capture of idea text with optional URL and tags
- Queue with statuses: `inbox` → `triaged` → `doing` → `done` → `archived`
- Tag-based filtering and full-text search across ideas
- Links per idea (`url`, `note`, `project`)
- One-click export to a single markdown file (full queue or per-tag)
- Local-first storage (SQLite via better-sqlite3, or in-memory)
- Keyboard-driven UI (`n` quick capture, `/` search, Ctrl+Enter submit)
- Stats: per-status counts, idea-to-done ratio, per-tag counts
- Whole-queue JSON import/export
- Plugin-ready core: framework-free TypeScript module (`src/core/`) with no DOM or HTTP imports

## Requirements

- Node.js 20+ (developed on Node 22)

## Run locally

```bash
npm install
npm run build
npm start          # serves on http://localhost:3000
```

Or in one step: `npm run dev`.

Environment variables:

- `PORT` — port to listen on (default `3000`)
- `IDEABOX_DB` — path to the SQLite database file (default `./ideabox.db`)

Development:

```bash
npm test           # vitest suite
npm run typecheck  # tsc --noEmit
npm run build      # emit dist/
```

## How to use

1. Type an idea title (and optional body, tags, URL) in the capture box and press **Ctrl+Enter** or click **Capture**.
2. Browse the queue. Click the status pill on an idea to cycle it (inbox → triaged → doing → done → archived → inbox).
3. Filter by tag (chips) or search (`/` focuses the search box). Each idea card has **+ tag**, **+ link** and **delete** buttons.
4. Press **n** to jump straight to the capture box.
5. Export:
   - **Export queue** — downloads `ideabox-queue.md` (full queue, or the current filter).
   - **Export tag** — downloads `ideabox-<tag>.md` for the active tag filter (respects the search query too).
6. The stats card shows totals, per-status counts, done ratio and per-tag counts.

## How to export

- **Markdown**: `GET /api/export` (respects the active tag/search filter in the UI), `GET /api/export?tag=<tag>`, `GET /api/export?q=<query>`, `GET /api/export?status=<status>` — all filters combine. Response is a `.md` file with YAML frontmatter (title, generated, total, status counts, tags) and one section per idea (status, tags, links).
- **JSON**: the web UI has an **Export JSON** button (`GET /api/export/json`) that downloads the whole queue as JSON. Import via `POST /api/import/json` (body = queue JSON, `?replace=true` to replace the queue). The core also exposes `exportQueue(ideas)` / `importQueue(json)` directly.

## Wrapping core as a plugin

The core (`src/core/`) is framework-free: no DOM, no HTTP, no Node-only imports beyond `node:crypto`/`node:path` in the SQLite store. Any UI — a browser extension, an Obsidian plugin, a CLI — can drive it.

```ts
import {
  capture, list, get, updateStatus, cycleStatus,
  addTag, removeTag, addLink, removeLink, search,
  renderMarkdown, exportQueue, importQueue, computeStats,
  InMemoryStore, SqliteStore,
} from './src/core/index.js'; // or the built dist/core/index.js

// 1. Provide a store adapter (or use one of the built-ins)
const store = new SqliteStore('./my-ideas.db'); // or new InMemoryStore()

// 2. Call core functions — they never touch the DOM or HTTP
const idea = await capture(store, { title: 'Ship the plugin', tags: ['obsidian'], links: [{ kind: 'url', label: 'repo', url: 'https://example.com' }] });
const queue = await list(store, { tag: 'obsidian' });
const md = renderMarkdown(queue, { title: 'My Queue' });
const stats = computeStats(await store.list());
```

A store adapter is a small interface (`src/core/store.ts`):

```ts
interface StoreAdapter {
  list(): Promise<Idea[]>;
  get(id: string): Promise<Idea | null>;
  create(input: NewIdeaInput & { id: string; createdAt: string; updatedAt: string }): Promise<Idea>;
  update(id: string, patch: Partial<Omit<Idea, 'id' | 'createdAt'>>): Promise<Idea | null>;
  delete(id: string): Promise<boolean>;
  replaceAll(ideas: Idea[]): Promise<void>;
}
```

To build a plugin:

1. `import` the core module (or the built `dist/core/index.js`).
2. Provide a store adapter — `InMemoryStore` for ephemeral use, `SqliteStore` for persistence, or your own (e.g. an Obsidian vault file, a browser extension's `chrome.storage`).
3. Render your own UI on top of the core functions (`capture`, `list`, `cycleStatus`, `search`, `renderMarkdown`, `computeStats`, …).

## Project layout

```
src/core/        framework-free core (types, store adapter, queue, markdown, json, stats)
src/server.ts    local HTTP API + static file server (node:http, no framework)
public/          static web UI (index.html, style.css, app.js)
test/            vitest suite (unit + store-conformance + sqlite persistence + HTTP server smoke)
```

## License

MIT
