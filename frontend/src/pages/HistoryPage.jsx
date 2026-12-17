import React, { useMemo, useState } from 'react';
import { ArrowUpRight, BrainCircuit, Clock, Download, RotateCcw, Search } from 'lucide-react';
import { CustomerAvatar, formatTimestamp } from '../components/StatusBadge';
import { api } from '../services/api';
import { downloadConversationTranscript } from '../utils/exportTranscript';

export default function HistoryPage({
  customers,
  conversations,
  onContinueConversation,
  onDataUpdated,
}) {
  const [customerFilter, setCustomerFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const customerMap = useMemo(() => {
    const map = {};
    for (const c of customers) map[c.id] = c;
    return map;
  }, [customers]);

  const conversationCountByCustomer = useMemo(() => {
    const counts = {};
    for (const conv of conversations) {
      counts[conv.customerId] = (counts[conv.customerId] || 0) + 1;
    }
    return counts;
  }, [conversations]);

  const filtered = useMemo(() => {
    return conversations.filter((conv) => {
      if (customerFilter !== 'all' && conv.customerId !== customerFilter) return false;
      if (statusFilter === 'escalation' && !conv.escalationRecommended && !conv.humanTakeover) {
        return false;
      }
      if (statusFilter !== 'all' && statusFilter !== 'escalation' && conv.status !== statusFilter) {
        return false;
      }
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      const custName = customerMap[conv.customerId]?.name?.toLowerCase() || '';
      const hasText = conv.messages?.some((m) => m.content.toLowerCase().includes(q));
      return (
        conv.title.toLowerCase().includes(q) ||
        custName.includes(q) ||
        (conv.issueCategory || '').toLowerCase().includes(q) ||
        hasText
      );
    });
  }, [conversations, customerFilter, statusFilter, query, customerMap]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Conversation History</h2>
          <p className="text-xs text-slate-500">
            Filter by customer or status, inspect memories used per reply, and resume conversations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search threads or messages..."
              className="rounded-xl border border-slate-200 bg-white pl-8 pr-3.5 py-2 text-xs shadow-sm focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium shadow-sm focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="pending">Pending</option>
            <option value="resolved">Resolved</option>
            <option value="escalation">Escalation Queue</option>
          </select>

          <select
            value={customerFilter}
            onChange={(e) => setCustomerFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium shadow-sm focus:outline-none"
          >
            <option value="all">All Customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-4">
        {filtered.map((conv) => {
          const cust = customerMap[conv.customerId];
          const isReturning = (conversationCountByCustomer[conv.customerId] || 0) > 1;
          return (
            <div
              key={conv.id}
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-3.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                <div className="flex items-center gap-3">
                  <CustomerAvatar name={cust?.name || conv.customerId} id={conv.customerId} />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{conv.title}</span>
                      {conv.issueCategory && (
                        <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                          {conv.issueCategory}
                        </span>
                      )}
                      {isReturning && (
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Returning Customer
                        </span>
                      )}
                      {conv.recurringComplaint && (
                        <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
                          Recurring Issue
                        </span>
                      )}
                      {conv.frustrationDetected && (
                        <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[10px] font-semibold text-rose-700">
                          Frustration: {conv.frustrationLevel || 'Moderate'}
                        </span>
                      )}
                      {conv.channel && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          {conv.channel}
                        </span>
                      )}
                      {conv.slaDeadlineAt && conv.status !== 'resolved' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                          <Clock className="h-3 w-3" />
                          SLA: {formatTimestamp(conv.slaDeadlineAt)}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                          conv.status === 'resolved'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : conv.status === 'pending'
                            ? 'bg-sky-50 text-sky-700 border border-sky-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {conv.status}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      <strong>{cust?.name || conv.customerId}</strong> ({conv.customerId}) · Started{' '}
                      {formatTimestamp(conv.createdAt)} · Updated {formatTimestamp(conv.updatedAt)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {conv.status === 'resolved' && (
                    <button
                      onClick={async () => {
                        await api.reopenConversation(conv.id);
                        if (onDataUpdated) await onDataUpdated();
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reopen
                    </button>
                  )}
                  <button
                    onClick={() => downloadConversationTranscript(conv, cust)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export
                  </button>
                  <button
                    onClick={() => onContinueConversation(conv.customerId, conv.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-indigo-50 border border-indigo-100 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition"
                  >
                    Continue Conversation
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {conv.summary && (
                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2 text-xs text-slate-600">
                  <strong className="text-slate-800">Auto Summary:</strong> {conv.summary}
                </div>
              )}

              {conv.reportedIssues?.length > 0 && (
                <div className="text-xs text-slate-600">
                  <strong className="text-slate-800">Reported Issues:</strong>{' '}
                  {conv.reportedIssues.join(' · ')}
                </div>
              )}

              <div className="space-y-2">
                {(conv.messages || []).map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl p-3.5 text-xs ${
                      m.role === 'user'
                        ? 'bg-slate-50 border border-slate-200 text-slate-800'
                        : 'bg-indigo-50/40 border border-indigo-100 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1 text-[10px] font-semibold uppercase text-slate-500">
                      <span>{m.role === 'user' ? cust?.name || 'Customer' : 'RecallDesk AI'}</span>
                      <span className="flex items-center gap-2">
                        {m.recalledMemories?.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-violet-700">
                            <BrainCircuit className="h-3 w-3" />
                            {m.recalledMemories.length} memory item(s) used
                          </span>
                        )}
                        <span>{formatTimestamp(m.timestamp)}</span>
                      </span>
                    </div>
                    <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                    {m.recalledMemories?.length > 0 && (
                      <div className="mt-2 rounded-lg bg-white/80 border border-violet-100 p-2 text-[11px] text-slate-600">
                        <strong className="text-violet-800">Memories used:</strong>{' '}
                        {m.recalledMemories.map((mem) => mem.text).join(' | ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
            No conversations match your filter yet.
          </div>
        )}
      </div>
    </div>
  );
}
