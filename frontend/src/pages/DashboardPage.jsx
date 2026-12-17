import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  ChevronRight,
  Clock,
  Database,
  Gauge,
  Loader2,
  MessageSquare,
  RefreshCw,
  Smile,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { CustomerAvatar, formatTimestamp } from '../components/StatusBadge';
import { api } from '../services/api';

const CATEGORY_COLORS = [
  'bg-[#635BFF]',
  'bg-sky-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-violet-500',
];

const STATUS_STYLE = {
  open: 'bg-[#EEF0FF] text-[#4F46E5]',
  pending: 'bg-amber-50 text-amber-700',
  resolved: 'bg-emerald-50 text-emerald-700',
};

function ConversationVolumeChart({ dailyActivity }) {
  const [hoverIdx, setHoverIdx] = useState(
    dailyActivity.length > 0 ? dailyActivity.length - 1 : 0
  );

  const width = 560;
  const height = 210;
  const padX = 34;
  const padY = 20;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const maxVal = Math.max(
    ...dailyActivity.map((d) => Math.max(d.conversations || 0, d.messages || 0)),
    4
  );

  const coords = dailyActivity.map((d, i) => {
    const x =
      dailyActivity.length > 1
        ? padX + (i / (dailyActivity.length - 1)) * plotW
        : padX + plotW / 2;
    const yMsg = padY + plotH - ((d.messages || 0) / maxVal) * plotH;
    const yConv = padY + plotH - ((d.conversations || 0) / maxVal) * plotH;
    return { ...d, x, yMsg, yConv };
  });

  const msgPath = coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.yMsg}`).join(' ');
  const convPath = coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.yConv}`).join(' ');
  const hovered = coords[hoverIdx] || coords[coords.length - 1];

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${width} ${height + 24}`} className="w-full overflow-visible">
        {/* Horizontal Gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padY + plotH * (1 - t);
          const tick = Math.round(maxVal * t);
          return (
            <g key={t}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="#F1F5F9"
                strokeWidth="1"
              />
              <text x={4} y={y + 4} fontSize="10" fill="#94A3B8">
                {tick}
              </text>
            </g>
          );
        })}

        {/* Hover Vertical Line */}
        {hovered && (
          <line
            x1={hovered.x}
            y1={padY}
            x2={hovered.x}
            y2={padY + plotH}
            stroke="#CBD5E1"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        )}

        {/* Messages Line (Indigo) */}
        {coords.length > 1 && (
          <path
            d={msgPath}
            fill="none"
            stroke="#635BFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Conversations Line (Emerald) */}
        {coords.length > 1 && (
          <path
            d={convPath}
            fill="none"
            stroke="#10B981"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Data Points & X-axis labels */}
        {coords.map((p, i) => (
          <g
            key={p.date}
            className="cursor-pointer"
            onMouseEnter={() => setHoverIdx(i)}
            onClick={() => setHoverIdx(i)}
          >
            <rect
              x={p.x - 24}
              y={padY}
              width={48}
              height={plotH + 24}
              fill="transparent"
            />
            <circle
              cx={p.x}
              cy={p.yMsg}
              r={hoverIdx === i ? 5 : 3.5}
              fill="#FFFFFF"
              stroke="#635BFF"
              strokeWidth="2.2"
            />
            <circle
              cx={p.x}
              cy={p.yConv}
              r={hoverIdx === i ? 5 : 3.5}
              fill="#FFFFFF"
              stroke="#10B981"
              strokeWidth="2.2"
            />
            <text
              x={p.x}
              y={height + 16}
              textAnchor="middle"
              fontSize="10"
              fontWeight={hoverIdx === i ? '600' : '400'}
              fill={hoverIdx === i ? '#0F172A' : '#94A3B8'}
            >
              {p.label.split(',')[0]}
            </text>
          </g>
        ))}
      </svg>

      {/* Floating Tooltip */}
      {hovered && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2 text-xs">
          <span className="font-semibold text-slate-800">{hovered.label}</span>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="h-2 w-2 rounded-full bg-[#635BFF]" />
              Messages: <strong>{hovered.messages}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Conversations: <strong>{hovered.conversations}</strong>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage({
  analytics,
  customers,
  conversations,
  activityLogs,
  health,
  backendOnline,
  loading,
  error,
  onRetry,
  onNavigate,
  onContinueConversation,
}) {
  const [aiSlideIdx, setAiSlideIdx] = useState(0);
  const [runningMemCheck, setRunningMemCheck] = useState(false);

  const handleRunMemoryCheck = async () => {
    if (runningMemCheck) return;
    setRunningMemCheck(true);
    try {
      const targetId = customers[0]?.id || 'CUST001';
      await api.testRecall(targetId, 'Check active order preferences and open issues');
      if (onRetry) await onRetry();
    } finally {
      setRunningMemCheck(false);
    }
  };

  const customerNameById = useMemo(
    () => Object.fromEntries(customers.map((c) => [c.id, c.name])),
    [customers]
  );

  if (loading && !analytics) {
    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
        <Loader2 className="h-8 w-8 animate-spin text-[#635BFF] mb-3" />
        <div className="text-sm font-semibold text-slate-800">
          Loading RecallDesk AI Operations Dashboard...
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Verifying Support Service, AI Engine, and Memory connectivity and fetching live metrics.
        </p>
      </div>
    );
  }

  if (error && !analytics) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center shadow-sm">
        <AlertTriangle className="mx-auto h-8 w-8 text-rose-600 mb-2" />
        <div className="text-sm font-bold text-rose-900">Unable to load dashboard data</div>
        <p className="mt-1 text-xs text-rose-700">{error}</p>
        <button
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry Connection
        </button>
      </div>
    );
  }

  const s = analytics?.summary || {};
  const hindsightSummary = analytics?.hindsightStatusSummary || {};
  const memoryTimeline = analytics?.memoryTimeline || [];
  const latestTrace = analytics?.latestTrace || null;
  const complaints = analytics?.commonComplaints || [];
  const dailyActivity = analytics?.dailyActivity || [];
  const sentiment = analytics?.sentimentDistribution || { Positive: 0, Neutral: 0, Negative: 0 };

  const openCount = s.openConversations ?? 0;
  const pendingCount = s.pendingConversations ?? 0;
  const resolvedCount = s.resolvedConversations ?? 0;
  const totalConversations = openCount + pendingCount + resolvedCount;

  const successfulRetains = s.successfulRetains ?? 0;
  const failedRetains = s.failedRetains ?? 0;
  const successfulRecalls = s.successfulRecalls ?? 0;
  const failedRecalls = s.failedRecalls ?? 0;
  const attemptedMemoryOps = s.attemptedMemoryOps ?? 0;

  const hindsightConnected = Boolean(backendOnline && health?.hindsight?.connected);
  const groqConnected = Boolean(backendOnline && health?.groq?.connected);

  const aiFeedItems = (activityLogs || []).slice(0, 4);
  const activeAiSlide = aiFeedItems[aiSlideIdx] || aiFeedItems[0] || null;

  const maxCategoryCount = Math.max(...complaints.map((c) => c.count), 1);

  const memoryRatePct =
    s.memorySuccessRate !== null && s.memorySuccessRate !== undefined ? s.memorySuccessRate : null;
  const ringCircumference = 2 * Math.PI * 36;
  const ringDashOffset =
    memoryRatePct !== null
      ? ringCircumference * (1 - Math.max(0, Math.min(100, memoryRatePct)) / 100)
      : ringCircumference;

  return (
    <div className="space-y-5">
      {/* Row 1: 4 Relay-Style KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Open & Pending Conversations */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Open conversations</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EEF0FF] text-[#635BFF]">
              <MessageSquare className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {openCount}
          </div>
          <div className="mt-2.5 flex items-center gap-2 text-[11px]">
            <span className="rounded-full bg-[#EEF0FF] px-2 py-0.5 font-semibold text-[#4F46E5]">
              {pendingCount} pending
            </span>
            <span className="text-slate-400">of {totalConversations} total</span>
          </div>
        </div>

        {/* Card 2: Memory Operations */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Memories recalled</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EEF0FF] text-[#635BFF]">
              <BrainCircuit className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {successfulRecalls}
          </div>
          <div className="mt-2.5 flex items-center gap-2 text-[11px]">
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
              {successfulRetains} retained
            </span>
            <span className="text-slate-400">
              {failedRetains + failedRecalls} failed
            </span>
          </div>
        </div>

        {/* Card 3: Resolved & Customers */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Resolved conversations</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {resolvedCount}
          </div>
          <div className="mt-2.5 flex items-center gap-2 text-[11px]">
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
              {s.totalCustomers ?? customers.length} customers
            </span>
            <span className="text-slate-400">{s.returningCustomers ?? 0} returning</span>
          </div>
        </div>

        {/* Card 4: Average AI Latency Breakdown */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Avg. AI latency</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EEF0FF] text-[#635BFF]">
              <Gauge className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {s.averageGroqGenerationMs !== null && s.averageGroqGenerationMs !== undefined
              ? `${s.averageGroqGenerationMs}ms`
              : '—'}
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Recall: <strong>{s.averageHindsightRecallMs ?? '—'}</strong>
            {s.averageHindsightRecallMs !== null && s.averageHindsightRecallMs !== undefined ? 'ms' : ''} ·{' '}
            Retain: <strong>{s.averageHindsightRetainMs ?? '—'}</strong>
            {s.averageHindsightRetainMs !== null && s.averageHindsightRetainMs !== undefined ? 'ms' : ''} ·{' '}
            Turn: <strong>{s.averageAgentProcessingMs ?? '—'}</strong>
            {s.averageAgentProcessingMs !== null && s.averageAgentProcessingMs !== undefined ? 'ms' : ''}
          </div>
        </div>
      </div>

      {/* Row 2: Conversation Volume Chart + AI Activity & Tickets by Category */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Conversation Volume Chart */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Conversation Volume</h3>
              <p className="text-xs text-slate-500">
                Messages vs active threads over the last 7 days.
              </p>
            </div>
            <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600">
              Last 7 days
            </span>
          </div>

          <ConversationVolumeChart dailyActivity={dailyActivity} />
        </div>

        {/* Right Column: AI Activity Gradient Card + Tickets by Category */}
        <div className="space-y-5 lg:col-span-5">
          {/* Vibrant AI Activity Card (Relay Style) */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#5B52F0] via-[#7A72FF] to-[#A59FFF] p-5 text-white shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Sparkles className="h-4 w-4" />
                <span>AI Activity</span>
              </div>
              <button
                onClick={() => onNavigate('activity')}
                className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-slate-800 shadow-sm hover:bg-slate-50 transition"
              >
                View all <ChevronRight className="h-3 w-3" />
              </button>
            </div>

            {activeAiSlide ? (
              <div className="rounded-xl bg-white/95 p-3.5 text-slate-900 shadow-sm flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#635BFF] to-violet-500 text-white">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-slate-900">
                    {activeAiSlide.operation || activeAiSlide.type} · {activeAiSlide.customerName}
                  </div>
                  <div className="truncate text-[11px] text-slate-500">{activeAiSlide.detail}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {formatTimestamp(activeAiSlide.timestamp)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-white/90 p-3.5 text-xs text-slate-600">
                Send a message in Support Inbox to view live AI memory events here.
              </div>
            )}

            {aiFeedItems.length > 1 && (
              <div className="mt-3 flex justify-center gap-1.5">
                {aiFeedItems.map((it, idx) => (
                  <button
                    key={it.id}
                    onClick={() => setAiSlideIdx(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === aiSlideIdx ? 'w-4 bg-white' : 'w-1.5 bg-white/50'
                    }`}
                    aria-label={`Activity slide ${idx + 1}`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Tickets by Category */}
          <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <div className="mb-3">
              <h3 className="text-sm font-bold text-slate-900">Tickets by category</h3>
              <p className="text-xs text-slate-500">Distribution of support issues</p>
            </div>
            <div className="space-y-3">
              {complaints.map((c, idx) => (
                <div key={c.category} className="grid grid-cols-12 items-center gap-2 text-xs">
                  <span className="col-span-4 truncate text-slate-600 font-medium">
                    {c.category}
                  </span>
                  <div className="col-span-6 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        CATEGORY_COLORS[idx % CATEGORY_COLORS.length]
                      }`}
                      style={{ width: `${Math.round((c.count / maxCategoryCount) * 100)}%` }}
                    />
                  </div>
                  <span className="col-span-2 text-right font-semibold text-slate-800">
                    {c.count}
                  </span>
                </div>
              ))}
              {complaints.length === 0 && (
                <p className="text-xs text-slate-400">No support tickets categorized yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Recent Conversations Table + Memory Success & Sentiment Ring */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Recent Conversations Table */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Recent Conversations</h3>
              <p className="text-xs text-slate-500">Latest customer support threads</p>
            </div>
            <button
              onClick={() => onNavigate('history')}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              View all <ChevronRight className="h-3 w-3" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-400">
                  <th className="pb-2.5 pr-3">Customer</th>
                  <th className="pb-2.5 pr-3">Subject</th>
                  <th className="pb-2.5 pr-3">Category</th>
                  <th className="pb-2.5 pr-3">Status</th>
                  <th className="pb-2.5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {conversations.slice(0, 5).map((conv) => {
                  const custName = customerNameById[conv.customerId] || conv.customerId;
                  return (
                    <tr
                      key={conv.id}
                      onClick={() => onContinueConversation(conv.customerId, conv.id)}
                      className="cursor-pointer hover:bg-slate-50/80 transition"
                    >
                      <td className="py-3 pr-3 font-semibold text-slate-800 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <CustomerAvatar name={custName} id={conv.customerId} size="sm" />
                          <span>{custName}</span>
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-slate-600 max-w-[180px] truncate">
                        {conv.title}
                      </td>
                      <td className="py-3 pr-3 text-slate-500 whitespace-nowrap">
                        {conv.issueCategory || 'General'}
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold capitalize ${
                            STATUS_STYLE[conv.status] || STATUS_STYLE.open
                          }`}
                        >
                          {conv.status}
                        </span>
                      </td>
                      <td className="py-3 text-right text-slate-400 whitespace-nowrap">
                        {formatTimestamp(conv.updatedAt)}
                      </td>
                    </tr>
                  );
                })}
                {conversations.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                      No conversations yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Memory Success Rate Donut + Sentiment Breakdown */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-5">
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Memory & Sentiment Health</h3>
              <p className="text-xs text-slate-500">
                Actual memory operation rate &amp; conversation sentiment
              </p>
            </div>
            {attemptedMemoryOps === 0 && (
              <button
                onClick={handleRunMemoryCheck}
                disabled={runningMemCheck}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-[#EEF0FF] px-2.5 py-1 text-[11px] font-semibold text-[#4F46E5] hover:bg-indigo-100 disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${runningMemCheck ? 'animate-spin' : ''}`} />
                {runningMemCheck ? 'Checking...' : 'Run Check'}
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 88 88">
                <circle
                  cx="44"
                  cy="44"
                  r="36"
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="8"
                />
                <circle
                  cx="44"
                  cy="44"
                  r="36"
                  fill="none"
                  stroke={
                    failedRetains + failedRecalls > 0
                      ? '#F59E0B'
                      : memoryRatePct !== null
                      ? '#10B981'
                      : '#CBD5E1'
                  }
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                />
              </svg>
              <div className="absolute text-center">
                <div className="text-lg font-bold text-slate-900">
                  {memoryRatePct !== null ? `${memoryRatePct}%` : 'N/A'}
                </div>
                <div className="text-[9px] font-medium text-slate-400">
                  {attemptedMemoryOps} ops
                </div>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5 text-xs">
              {[
                ['Positive sentiment', sentiment.Positive ?? 0, 'text-emerald-600'],
                ['Neutral sentiment', sentiment.Neutral ?? 0, 'text-amber-500'],
                ['Negative sentiment', sentiment.Negative ?? 0, 'text-rose-500'],
              ].map(([label, val, color]) => (
                <div key={label} className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-slate-600">
                    <Smile className={`h-4 w-4 ${color}`} />
                    {label}
                  </span>
                  <span className="font-bold text-slate-900">{val}</span>
                </div>
              ))}
              <div className="pt-2 border-t border-slate-100 flex justify-between text-[11px] text-slate-500">
                <span>Retain OK: {successfulRetains}</span>
                <span>Recall OK: {successfulRecalls}</span>
                <span>Failed: {failedRetains + failedRecalls}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 4: Hindsight Status + Agent Execution Trace + Customer Memory Timeline */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Hindsight Memory Status & Latest 8-Step Trace */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#635BFF]" />
              <h3 className="text-sm font-bold text-slate-900">
                Persistent Memory &amp; Execution Trace
              </h3>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                hindsightConnected && groqConnected
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              {hindsightConnected ? 'Memory Active' : 'Memory Error'}
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
              <div className="text-[10px] font-semibold uppercase text-slate-400">
                Last Memory Saved
              </div>
              {hindsightSummary.lastSuccessfulRetain ? (
                <div className="mt-1 text-slate-700">
                  <strong>{hindsightSummary.lastSuccessfulRetain.customerName}</strong> ·{' '}
                  {hindsightSummary.lastSuccessfulRetain.durationMs}ms (
                  {formatTimestamp(hindsightSummary.lastSuccessfulRetain.timestamp)})
                </div>
              ) : (
                <div className="mt-1 text-slate-400">None yet</div>
              )}
            </div>

            <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
              <div className="text-[10px] font-semibold uppercase text-slate-400">
                Last Memory Recalled
              </div>
              {hindsightSummary.lastSuccessfulRecall ? (
                <div className="mt-1 text-slate-700">
                  <strong>{hindsightSummary.lastSuccessfulRecall.customerName}</strong> ·{' '}
                  {hindsightSummary.lastSuccessfulRecall.durationMs}ms (
                  {formatTimestamp(hindsightSummary.lastSuccessfulRecall.timestamp)})
                </div>
              ) : (
                <div className="mt-1 text-slate-400">None yet</div>
              )}
            </div>
          </div>

          {hindsightSummary.recentErrors?.length > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <strong>Recent Memory Alert:</strong> {hindsightSummary.recentErrors[0].detail}
            </div>
          )}

          {latestTrace ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>Execution Trace ({latestTrace.customerName})</span>
                <span>Total: {latestTrace.totalDurationMs}ms</span>
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {latestTrace.steps.map((st, idx) => (
                  <div
                    key={`${st.step}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate text-slate-800 font-medium">
                      {st.status === 'completed' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      ) : st.status === 'failed' ? (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      )}
                      <span className="truncate">
                        {st.step.replace(/Hindsight /gi, 'Memory ').replace(/Groq /gi, 'AI ')}
                      </span>
                    </span>
                    {st.durationMs !== undefined && (
                      <span className="text-[10px] text-slate-400 shrink-0">{st.durationMs}ms</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              No execution traces yet. Send a message in Support Inbox to view the 8-step trace.
            </p>
          )}
        </div>

        {/* Customer Memory Timeline */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-6">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Customer Memory Timeline</h3>
              <p className="text-xs text-slate-500">
                Recent memory storage, retrieval, and preference updates
              </p>
            </div>
            <button
              onClick={() => onNavigate('memory')}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              Memory Center <ChevronRight className="h-3 w-3" />
            </button>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {memoryTimeline.map((evt) => (
              <div
                key={evt.id}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-bold text-slate-900 truncate">
                      {evt.customerName} ({evt.customerId})
                    </span>
                    <span className="rounded bg-[#EEF0FF] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#4F46E5]">
                      {evt.action} · {evt.category || 'General'}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {formatTimestamp(evt.timestamp)}
                  </span>
                </div>
                <p className="mt-1 text-slate-600 line-clamp-2">{evt.summary}</p>
              </div>
            ))}
            {memoryTimeline.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-400">
                No memory storage, retrieval, or update events recorded yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
