import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  Clock,
  Database,
  PlusCircle,
  RefreshCw,
  Search,
} from 'lucide-react';
import { api } from '../services/api';
import { CustomerAvatar, formatTimestamp } from '../components/StatusBadge';

const CATEGORIES = ['all', 'Preference', 'Complaint', 'Order', 'Resolution', 'Retrieval', 'General'];

export default function MemoryCenterPage({ customers, onDataUpdated }) {
  const [customerId, setCustomerId] = useState(customers[0]?.id || 'CUST001');
  const [memoryData, setMemoryData] = useState(null);
  const [loading, setLoading] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchText, setSearchText] = useState('');

  const [recallQuery, setRecallQuery] = useState(
    'What are the customer preferences and open issues?'
  );
  const [queryMode, setQueryMode] = useState('recall');
  const [recallResult, setRecallResult] = useState(null);
  const [reflectResult, setReflectResult] = useState(null);
  const [recalling, setRecalling] = useState(false);

  const [noteText, setNoteText] = useState('');
  const [noteCategory, setNoteCategory] = useState('Preference');
  const [retaining, setRetaining] = useState(false);

  const loadMemories = async (id = customerId) => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await api.getCustomerMemories(id);
      setMemoryData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMemories(customerId);
    setRecallResult(null);
    setReflectResult(null);
  }, [customerId]);

  const handleRecall = async (e) => {
    e.preventDefault();
    if (!recallQuery.trim()) return;
    setRecalling(true);
    try {
      if (queryMode === 'reflect') {
        const res = await api.reflectMemory(customerId, recallQuery);
        setReflectResult(res);
        setRecallResult(null);
        await loadMemories(customerId);
      } else {
        const res = await api.testRecall(customerId, recallQuery);
        setRecallResult(res);
        setReflectResult(null);
      }
      await onDataUpdated();
    } finally {
      setRecalling(false);
    }
  };

  const handleRetain = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setRetaining(true);
    try {
      await api.retainNote(
        customerId,
        noteText,
        'Added by support agent in Memory Center',
        noteCategory
      );
      setNoteText('');
      await loadMemories(customerId);
      await onDataUpdated();
    } finally {
      setRetaining(false);
    }
  };

  const customer = memoryData?.customer || customers.find((c) => c.id === customerId);
  const hindsight = memoryData?.hindsight;

  const filteredEvents = useMemo(() => {
    return (memoryData?.memoryEvents || []).filter((evt) => {
      if (categoryFilter !== 'all' && (evt.category || 'General') !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'all' && (evt.status || 'success') !== statusFilter) {
        return false;
      }
      if (searchText.trim() && !evt.summary.toLowerCase().includes(searchText.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [memoryData?.memoryEvents, categoryFilter, statusFilter, searchText]);

  const filteredUnits = useMemo(() => {
    return (hindsight?.items || []).filter((item) => {
      if (!searchText.trim()) return true;
      return (item.text || '').toLowerCase().includes(searchText.toLowerCase());
    });
  }, [hindsight?.items, searchText]);

  const failedOpsCount = (memoryData?.memoryEvents || []).filter(
    (e) => e.status === 'error'
  ).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Memory Center</h2>
          <p className="text-xs text-slate-500">
            Inspect isolated customer Hindsight memory banks, categories, failed operations, and timelines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium shadow-sm focus:outline-none"
          >
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.id})
              </option>
            ))}
          </select>
          <button
            onClick={() => loadMemories(customerId)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Customer Memory Snapshot */}
      {customer && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <CustomerAvatar name={customer.name} id={customer.id} />
              <div>
                <div className="text-sm font-bold text-slate-900">{customer.name}</div>
                <div className="text-xs text-slate-500">
                  Memory Bank:{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-indigo-700">
                    {memoryData?.bankId || customer.bankId}
                  </code>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {failedOpsCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {failedOpsCount} failed op{failedOpsCount > 1 ? 's' : ''}
                </span>
              )}
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  hindsight?.connected
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {hindsight?.connected
                  ? `Connected · ${hindsight.total} stored units`
                  : 'Hindsight Offline / Error'}
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                Channel
              </span>
              <strong className="text-slate-800 mt-0.5 block">
                {customer.preferences?.channel}
              </strong>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                Notifications
              </span>
              <strong className="text-slate-800 mt-0.5 block">
                {customer.preferences?.notificationFrequency}
              </strong>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                Response Style
              </span>
              <strong className="text-slate-800 mt-0.5 block">
                {customer.preferences?.responseStyle}
              </strong>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                Order Reference
              </span>
              <strong className="text-slate-800 mt-0.5 block">
                {customer.orderReference || 'None'}
              </strong>
            </div>
          </div>
        </div>
      )}

      {/* Semantic Recall & Retain */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Search className="h-4 w-4 text-indigo-600" />
              Hindsight Recall & Reflect
            </div>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setQueryMode('recall')}
                className={`rounded-md px-2.5 py-1 transition ${
                  queryMode === 'recall' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                Recall
              </button>
              <button
                type="button"
                onClick={() => setQueryMode('reflect')}
                className={`rounded-md px-2.5 py-1 transition ${
                  queryMode === 'reflect' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                Reflect
              </button>
            </div>
          </div>
          <form onSubmit={handleRecall} className="flex gap-2">
            <input
              value={recallQuery}
              onChange={(e) => setRecallQuery(e.target.value)}
              placeholder={
                queryMode === 'reflect'
                  ? 'Ask Hindsight Reflect to reason across memories...'
                  : 'Search customer memory bank...'
              }
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={recalling}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition"
            >
              {recalling ? 'Running...' : queryMode === 'reflect' ? 'Reflect' : 'Recall'}
            </button>
          </form>

          {reflectResult && (
            <div className="space-y-2 pt-2">
              {reflectResult.error ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  <strong>Reflect Failed:</strong> {reflectResult.error}
                </div>
              ) : (
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-slate-800 space-y-1">
                  <div className="text-[10px] font-bold uppercase text-indigo-800">
                    Hindsight Reflect Synthesis ({reflectResult.durationMs}ms)
                  </div>
                  <p className="whitespace-pre-wrap leading-relaxed">{reflectResult.text}</p>
                </div>
              )}
            </div>
          )}

          {recallResult && (
            <div className="space-y-2 pt-2">
              {recallResult.error ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  <strong>Recall Failed:</strong> {recallResult.error}
                </div>
              ) : recallResult.results?.length > 0 ? (
                recallResult.results.map((r, i) => (
                  <div
                    key={r.id || i}
                    className="rounded-xl border border-violet-100 bg-violet-50/70 p-3 text-xs text-slate-800"
                  >
                    <span className="mr-1.5 rounded bg-violet-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-violet-900">
                      {r.type || 'fact'}
                    </span>
                    {r.text}
                  </div>
                ))
              ) : (
                <div className="text-xs text-slate-500">
                  Connected ({recallResult.durationMs}ms), 0 matching memories stored in this bank yet.
                </div>
              )}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <PlusCircle className="h-4 w-4 text-emerald-600" />
            Retain Customer Memory
          </div>
          <form onSubmit={handleRetain} className="flex flex-wrap gap-2">
            <select
              value={noteCategory}
              onChange={(e) => setNoteCategory(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium"
            >
              {CATEGORIES.filter((c) => c !== 'all').map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="e.g. Customer prefers email updates on Mondays only"
              className="flex-1 min-w-[180px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={retaining || !noteText.trim()}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition"
            >
              {retaining ? 'Saving...' : 'Retain'}
            </button>
          </form>
          <p className="text-[11px] text-slate-500">
            Retains structured facts directly into {customer?.name}’s isolated Hindsight bank.
          </p>
        </div>
      </div>

      {/* Category & Status Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                categoryFilter === cat
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat === 'all' ? 'All Categories' : cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium"
          >
            <option value="all">All Statuses</option>
            <option value="success">Success Only</option>
            <option value="error">Failed Only</option>
          </select>
          <input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Filter memory content..."
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Stored Memory Units + Timeline */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 mb-3">
            <Database className="h-4 w-4 text-indigo-600" />
            Live Hindsight Memory Units ({filteredUnits.length})
          </div>
          {hindsight?.connected ? (
            filteredUnits.length > 0 ? (
              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {filteredUnits.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="rounded bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                        {item.fact_type || item.type || 'memory'}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {formatTimestamp(item.created_at || item.mentioned_at)}
                      </span>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{item.text}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No Hindsight memory units match your search for {customer?.name} yet.
              </p>
            )
          ) : (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
              <strong>Hindsight Error:</strong> {hindsight?.error || 'Unable to connect.'}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 mb-3">
            <Clock className="h-4 w-4 text-violet-600" />
            Customer Memory Timeline ({filteredEvents.length})
          </div>
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {filteredEvents.map((evt) => (
              <div
                key={evt.id}
                className={`rounded-xl border p-3.5 text-xs ${
                  evt.status === 'error'
                    ? 'border-rose-200 bg-rose-50/60'
                    : 'border-slate-100 bg-slate-50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-slate-900">
                      {evt.customerName || customer?.name} ({evt.customerId})
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-violet-100 px-2 py-0.5 text-[10px] font-bold uppercase text-violet-800">
                      <BrainCircuit className="h-3 w-3" />
                      {evt.action} · {evt.category || 'General'}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        evt.status === 'error'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {evt.status || 'success'}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400">
                    {formatTimestamp(evt.timestamp)}
                    {evt.durationMs !== undefined ? ` · ${evt.durationMs}ms` : ''}
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-slate-700 leading-relaxed">{evt.summary}</p>
              </div>
            ))}
            {filteredEvents.length === 0 && (
              <p className="text-xs text-slate-500">No memory timeline events match your filter.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
