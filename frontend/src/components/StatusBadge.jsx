import React from 'react';

export function formatTimestamp(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getInitials(name) {
  if (!name) return '?';
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

const AVATAR_TONES = [
  'bg-indigo-100 text-indigo-700 border-indigo-200',
  'bg-sky-100 text-sky-700 border-sky-200',
  'bg-violet-100 text-violet-700 border-violet-200',
  'bg-emerald-100 text-emerald-700 border-emerald-200',
  'bg-amber-100 text-amber-800 border-amber-200',
];

export function CustomerAvatar({ name, id = '', size = 'md' }) {
  const hash = String(id || name)
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const tone = AVATAR_TONES[hash % AVATAR_TONES.length];
  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
      ? 'h-12 w-12 text-base'
      : 'h-9 w-9 text-xs';

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-full border font-bold ${tone} ${sizeClass}`}
    >
      {getInitials(name)}
    </div>
  );
}

export function StatusPill({ status, connected, label, detail }) {
  const resolved = status || (connected ? 'connected' : 'error');

  const toneMap = {
    connected: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    checking: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    disconnected: 'border-slate-200 bg-slate-100 text-slate-600',
    error: 'border-rose-200 bg-rose-50 text-rose-700',
  };

  const dotMap = {
    connected: 'bg-emerald-500',
    checking: 'bg-indigo-500 animate-pulse',
    disconnected: 'bg-slate-400',
    error: 'bg-rose-500',
  };

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition ${
        toneMap[resolved] || toneMap.error
      }`}
      title={detail || ''}
    >
      <span className="relative flex h-2 w-2">
        {resolved === 'connected' && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        )}
        <span
          className={`relative inline-flex h-2 w-2 rounded-full ${
            dotMap[resolved] || dotMap.error
          }`}
        />
      </span>
      <span>{label}</span>
    </div>
  );
}
