import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  Check,
  Clock,
  Database,
  Edit3,
  GitBranch,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api';
import { CustomerAvatar, formatTimestamp } from '../components/StatusBadge';

const CATEGORIES = ['all', 'Preference', 'Complaint', 'Order', 'Resolution', 'Retrieval', 'General'];

const NODE_COLORS = {
  customer: { fill: '#635BFF', stroke: '#4F46E5', text: '#FFFFFF', badge: 'bg-[#635BFF] text-white' },
  order: { fill: '#FEF3C7', stroke: '#D97706', text: '#92400E', badge: 'bg-amber-100 text-amber-800' },
  channel: { fill: '#E0E7FF', stroke: '#4F46E5', text: '#3730A3', badge: 'bg-indigo-100 text-indigo-800' },
  preference: { fill: '#DCFCE7', stroke: '#16A34A', text: '#166534', badge: 'bg-emerald-100 text-emerald-800' },
  complaint: { fill: '#FFE4E6', stroke: '#E11D48', text: '#9F1239', badge: 'bg-rose-100 text-rose-800' },
  resolution: { fill: '#D1FAE5', stroke: '#059669', text: '#065F46', badge: 'bg-emerald-100 text-emerald-900' },
  conversation: { fill: '#F1F5F9', stroke: '#64748B', text: '#334155', badge: 'bg-slate-100 text-slate-700' },
  memory: { fill: '#EDE9FE', stroke: '#7C3AED', text: '#5B21B6', badge: 'bg-violet-100 text-violet-800' },
};

function CustomerMemoryGraphSvg({ graph }) {
  if (!graph?.nodes?.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
        No customer memory nodes available yet.
      </div>
    );
  }
  const centerNode = graph.nodes[0];
  const outerNodes = graph.nodes.slice(1);
  const cx = 360;
  const cy = 220;
  const rx = 250;
  const ry = 165;

  const positioned = outerNodes.map((node, i) => {
    const angle = (i / Math.max(outerNodes.length, 1)) * 2 * Math.PI - Math.PI / 2;
    return {
      ...node,
      x: cx + Math.cos(angle) * rx,
      y: cy + Math.sin(angle) * ry,
    };
  });

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-[#FAFBFF] p-3">
        <svg viewBox="0 0 720 440" className="w-full min-w-[600px] h-[420px]">
          {positioned.map((node) => {
            const edge = graph.edges.find((e) => e.to === node.id || e.from === node.id);
            return (
              <g key={`edge-${node.id}`}>
                <line
                  x1={cx}
                  y1={cy}
                  x2={node.x}
                  y2={node.y}
                  stroke="#CBD5E1"
                  strokeWidth="1.5"
                  strokeDasharray={node.type === 'memory' ? '4 3' : undefined}
                />
                {edge && (
                  <text
                    x={(cx + node.x) / 2}
                    y={(cy + node.y) / 2 - 4}
                    textAnchor="middle"
                    fontSize="8"
                    fontWeight="600"
                    fill="#64748B"
                  >
                    {edge.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Center Customer Node */}
          <g>
            <rect
              x={cx - 72}
              y={cy - 28}
              width="144"
              height="56"
              rx="14"
              fill={NODE_COLORS.customer.fill}
              stroke={NODE_COLORS.customer.stroke}
              strokeWidth="2"
            />
            <text x={cx} y={cy - 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">
              {centerNode.label.slice(0, 20)}
            </text>
            <text x={cx} y={cy + 12} textAnchor="middle" fontSize="9" fill="#E0E7FF">
              {centerNode.subtitle}
            </text>
          </g>

          {/* Connected Nodes */}
          {positioned.map((node) => {
            const style = NODE_COLORS[node.type] || NODE_COLORS.memory;
            return (
              <g key={node.id}>
                <rect
                  x={node.x - 74}
                  y={node.y - 22}
                  width="148"
                  height="44"
                  rx="10"
                  fill={style.fill}
                  stroke={style.stroke}
                  strokeWidth="1.5"
                />
                <text x={node.x} y={node.y - 4} textAnchor="middle" fontSize="9.5" fontWeight="700" fill={style.text}>
                  {node.label.slice(0, 22)}
                  {node.label.length > 22 ? '...' : ''}
                </text>
                <text x={node.x} y={node.y + 10} textAnchor="middle" fontSize="8" fill={style.text} opacity="0.8">
                  {node.type.toUpperCase()}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {outerNodes.map((node) => {
          const style = NODE_COLORS[node.type] || NODE_COLORS.memory;
          return (
            <div key={node.id} className="rounded-xl border border-slate-200/80 bg-white p-3 text-xs">
              <span className={`inline-block rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${style.badge}`}>
                {node.type}
              </span>
              <div className="mt-1 font-semibold text-slate-900">{node.label}</div>
              <div className="text-[11px] text-slate-500">{node.subtitle}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function MemoryCenterPage({ customers, onDataUpdated }) {
  const [customerId, setCustomerId] = useState(customers[0]?.id || 'CUST001');
  const [activeSubTab, setActiveSubTab] = useState('memories');
  const [memoryData, setMemoryData] = useState(null);
  const [graphData, setGraphData] = useState(null);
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

  const [editingUnit, setEditingUnit] = useState(null);
  const [correctedText, setCorrectedText] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const loadMemories = async (id = customerId) => {
    if (!id) return;
    setLoading(true);
    try {
      const [res, graph] = await Promise.all([
        api.getCustomerMemories(id),
        api.getMemoryGraph(id).catch(() => null),
      ]);
      setMemoryData(res);
      setGraphData(graph);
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

  const handleFeedback = async (item, rating) => {
    await api.submitMemoryFeedback(customerId, {
      memoryId: item.id,
      text: item.text,
      rating,
    });
    setActionMsg(`Recorded feedback (${rating}) for memory.`);
    await loadMemories(customerId);
  };

  const handleCorrectSubmit = async (e) => {
    e.preventDefault();
    if (!editingUnit || !correctedText.trim()) return;
    const docId = editingUnit.document_id || 'new';
    await api.correctMemoryUnit(customerId, docId, {
      oldText: editingUnit.text,
      correctedText: correctedText.trim(),
      category: 'Correction',
    });
    setEditingUnit(null);
    setCorrectedText('');
    setActionMsg('Saved memory correction to Hindsight & audit log.');
    await loadMemories(customerId);
    await onDataUpdated();
  };

  const handleDeleteUnit = async (item) => {
    if (!item.document_id) {
      setActionMsg('This consolidated memory has no standalone document ID; use Correct to supersede it.');
      return;
    }
    try {
      await api.deleteMemoryUnit(customerId, item.document_id);
      setActionMsg(`Deleted Hindsight document ${item.document_id}.`);
      await loadMemories(customerId);
      await onDataUpdated();
    } catch (err) {
      setActionMsg(`Delete failed: ${err.message}`);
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
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold shadow-sm">
            {[
              ['memories', 'Memories & Timeline'],
              ['graph', 'Customer Memory Graph'],
              ['conflicts', 'Conflict & Audit'],
            ].map(([id, label]) => (
              <button
                key={id}
                onClick={() => setActiveSubTab(id)}
                className={`rounded-lg px-3 py-1.5 transition ${
                  activeSubTab === id
                    ? 'bg-[#635BFF] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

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

      {actionMsg && (
        <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-[#EEF0FF] px-4 py-2.5 text-xs text-[#4F46E5]">
          <span>{actionMsg}</span>
          <button onClick={() => setActionMsg('')} className="font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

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

      {activeSubTab === 'graph' && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <GitBranch className="h-4 w-4 text-[#635BFF]" />
                Customer Memory Graph ({graphData?.nodeCount ?? 0} nodes · {graphData?.edgeCount ?? 0} edges)
              </div>
              <p className="text-xs text-slate-500">
                Visual entity graph populated from real customer records, conversations, channels, and Hindsight memory units.
              </p>
            </div>
            <span className="rounded-full bg-[#EEF0FF] px-3 py-1 text-[11px] font-semibold text-[#4F46E5]">
              Bank: {graphData?.bankId || customer?.bankId}
            </span>
          </div>
          <CustomerMemoryGraphSvg graph={graphData} />
        </div>
      )}

      {activeSubTab === 'conflicts' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldAlert className="h-4 w-4 text-amber-600" />
              Preference Conflict Resolution & Diagnostics
            </div>
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500">Conflicts Found</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {memoryData?.diagnostics?.conflicts?.length ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500">Duplicate Units</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {memoryData?.diagnostics?.duplicatesCount ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500">Expired (&gt;{memoryData?.diagnostics?.expirationPolicyDays ?? 180}d)</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {memoryData?.diagnostics?.outdatedCount ?? 0}
                </div>
              </div>
            </div>

            {memoryData?.diagnostics?.conflicts?.length > 0 ? (
              <div className="space-y-2.5">
                {memoryData.diagnostics.conflicts.map((conf, idx) => (
                  <div key={idx} className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs">
                    <div className="font-bold text-amber-950">{conf.field} Conflict Resolved</div>
                    <div className="mt-1 text-amber-900">
                      Earlier: <span className="line-through">{conf.olderValue}</span> → Current:{' '}
                      <strong>{conf.resolvedValue}</strong>
                    </div>
                    <p className="mt-1 text-[11px] text-amber-800">{conf.explanation}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-800">
                No unresolved preference conflicts detected across {customer?.name}’s Hindsight memory units.
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <AlertTriangle className="h-4 w-4 text-rose-500" />
              Duplicates & Outdated Memory Audit
            </div>
            {(memoryData?.diagnostics?.duplicates?.length > 0 || memoryData?.diagnostics?.outdated?.length > 0) ? (
              <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                {memoryData.diagnostics.duplicates.map((d) => (
                  <div key={d.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 mr-1.5">
                      Duplicate
                    </span>
                    {d.text}
                  </div>
                ))}
                {memoryData.diagnostics.outdated.map((o) => (
                  <div key={o.id} className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-900">
                    <span className="rounded bg-rose-200 px-1.5 py-0.5 text-[10px] font-bold text-rose-900 mr-1.5">
                      Expired
                    </span>
                    {o.reason}: {o.text}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Zero duplicate or expired memory records flagged under current retention policy ({memoryData?.diagnostics?.expirationPolicyDays ?? 180} days).
              </p>
            )}
          </div>
        </div>
      )}

      {activeSubTab === 'memories' && (
      <div className="space-y-5">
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
          {editingUnit && (
            <form onSubmit={handleCorrectSubmit} className="mb-3 rounded-xl border border-indigo-200 bg-[#F5F6FF] p-3 space-y-2 text-xs">
              <div className="font-bold text-[#4F46E5]">Correct Memory Fact (Audit Logged)</div>
              <div className="text-[11px] text-slate-500 line-clamp-2">Original: {editingUnit.text}</div>
              <textarea
                rows={2}
                value={correctedText}
                onChange={(e) => setCorrectedText(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs focus:outline-none"
                placeholder="Enter corrected customer fact or preference..."
              />
              <div className="flex gap-2">
                <button type="submit" className="rounded-lg bg-[#635BFF] px-3 py-1 font-semibold text-white">
                  Save Correction
                </button>
                <button
                  type="button"
                  onClick={() => setEditingUnit(null)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-medium text-slate-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
          {hindsight?.connected ? (
            filteredUnits.length > 0 ? (
              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {filteredUnits.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                          {item.fact_type || item.type || 'memory'}
                        </span>
                        {item.importanceScore !== undefined && (
                          <span className="rounded bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-800">
                            Importance {item.importanceScore}
                          </span>
                        )}
                        {item.isDuplicate && (
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            Duplicate
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {formatTimestamp(item.created_at || item.mentioned_at)}
                      </span>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{item.text}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px]">
                      <button
                        onClick={() => handleFeedback(item, 'accurate')}
                        className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-white px-2 py-0.5 text-emerald-700 hover:bg-emerald-50"
                      >
                        <Check className="h-3 w-3" /> Accurate
                      </button>
                      <button
                        onClick={() => handleFeedback(item, 'outdated')}
                        className="rounded border border-amber-200 bg-white px-2 py-0.5 text-amber-700 hover:bg-amber-50"
                      >
                        Mark Outdated
                      </button>
                      <button
                        onClick={() => {
                          setEditingUnit(item);
                          setCorrectedText(item.text || '');
                        }}
                        className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-white px-2 py-0.5 text-indigo-700 hover:bg-indigo-50"
                      >
                        <Edit3 className="h-3 w-3" /> Correct
                      </button>
                      {item.document_id && (
                        <button
                          onClick={() => handleDeleteUnit(item)}
                          className="inline-flex items-center gap-1 rounded border border-rose-200 bg-white px-2 py-0.5 text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      )}
                    </div>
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
      )}
    </div>
  );
}
