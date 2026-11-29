const state = { tag: null, query: '', ideas: [] };

const $ = (id) => document.getElementById(id);

async function api(path, opts) {
  const res = await fetch(path, opts);
  if (!res.ok) throw new Error(await res.text());
  return res.status === 204 ? null : res.json();
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function load() {
  const params = new URLSearchParams();
  if (state.tag) params.set('tag', state.tag);
  if (state.query) params.set('q', state.query);
  const data = await api('/api/ideas?' + params.toString());
  state.ideas = data.ideas;
  render();
  renderTagFilters();
}

function renderTagFilters() {
  const all = new Set();
  for (const i of state.ideas) for (const t of i.tags) all.add(t);
  // also fetch all tags across queue for filter chips
  api('/api/tags').then((d) => {
    const wrap = $('tag-filters');
    wrap.innerHTML = '';
    for (const t of d.tags) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tag-chip' + (state.tag === t ? ' active' : '');
      b.textContent = '#' + t;
      b.onclick = () => { state.tag = state.tag === t ? null : t; load(); };
      $('export-tag-btn').disabled = !state.tag;
      wrap.appendChild(b);
    }
  });
}

async function renderStats() {
  try {
    const s = await api('/api/stats');
    const pct = Math.round(s.doneRatio * 100);
    const tagEntries = Object.entries(s.perTag).sort((a, b) => b[1] - a[1]);
    $('stats').innerHTML = `
      <div class="stats-grid">
        <div><strong>${s.total}</strong><span>total</span></div>
        <div><strong>${s.active}</strong><span>active</span></div>
        <div><strong>${s.byStatus.done}</strong><span>done</span></div>
        <div><strong>${pct}%</strong><span>done ratio</span></div>
      </div>
      <div class="stats-status">${Object.entries(s.byStatus).filter(([, n]) => n > 0).map(([k, n]) => `<span class="stat-pill ${esc(k)}">${esc(k)}: ${n}</span>`).join('')}</div>
      ${tagEntries.length ? `<div class="stats-tags">${tagEntries.map(([t, n]) => `<span class="tag">#${esc(t)} ×${n}</span>`).join('')}</div>` : ''}
    `;
  } catch {}
}

function render() {
  const q = $('queue');
  q.innerHTML = '';
  if (state.ideas.length === 0) {
    q.innerHTML = '<div class="empty">No ideas yet. Capture one above.</div>';
  }
  for (const idea of state.ideas) {
    const el = document.createElement('div');
    el.className = 'idea';
    el.innerHTML = `
      <div class="idea-head">
        <div class="idea-title">${esc(idea.title)}</div>
        <button class="status-btn ${esc(idea.status)}" title="Click to cycle status">${esc(idea.status)}</button>
      </div>
      ${idea.body ? `<div class="idea-body">${esc(idea.body)}</div>` : ''}
      ${idea.tags.length ? `<div class="idea-tags">${idea.tags.map((t) => `<span class="tag">#${esc(t)}</span>`).join('')}</div>` : ''}
      ${idea.links.length ? `<div class="idea-links">${idea.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('')}</div>` : ''}
      <div class="idea-meta">${esc(idea.createdAt.slice(0, 10))}</div>
    `;
    el.querySelector('.status-btn').onclick = async () => {
      await api(`/api/ideas/${idea.id}/cycle`, { method: 'POST' });
      load();
    };
    q.appendChild(el);
  }
  $('count').textContent = `${state.ideas.length} idea${state.ideas.length === 1 ? '' : 's'}`;
  renderStats();
}

$('capture-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = $('idea-title').value.trim();
  if (!title) return;
  const tags = $('idea-tags').value.split(',').map((s) => s.trim()).filter(Boolean);
  const url = $('idea-url').value.trim();
  const body = $('idea-body').value.trim();
  const links = url ? [{ kind: 'url', label: url, url }] : [];
  await api('/api/ideas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, body, tags, links }),
  });
  $('idea-title').value = ''; $('idea-body').value = ''; $('idea-tags').value = ''; $('idea-url').value = '';
  $('idea-title').focus();
  load();
});

$('search').addEventListener('input', (e) => { state.query = e.target.value; load(); });

function downloadMd(text, filename) {
  const blob = new Blob([text], { type: 'text/markdown' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function exportMd(params, filename) {
  const res = await fetch('/api/export?' + params.toString());
  const text = await res.text();
  downloadMd(text, filename);
}

$('export-full-btn').addEventListener('click', () => {
  const params = new URLSearchParams();
  if (state.tag) params.set('tag', state.tag);
  if (state.query) params.set('q', state.query);
  const fname = state.tag ? `ideabox-${state.tag}.md` : 'ideabox-queue.md';
  exportMd(params, fname);
});

$('export-tag-btn').addEventListener('click', () => {
  if (!state.tag) return;
  const params = new URLSearchParams({ tag: state.tag });
  if (state.query) params.set('q', state.query);
  exportMd(params, `ideabox-${state.tag}.md`);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
    e.preventDefault();
    $('idea-title').focus();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    $('capture-form').requestSubmit();
  } else if (e.key === '/' && document.activeElement.tagName !== 'INPUT') {
    e.preventDefault();
    $('search').focus();
  }
});

load();
