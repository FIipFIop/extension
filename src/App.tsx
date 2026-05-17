import { useState, useEffect, useMemo, useCallback } from 'react';
import { useStorage } from './useStorage';
import type { App, Tweaks } from './types';
import './index.css';

/* ── seed data ── */
const SEED_APPS: App[] = [
  { id: 'a1',  name: 'GitHub',      url: 'github.com',          letter: 'G', bg: '#1f1f1f', fg: '#ffffff' },
  { id: 'a2',  name: 'Linear',      url: 'linear.app',          letter: 'L', bg: '#5e6ad2', fg: '#ffffff' },
  { id: 'a3',  name: 'Figma',       url: 'figma.com',           letter: 'F', bg: '#0acf83', fg: '#ffffff' },
  { id: 'a4',  name: 'Notion',      url: 'notion.so',           letter: 'N', bg: '#f5f4ef', fg: '#191919' },
  { id: 'a5',  name: 'YouTube',     url: 'youtube.com',         letter: 'Y', bg: '#ff0033', fg: '#ffffff' },
  { id: 'a6',  name: 'Gmail',       url: 'mail.google.com',     letter: 'M', bg: '#ea4335', fg: '#ffffff' },
  { id: 'a7',  name: 'Spotify',     url: 'open.spotify.com',    letter: 'S', bg: '#1db954', fg: '#0a0a0a' },
  { id: 'a8',  name: 'Claude',      url: 'claude.ai',           letter: 'C', bg: '#d97757', fg: '#ffffff' },
  { id: 'a9',  name: 'Slack',       url: 'slack.com',           letter: '#', bg: '#4a154b', fg: '#ecb22e' },
  { id: 'a10', name: 'Discord',     url: 'discord.com',         letter: 'D', bg: '#5865f2', fg: '#ffffff' },
  { id: 'a11', name: 'Reddit',      url: 'reddit.com',          letter: 'R', bg: '#ff4500', fg: '#ffffff' },
  { id: 'a12', name: 'Drive',       url: 'drive.google.com',    letter: '▲', bg: '#1a73e8', fg: '#ffffff' },
  { id: 'a13', name: 'Calendar',    url: 'calendar.google.com', letter: '17', bg: '#ffffff', fg: '#1a73e8' },
  { id: 'a14', name: 'Maps',        url: 'maps.google.com',     letter: '◉', bg: '#34a853', fg: '#ffffff' },
  { id: 'a15', name: 'Twitch',      url: 'twitch.tv',           letter: 'T', bg: '#9146ff', fg: '#ffffff' },
  { id: 'a16', name: 'Hacker News', url: 'news.ycombinator.com',letter: 'Y', bg: '#ff6600', fg: '#ffffff' },
  { id: 'a17', name: 'Vercel',      url: 'vercel.com',          letter: '▲', bg: '#000000', fg: '#ffffff' },
  { id: 'a18', name: 'Stripe',      url: 'stripe.com',          letter: 'S', bg: '#635bff', fg: '#ffffff' },
];

const DEFAULT_TWEAKS: Tweaks = { iconSize: 88, shape: 'rounded', layout: 'grid', columns: 7, showLabels: true };

const BG_PALETTE = ['#1f1f1f','#5e6ad2','#0acf83','#f5f4ef','#ff0033','#ea4335','#1db954','#d97757','#4a154b','#5865f2','#ff4500','#1a73e8','#ffffff','#34a853','#9146ff','#ff6600','#000000','#635bff'];

function hashHost(host: string): number {
  let h = 0;
  for (let i = 0; i < host.length; i++) h = (Math.imul(31, h) + host.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function pickColor(url: string): { bg: string; fg: string } {
  const host = url.split('/')[0].replace(/^www\./, '');
  const bg = BG_PALETTE[hashHost(host) % BG_PALETTE.length];
  const fg = bg === '#f5f4ef' || bg === '#ffffff' ? '#191919' : '#ffffff';
  return { bg, fg };
}

function faviconSrc(url: string): string {
  const host = url.split('/')[0];
  return `https://www.google.com/s2/favicons?domain=${host}&sz=128`;
}

/* ── clock ── */
function useClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return now;
}
const fmtTime = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const fmtDate = (d: Date) => d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

/* ── FaviconImg ── */
function FaviconImg({ app, size }: { app: App; size: number }) {
  const [failed, setFailed] = useState(false);
  const src = app.faviconUrl || faviconSrc(app.url);
  const fontSize = Math.max(14, Math.round(size * 0.42));
  if (failed) {
    return <span className="tile-letter" style={{ fontSize }}>{app.letter}</span>;
  }
  return (
    <img
      className="tile-favicon"
      src={src}
      width={Math.round(size * 0.54)}
      height={Math.round(size * 0.54)}
      alt=""
      onError={() => setFailed(true)}
    />
  );
}

/* ── AppTile ── */
interface AppTileProps {
  app: App;
  size: number;
  shape: string;
  editing: boolean;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDragStart: (e: React.DragEvent, id: string) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent, id: string) => void;
  dragging: boolean;
  layout: string;
  onClick: () => void;
}

function AppTile({ app, size, shape, editing, onDelete, onRename, onDragStart, onDragOver, onDrop, dragging, layout, onClick }: AppTileProps) {
  const radius = shape === 'circle' ? '50%' : shape === 'square' ? '0px' : `${Math.round(size * 0.235)}px`;
  const labelSize = Math.max(10, Math.round(size * 0.18));
  const [hover, setHover] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(app.name);
  useEffect(() => setDraft(app.name), [app.name]);

  const commitRename = () => {
    setRenaming(false);
    const v = draft.trim();
    if (v && v !== app.name) onRename(app.id, v);
    else setDraft(app.name);
  };

  if (layout === 'list') {
    return (
      <div
        className={`list-row${editing ? ' wiggle' : ''}${dragging ? ' is-dragging' : ''}`}
        draggable={!renaming}
        onDragStart={(e) => onDragStart(e, app.id)}
        onDragOver={onDragOver}
        onDrop={(e) => onDrop(e, app.id)}
        onClick={!editing ? onClick : undefined}
      >
        <div className="list-tile" style={{ background: app.bg, color: app.fg, borderRadius: radius, width: 44, height: 44, fontSize: 20 }}>
          {app.letter}
        </div>
        <div className="list-meta">
          {renaming ? (
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename();
                if (e.key === 'Escape') { setDraft(app.name); setRenaming(false); }
              }}
              className="rename-input list-rename"
            />
          ) : (
            <div className="list-name" onDoubleClick={() => editing && setRenaming(true)}>{app.name}</div>
          )}
          <div className="list-url">{app.url}</div>
        </div>
        {editing && (
          <button className="list-delete" onClick={(e) => { e.stopPropagation(); onDelete(app.id); }} aria-label="delete">
            <svg width="16" height="16" viewBox="0 0 16 16">
              <path d="M3 5h10M6 5V3.5A1.5 1.5 0 0 1 7.5 2h1A1.5 1.5 0 0 1 10 3.5V5m1 0v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5"
                stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round"/>
            </svg>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`tile-wrap${editing ? ' wiggle' : ''}${dragging ? ' is-dragging' : ''}`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      draggable={!renaming}
      onDragStart={(e) => onDragStart(e, app.id)}
      onDragOver={onDragOver}
      onDrop={(e) => onDrop(e, app.id)}
      onClick={!editing ? onClick : undefined}
      style={{ width: size }}
    >
      <div
        className="tile"
        style={{
          width: size, height: size,
          borderRadius: radius,
          background: app.bg,
          color: app.fg,
          boxShadow: hover && !editing
            ? `0 12px 30px -10px ${app.bg}99, 0 0 0 1px rgba(255,255,255,0.04) inset`
            : '0 0 0 1px rgba(255,255,255,0.04) inset',
          transform: hover && !editing ? 'translateY(-3px)' : 'translateY(0)',
        }}
      >
        <FaviconImg app={app} size={size} />
        <span className="tile-shine" style={{ borderRadius: radius }} />
        {editing && (
          <button className="delete-badge" onClick={(e) => { e.stopPropagation(); onDelete(app.id); }} aria-label="delete">
            <svg width="10" height="10" viewBox="0 0 10 10">
              <path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
            </svg>
          </button>
        )}
      </div>
      {renaming ? (
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitRename}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitRename();
            if (e.key === 'Escape') { setDraft(app.name); setRenaming(false); }
          }}
          className="rename-input"
          style={{ fontSize: labelSize, width: size + 14 }}
        />
      ) : (
        <div
          className="tile-label"
          style={{ fontSize: labelSize, width: size + 14 }}
          onDoubleClick={() => editing && setRenaming(true)}
        >
          {app.name}
        </div>
      )}
    </div>
  );
}

/* ── AddTile ── */
function AddTile({ size, shape, onClick, layout }: { size: number; shape: string; onClick: () => void; layout: string }) {
  const radius = shape === 'circle' ? '50%' : shape === 'square' ? '0px' : `${Math.round(size * 0.235)}px`;
  if (layout === 'list') {
    return (
      <div className="list-row add" onClick={onClick}>
        <div className="list-tile add-tile" style={{ borderRadius: radius, width: 44, height: 44 }}>
          <svg width="18" height="18" viewBox="0 0 18 18">
            <path d="M9 3v12M3 9h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
          </svg>
        </div>
        <div className="list-meta">
          <div className="list-name muted">Add website</div>
          <div className="list-url">Paste any URL</div>
        </div>
      </div>
    );
  }
  return (
    <div className="tile-wrap" style={{ width: size }} onClick={onClick}>
      <div className="tile add-tile" style={{ width: size, height: size, borderRadius: radius }}>
        <svg width={Math.round(size * 0.35)} height={Math.round(size * 0.35)} viewBox="0 0 24 24">
          <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
        </svg>
      </div>
      <div className="tile-label muted" style={{ width: size + 14, fontSize: Math.max(10, Math.round(size * 0.18)) }}>Add</div>
    </div>
  );
}

/* ── AddDialog ── */
function AddDialog({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (a: App) => void }) {
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  useEffect(() => { if (open) { setUrl(''); setName(''); } }, [open]);
  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    const clean = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    const host = clean.split('/')[0].replace(/^www\./, '');
    const guess = name.trim() || host.split('.')[0];
    const displayName = guess.charAt(0).toUpperCase() + guess.slice(1);
    const { bg, fg } = pickColor(clean);
    onAdd({
      id: 'u' + Math.random().toString(36).slice(2, 8),
      name: displayName,
      url: clean,
      letter: displayName.charAt(0).toUpperCase(),
      bg, fg,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-title">Add website</div>
        <div className="modal-sub">Paste a URL — we'll grab the rest.</div>
        <label className="field">
          <span>URL</span>
          <input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder="figma.com" />
        </label>
        <label className="field">
          <span>Name <em>optional</em></span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Figma" />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary">Add to library</button>
        </div>
      </form>
    </div>
  );
}

/* ── TweaksPanel ── */
function TweaksPanel({ tweaks, onTweak }: { tweaks: Tweaks; onTweak: <K extends keyof Tweaks>(k: K, v: Tweaks[K]) => void }) {
  return (
    <div className="tweaks-panel">
      <div className="tweaks-title">Tweaks</div>
      <div className="tweak-section">
        <div className="tweak-section-label">Layout</div>
        <div className="tweak-row">
          <div className="tweak-label"><span>Mode</span></div>
          <div className="tweak-seg">
            {(['grid', 'list', 'dock'] as const).map((v) => (
              <button key={v} className={`tweak-seg-btn${tweaks.layout === v ? ' active' : ''}`} onClick={() => onTweak('layout', v)}>
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
        </div>
        {tweaks.layout === 'grid' && (
          <div className="tweak-row">
            <div className="tweak-label">
              <span>Columns</span>
              <span className="tweak-label-val">{tweaks.columns}</span>
            </div>
            <input type="range" className="tweak-slider" min={4} max={10} step={1}
              value={tweaks.columns} onChange={(e) => onTweak('columns', Number(e.target.value))} />
          </div>
        )}
      </div>
      <div className="tweak-section">
        <div className="tweak-section-label">Icons</div>
        <div className="tweak-row">
          <div className="tweak-label">
            <span>Size</span>
            <span className="tweak-label-val">{tweaks.iconSize}px</span>
          </div>
          <input type="range" className="tweak-slider" min={56} max={128} step={4}
            value={tweaks.iconSize} onChange={(e) => onTweak('iconSize', Number(e.target.value))} />
        </div>
        <div className="tweak-row">
          <div className="tweak-label"><span>Shape</span></div>
          <div className="tweak-seg">
            {(['rounded', 'square', 'circle'] as const).map((v) => (
              <button key={v} className={`tweak-seg-btn${tweaks.shape === v ? ' active' : ''}`} onClick={() => onTweak('shape', v)}>
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── UndoToast ── */
interface ToastData { id: string; message: string; onUndo: () => void }
function UndoToast({ toast, onDismiss }: { toast: ToastData; onDismiss: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 5000);
    return () => clearTimeout(t);
  }, [toast.id, onDismiss]);
  return (
    <div className="toast">
      <span>{toast.message}</span>
      <button className="toast-undo" onClick={() => { toast.onUndo(); onDismiss(); }}>Undo</button>
    </div>
  );
}

/* ── EmptyState ── */
function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="empty">
      <div className="empty-art" aria-hidden>
        <div className="ghost-tile" />
        <div className="ghost-tile" />
        <div className="ghost-tile" />
        <div className="ghost-tile center">
          <svg width="22" height="22" viewBox="0 0 24 24">
            <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
          </svg>
        </div>
        <div className="ghost-tile" />
        <div className="ghost-tile" />
        <div className="ghost-tile" />
      </div>
      <div className="empty-title">Your library is empty</div>
      <div className="empty-sub">Add any website and open it with a click. Drag tiles to reorder, double-click to rename.</div>
      <button className="btn primary lg" onClick={onAdd}>
        <svg width="14" height="14" viewBox="0 0 14 14">
          <path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
        </svg>
        Add your first site
      </button>
      <div className="empty-tip">Tip · Pin to your toolbar to open Library with one shortcut.</div>
    </div>
  );
}

/* ── Main App ── */
export default function App() {
  const [apps, setApps] = useStorage<App[]>('apps', SEED_APPS);
  const [tweaks, setTweaksRaw] = useStorage<Tweaks>('tweaks', DEFAULT_TWEAKS);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [showTweaks, setShowTweaks] = useState(false);
  const [query, setQuery] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const now = useClock();

  const onTweak = useCallback(<K extends keyof Tweaks>(k: K, v: Tweaks[K]) => {
    setTweaksRaw({ ...tweaks, [k]: v });
  }, [tweaks, setTweaksRaw]);

  const visible = useMemo(() => {
    if (!query.trim()) return apps;
    const q = query.toLowerCase();
    return apps.filter((a) => a.name.toLowerCase().includes(q) || a.url.toLowerCase().includes(q));
  }, [apps, query]);

  const onDragStart = (e: React.DragEvent, id: string) => {
    setDragId(id);
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', id); } catch {}
  };
  const onDragOver = (e: React.DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; };
  const onDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (!dragId || dragId === targetId) { setDragId(null); return; }
    const next = [...apps];
    const from = next.findIndex((a) => a.id === dragId);
    const to = next.findIndex((a) => a.id === targetId);
    if (from >= 0 && to >= 0) {
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      setApps(next);
    }
    setDragId(null);
  };

  const onDelete = (id: string) => {
    const removed = apps.find((a) => a.id === id);
    if (!removed) return;
    const prev = [...apps];
    setApps(apps.filter((a) => a.id !== id));
    setToast({ id: id + Date.now(), message: `Deleted ${removed.name}`, onUndo: () => setApps(prev) });
  };

  const onRename = (id: string, name: string) =>
    setApps(apps.map((a) => a.id === id ? { ...a, name, letter: name.charAt(0).toUpperCase() } : a));

  const onAdd = (app: App) => setApps([...apps, app]);

  const navigateTo = (url: string) => {
    window.location.href = url.startsWith('http') ? url : `https://${url}`;
  };

  const cols = tweaks.layout === 'dock' ? Math.min(visible.length + 1, 10) : tweaks.columns;
  const gridStyle = {
    gridTemplateColumns: `repeat(${cols}, minmax(0, max-content))`,
    columnGap: tweaks.layout === 'dock' ? 18 : 28,
    rowGap: 32,
  };

  return (
    <div className="stage">
      <div className="ambient" />

      <header className="topbar">
        <div className="brand">
          <div className="brand-glyph">
            <svg width="22" height="22" viewBox="0 0 22 22">
              <rect x="2" y="2" width="8" height="8" rx="2" fill="currentColor"/>
              <rect x="12" y="2" width="8" height="8" rx="2" fill="currentColor" opacity=".55"/>
              <rect x="2" y="12" width="8" height="8" rx="2" fill="currentColor" opacity=".75"/>
              <rect x="12" y="12" width="8" height="8" rx="2" fill="currentColor" opacity=".35"/>
            </svg>
          </div>
          <div className="brand-name">Library</div>
          <div className="pill">Extension</div>
        </div>

        <div className="search">
          <svg width="14" height="14" viewBox="0 0 14 14">
            <circle cx="6" cy="6" r="4.25" stroke="currentColor" strokeWidth="1.3" fill="none"/>
            <path d="M9.2 9.2L12 12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
          </svg>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your library" />
          <kbd>⌘K</kbd>
        </div>

        <div className="actions">
          <button className={`icon-btn${editing ? ' on' : ''}`} onClick={() => setEditing((v) => !v)}>
            <svg width="16" height="16" viewBox="0 0 16 16">
              <path d="M11.5 2.5l2 2L5 13H3v-2l8.5-8.5z" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinejoin="round"/>
            </svg>
            <span>{editing ? 'Done' : 'Edit'}</span>
          </button>
          <button className="icon-btn" onClick={() => setAdding(true)} title="Add site">
            <svg width="16" height="16" viewBox="0 0 16 16">
              <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
            </svg>
          </button>
          <button className={`icon-btn${showTweaks ? ' on' : ''}`} onClick={() => setShowTweaks((v) => !v)} title="Settings">
            <svg width="16" height="16" viewBox="0 0 16 16">
              <circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.3" fill="none"/>
              <path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M11.2 3.4l-1.4 1.4M4.6 11.2l-1.4 1.4"
                stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
            </svg>
          </button>
        </div>
      </header>

      <section className="hero">
        <div className="time">{fmtTime(now)}</div>
        <div className="date">{fmtDate(now)}</div>
      </section>

      <main className="content">
        {visible.length === 0 && !query.trim() ? (
          <EmptyState onAdd={() => setAdding(true)} />
        ) : visible.length === 0 ? (
          <div className="no-results">No matches for "{query}"</div>
        ) : tweaks.layout === 'list' ? (
          <div className="list">
            {visible.map((a) => (
              <AppTile key={a.id} app={a} size={tweaks.iconSize} shape={tweaks.shape}
                editing={editing} onDelete={onDelete} onRename={onRename}
                onDragStart={onDragStart} onDragOver={onDragOver} onDrop={onDrop}
                dragging={dragId === a.id} layout="list"
                onClick={() => navigateTo(a.url)}
              />
            ))}
            <AddTile size={tweaks.iconSize} shape={tweaks.shape} onClick={() => setAdding(true)} layout="list" />
          </div>
        ) : (
          <div className={`grid${tweaks.layout === 'dock' ? ' dock' : ''}`} style={gridStyle}>
            {visible.map((a) => (
              <AppTile key={a.id} app={a} size={tweaks.iconSize} shape={tweaks.shape}
                editing={editing} onDelete={onDelete} onRename={onRename}
                onDragStart={onDragStart} onDragOver={onDragOver} onDrop={onDrop}
                dragging={dragId === a.id} layout={tweaks.layout}
                onClick={() => navigateTo(a.url)}
              />
            ))}
            <AddTile size={tweaks.iconSize} shape={tweaks.shape} onClick={() => setAdding(true)} layout={tweaks.layout} />
          </div>
        )}

        {editing && visible.length > 0 && (
          <div className="edit-hint">
            <span className="dot" />
            Drag to reorder · Double-click a name to rename · × to remove
          </div>
        )}
      </main>

      <footer className="footer">
        <span>{apps.length} sites · synced</span>
        <span className="dotsep">·</span>
        <span>One-click access</span>
      </footer>

      {showTweaks && <TweaksPanel tweaks={tweaks} onTweak={onTweak} />}

      <AddDialog open={adding} onClose={() => setAdding(false)} onAdd={onAdd} />

      {toast && <UndoToast key={toast.id} toast={toast} onDismiss={() => setToast(null)} />}
    </div>
  );
}
