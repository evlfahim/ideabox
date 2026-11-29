# Changelog

## 0.1.0

Initial release.

- One-keystroke capture of idea text with optional URL and tags
- Queue with statuses: inbox → triaged → doing → done → archived
- Tag-based filtering and full-text search across ideas
- Links per idea (url, note, project)
- One-click export to a single markdown file (full queue or per-tag, respecting active filters)
- Local-first storage (SQLite via better-sqlite3, or in-memory)
- Keyboard-driven UI (n quick capture, / search, Ctrl+Enter submit)
- Stats: per-status counts, idea-to-done ratio, per-tag counts
- Whole-queue JSON import/export (HTTP endpoints + core functions)
- Plugin-ready framework-free core (`src/core/`) with a store adapter interface
- HTTP smoke tests and store-conformance tests
