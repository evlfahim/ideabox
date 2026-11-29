# IdeaBox

> A local-first idea queue that treats every capture as a triaged item with status, tags and links, and exports to markdown in one click — built to be the fast capture-and-ship layer note apps lack.

Task: IdeaBox: local-first idea capture with tags, links and one-click export to markdown; better than note apps by treating ideas as a queue with status #productivity #obsidian #web _(idea from Jarvis)_

## Why it is better than what exists
- OpenNapse (adds explicit queue triage and markdown export as the core loop)
- Madhav (web-first, no desktop install, no Telegram dependency)
- Linggan-Clipboard (structured status/tags instead of clipboard blocks)
- Brain-OS (simpler single-file queue instead of a full system)
- FloatNote (queue-first instead of writing-first)
- idea-tracker (richer UI and export)

## Features
- One-keystroke capture of idea text with optional URL and tags
- Queue with statuses: inbox, triaged, doing, done, archived
- Tag-based filtering and search across ideas
- Links/attachments per idea (URL, note, project)
- One-click export to a single markdown file (or per-tag)
- Local-first storage (SQLite or JSON file) with no account or network
- Keyboard-driven UI (quick capture, status cycling, search)
- Stats: idea-to-done ratio and per-tag counts
- Import/export of the whole queue as markdown/JSON
- Plugin-ready core: pure logic module with no UI dependencies

## Stack
TypeScript + Node (Express or plain node http) with a static web UI, SQLite (better-sqlite3) for local storage; no paid services

## Becoming a plugin
Core logic (capture, status transitions, tags, search, export) lives in a framework-free TypeScript module (src/core/) with no DOM or HTTP imports; the web UI and any plugin wrapper (e.g. a browser extension or Obsidian plugin) call the same core functions, so the plugin is a thin adapter over core

## Steps
- [x] 1. Scaffold project: npm init, TypeScript, vitest, and a src/core directory; run npm test to confirm the harness works
- [x] 2. Define the data model (Idea: id, title, body, tags, links, status, createdAt, updatedAt) and a storage adapter interface (src/core/store.ts) with an in-memory implementation
- [x] 3. Implement core capture, list, get, update-status, add-tag, add-link, and search functions with unit tests
- [x] 4. Implement markdown export: render a queue (or filtered subset) to a single .md file with frontmatter, status, tags and links; add tests for the renderer
- [x] 5. Implement JSON import/export of the whole queue; add tests
- [x] 6. Build the SQLite-backed store (better-sqlite3) implementing the same adapter interface; run the same core tests against it
- [x] 7. Build a minimal web UI (static HTML/JS) with capture box, queue list, status cycling, tag filter, search box, and export button
- [x] 8. Wire the UI to the core via a small local HTTP API (node server); verify capture → list → status change → export in the browser
- [x] 9. Add stats view (counts by status, idea-to-done ratio, per-tag counts) and a keyboard shortcut for quick capture
- [x] 10. Add per-tag and full-queue markdown export buttons; verify exported files render correctly in a markdown viewer
- [x] 11. Write README: what it is, how to run locally, how to export, and how to wrap core as a plugin (import src/core, provide a store adapter, render your own UI)
- [ ] 12. Make 'Export queue' respect the active tag/search filter and 'Export tag' respect search
- [ ] 13. Add HTTP endpoints for JSON import/export (and expose add-tag/add-link/delete in the UI)
- [ ] 14. Render status_counts as a proper YAML map in markdown frontmatter
- [ ] 15. Add a small HTTP smoke test for server.ts and sanitize error responses
