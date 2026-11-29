import { createServer, type IncomingMessage, type ServerResponse, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SqliteStore } from './core/sqlite-store.js';
import { capture, list, cycleStatus, addTag, removeTag, addLink, removeLink } from './core/queue.js';
import { exportQueueFromStore, importQueueIntoStore } from './core/json.js';
import { computeStats } from './core/stats.js';
import { renderMarkdown } from './core/markdown.js';
import type { IdeaStatus } from './core/types.js';
import type { StoreAdapter } from './core/store.js';
import { ValidationError } from './core/errors.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const root = join(__dirname, '..');
const publicDir = join(root, 'public');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

function sendJson(res: ServerResponse, status: number, data: unknown) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

function sendText(res: ServerResponse, status: number, body: string, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

async function readBody(req: IncomingMessage): Promise<any> {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
}

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

function isValidationError(err: unknown): err is Error {
  return err instanceof ValidationError;
}

export function buildServer(store: StoreAdapter, opts: { publicDir?: string } = {}): Server {
  const pub = opts.publicDir ?? publicDir;

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
      const path = url.pathname;

      if (path.startsWith('/api/')) {
        if (path === '/api/ideas' && req.method === 'GET') {
          const ideas = await list(store, {
            tag: url.searchParams.get('tag') ?? undefined,
            query: url.searchParams.get('q') ?? undefined,
            status: (url.searchParams.get('status') as IdeaStatus | null) ?? undefined,
          });
          return sendJson(res, 200, { ideas });
        }
        if (path === '/api/ideas' && req.method === 'POST') {
          const body = await readBody(req);
          const idea = await capture(store, body);
          return sendJson(res, 201, idea);
        }
        if (path === '/api/stats' && req.method === 'GET') {
          const ideas = await store.list();
          return sendJson(res, 200, computeStats(ideas));
        }
        if (path === '/api/tags' && req.method === 'GET') {
          const ideas = await store.list();
          const tags = [...new Set(ideas.flatMap((i) => i.tags))].sort();
          return sendJson(res, 200, { tags });
        }
        if (path === '/api/export' && req.method === 'GET') {
          const ideas = await list(store, {
            tag: url.searchParams.get('tag') ?? undefined,
            query: url.searchParams.get('q') ?? undefined,
            status: (url.searchParams.get('status') as IdeaStatus | null) ?? undefined,
          });
          const tag = url.searchParams.get('tag');
          const md = renderMarkdown(ideas, {
            title: tag ? `IdeaBox — #${tag}` : 'IdeaBox Queue',
            tag: tag ?? undefined,
            query: url.searchParams.get('q') ?? undefined,
            status: (url.searchParams.get('status') as IdeaStatus | null) ?? undefined,
          });
          const fname = tag ? `ideabox-${tag}.md` : 'ideabox-queue.md';
          res.writeHead(200, {
            'Content-Type': 'text/markdown; charset=utf-8',
            'Content-Disposition': `attachment; filename="${fname}"`,
          });
          return res.end(md);
        }
        if (path === '/api/export/json' && req.method === 'GET') {
          const text = await exportQueueFromStore(store);
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Disposition': 'attachment; filename="ideabox-queue.json"',
          });
          return res.end(text);
        }
        if (path === '/api/import/json' && req.method === 'POST') {
          const raw = await new Promise<string>((resolve, reject) => {
            let raw = '';
            req.on('data', (c) => (raw += c));
            req.on('end', () => resolve(raw));
            req.on('error', reject);
          });
          const replace = url.searchParams.get('replace') === 'true';
          const ideas = await importQueueIntoStore(store, raw, { replace });
          return sendJson(res, 200, { imported: ideas.length, ideas });
        }
        const tagsMatch = path.match(/^\/api\/ideas\/([^/]+)\/tags$/);
        if (tagsMatch && req.method === 'POST') {
          const body = await readBody(req);
          const idea = await addTag(store, tagsMatch[1], body.tag ?? '');
          if (!idea) return sendJson(res, 404, { error: 'not found' });
          return sendJson(res, 200, idea);
        }
        const tagMatch = path.match(/^\/api\/ideas\/([^/]+)\/tags\/([^/]+)$/);
        if (tagMatch && req.method === 'DELETE') {
          const idea = await removeTag(store, tagMatch[1], decodeURIComponent(tagMatch[2]));
          if (!idea) return sendJson(res, 404, { error: 'not found' });
          return sendJson(res, 200, idea);
        }
        const linksMatch = path.match(/^\/api\/ideas\/([^/]+)\/links$/);
        if (linksMatch && req.method === 'POST') {
          const body = await readBody(req);
          const idea = await addLink(store, linksMatch[1], body);
          if (!idea) return sendJson(res, 404, { error: 'not found' });
          return sendJson(res, 201, idea);
        }
        const linkMatch = path.match(/^\/api\/ideas\/([^/]+)\/links\/([^/]+)$/);
        if (linkMatch && req.method === 'DELETE') {
          const idea = await removeLink(store, linkMatch[1], linkMatch[2]);
          if (!idea) return sendJson(res, 404, { error: 'not found' });
          return sendJson(res, 200, idea);
        }
        const cycleMatch = path.match(/^\/api\/ideas\/([^/]+)\/cycle$/);
        if (cycleMatch && req.method === 'POST') {
          const idea = await cycleStatus(store, cycleMatch[1]);
          if (!idea) return sendJson(res, 404, { error: 'not found' });
          return sendJson(res, 200, idea);
        }
        const delMatch = path.match(/^\/api\/ideas\/([^/]+)$/);
        if (delMatch && req.method === 'DELETE') {
          const ok = await store.delete(delMatch[1]);
          return ok ? sendJson(res, 200, { ok: true }) : sendJson(res, 404, { error: 'not found' });
        }
        return sendJson(res, 404, { error: 'not found' });
      }

      // static files
      let filePath = normalize(join(pub, path === '/' ? 'index.html' : path));
      if (!filePath.startsWith(pub)) return sendText(res, 403, 'Forbidden');
      try {
        const data = await readFile(filePath);
        return sendText(res, 200, data.toString('utf-8'), MIME[extname(filePath)] ?? 'application/octet-stream');
      } catch {
        return sendText(res, 404, 'Not found');
      }
    } catch (err) {
      if (err instanceof HttpError) {
        return sendJson(res, err.status, { error: err.message });
      }
      if (isValidationError(err)) {
        // Core validation errors are user-facing and safe to surface.
        return sendJson(res, 400, { error: err.message });
      }
      console.error('Unhandled error:', err);
      return sendJson(res, 500, { error: 'Internal server error' });
    }
  });
}

// Start only when run directly (not imported by tests).
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const dbPath = process.env.IDEABOX_DB ?? join(root, 'ideabox.db');
  const port = Number(process.env.PORT ?? 3000);
  const store = new SqliteStore(dbPath);
  const server = buildServer(store);
  server.listen(port, () => {
    console.log(`IdeaBox running at http://localhost:${port}`);
    console.log(`Database: ${dbPath}`);
  });
}
