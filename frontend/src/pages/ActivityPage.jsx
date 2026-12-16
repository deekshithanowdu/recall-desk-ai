import React, { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  GitBranch,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import { formatTimestamp } from '../components/StatusBadge';

const TYPES = ['all', 'recall', 'retain', 'llm', 'preference_update', 'session'];

export default function ActivityPage({ activityLogs, recentTraces = [], onRefresh }) {
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedTraceIdx, setSelectedTraceIdx] = useState(0);

  const activeTrace = recentTraces[selectedTraceIdx] || recentTraces[0] || null;

  const filtered = useMemo(() => {
    return activityLogs.filter((l) => {
      if (typeFilter !== 'all' && l.type !== typeFilter) return false;
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          (l.detail || '').toLowerCase().includes(q) ||
          (l.operation || '').toLowerCase().includes(q) ||
          (l.customerName || '').toLowerCase().includes(q) ||
          (l.customerId || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activityLogs, typeFilter, statusFilter, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">System Logs</h2>
          <p className="text-xs text-slate-500">
            Agent execution traces, Hindsight recall/retain operations, Groq generation timings, and error diagnostics.
          </p>
        </div>

        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {/* 8-Step Agent Execution Trace */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-indigo-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Agent Execution Trace</h3>
              <p className="text-xs text-slate-500">
                Full 8-stage workflow per support turn (message → identification → recall → Groq → retain)
              </p>
            </div>
          </div>

          {recentTraces.length > 0 && (
            <select
              value={selectedTraceIdx}
              onChange={(e) => setSelectedTraceIdx(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium"
            >
              {recentTraces.map((tr, idx) => (
                <option key={tr.id} value={idx}>
                  {tr.customerName} ({tr.customerId}) · {tr.totalDurationMs}ms ·{' '}
                  {formatTimestamp(tr.timestamp)}
                </option>
              ))}
            </select>
          )}
        </div>

        {activeTrace ? (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {activeTrace.steps.map((st, idx) => (
              <div
                key={`${st.step}-${idx}`}
                className={`rounded-xl border p-3 text-xs ${
                  st.status === 'failed'
                    ? 'border-rose-200 bg-rose-50/70'
                    : st.status === 'completed'
                    ? 'border-slate-200 bg-slate-50/80'
                    : 'border-slate-100 bg-slate-50/40'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                    {st.status === 'completed' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : st.status === 'failed' ? (
                      <XCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    )}
                    <span className="truncate">{st.step}</span>
                  </span>
                  {st.durationMs !== undefined && (
                    <span className="shrink-0 text-[10px] font-semibold text-indigo-700">
                      {st.durationMs}ms
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-600 line-clamp-2">{st.detail}</div>
                <div className="mt-1 text-[10px] text-slate-400">
                  {formatTimestamp(st.timestamp)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
            No execution traces recorded yet. Send a message in Support Inbox to inspect the full 8-step agent trace.
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {TYPES.map((t) => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wide transition ${
                typeFilter === t
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium shadow-sm"
          >
            <option value="all">All Statuses</option>
            <option value="success">Success</option>
            <option value="warning">Warning</option>
            <option value="info">Info</option>
            <option value="error">Error</option>
          </select>

          <div className="relative">
            <Search className="absolute left-3 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search logs..."
              className="rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs shadow-sm"
            />
          </div>
        </div>
      </div>

      {/* Log Stream */}
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-sm divide-y divide-slate-100 overflow-hidden">
        {filtered.map((log) => (
          <div
            key={log.id}
            className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70 transition"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                  <Activity className="h-3 w-3 text-indigo-600" />
                  {log.operation || log.type.replace('_', ' ')}
                </span>
                <span className="text-xs font-bold text-slate-900">
                  {log.customerName}{' '}
                  <span className="font-normal text-slate-400">({log.customerId})</span>
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    log.status === 'error'
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : log.status === 'warning'
                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                      : log.status === 'success'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-sky-50 text-sky-700 border border-sky-200'
                  }`}
                >
                  {log.status}
                </span>
              </div>
              <p className="text-xs text-slate-600">{log.detail}</p>
            </div>

            <div className="shrink-0 text-right text-[11px] text-slate-400">
              <div>{formatTimestamp(log.timestamp)}</div>
              {log.durationMs !== undefined && <div>{log.durationMs}ms</div>}
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="p-12 text-center text-xs text-slate-500">
            No log entries matching this filter.
          </div>
        )}
      </div>
    </div>
  );
}
