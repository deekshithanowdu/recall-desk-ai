import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  BrainCircuit,
  Calendar,
  CheckCircle2,
  Database,
  Gauge,
  MessageSquare,
  Repeat,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { api } from '../services/api';
import { formatTimestamp } from '../components/StatusBadge';

const PRESET_QUESTIONS = [
  'What are the most common customer complaints this week?',
  'Which customers have unresolved issues?',
  'What problems are repeatedly reported?',
  'What improvements should our business prioritize?',
];

export default function AnalyticsPage({ analytics }) {
  const [subTab, setSubTab] = useState('metrics');
  const [proactive, setProactive] = useState(null);
  const [question, setQuestion] = useState(PRESET_QUESTIONS[0]);
  const [asking, setAsking] = useState(false);
  const [insightsHistory, setInsightsHistory] = useState([]);

  useEffect(() => {
    api
      .getProactiveInsights()
      .then((res) => {
        setProactive(res);
        setInsightsHistory(res.businessInsightsHistory || []);
      })
      .catch(() => {});
  }, [analytics?.summary?.totalConversations]);

  const handleAskInsights = async (qOverride) => {
    const q = (qOverride ?? question).trim();
    if (!q || asking) return;
    setAsking(true);
    try {
      const res = await api.askBusinessInsights({ question: q });
      setInsightsHistory((prev) => [res, ...prev.slice(0, 9)]);
    } finally {
      setAsking(false);
    }
  };

  const s = analytics?.summary || {};
  const complaints = analytics?.commonComplaints || [];
  const sentiment = analytics?.sentimentDistribution || { Positive: 0, Neutral: 0, Negative: 0 };
  const dailyActivity = analytics?.dailyActivity || [];
  const breakdown = analytics?.customerBreakdown || [];

  const maxComplaint = Math.max(...complaints.map((c) => c.count), 1);
  const maxDaily = Math.max(...dailyActivity.map((d) => Math.max(d.conversations, d.messages)), 1);
  const weeklyConversations = dailyActivity.reduce((sum, d) => sum + d.conversations, 0);
  const totalSentiment = Math.max(sentiment.Positive + sentiment.Neutral + sentiment.Negative, 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Support Analytics &amp; Business Insights</h2>
          <p className="text-xs text-slate-500">
            Real-time operational metrics, SLA compliance, token usage, proactive alerts, and executive Business Insights Agent.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold shadow-sm">
          <button
            onClick={() => setSubTab('metrics')}
            className={`rounded-lg px-3 py-1.5 transition ${
              subTab === 'metrics' ? 'bg-[#635BFF] text-white shadow-sm' : 'text-slate-600'
            }`}
          >
            Performance &amp; SLA Metrics
          </button>
          <button
            onClick={() => setSubTab('insights')}
            className={`rounded-lg px-3 py-1.5 transition ${
              subTab === 'insights' ? 'bg-[#635BFF] text-white shadow-sm' : 'text-slate-600'
            }`}
          >
            Business Insights Agent
          </button>
        </div>
      </div>

      {subTab === 'insights' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Sparkles className="h-4 w-4 text-[#635BFF]" />
              Ask the Business Insights Agent
            </div>
            <div className="flex gap-2">
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAskInsights()}
                placeholder="Ask about complaint spikes, unresolved issues, churn risks..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:bg-white focus:outline-none"
              />
              <button
                onClick={() => handleAskInsights()}
                disabled={asking || !question.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#635BFF] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#5249F5] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {asking ? 'Analyzing...' : 'Analyze Data'}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => {
                    setQuestion(q);
                    handleAskInsights(q);
                  }}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600 hover:border-[#635BFF] hover:text-[#4F46E5]"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {insightsHistory.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#4F46E5] flex items-center gap-1.5">
                    <Bot className="h-4 w-4" />
                    {item.question}
                  </span>
                  <span className="text-slate-400">
                    {item.durationMs}ms · {formatTimestamp(item.timestamp)}
                  </span>
                </div>
                <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {item.answer}
                </div>
              </div>
            ))}
            {insightsHistory.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
                Select a preset question or ask your own to analyze live customer support data.
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'metrics' && (
      <div className="space-y-6">
      {proactive?.alerts?.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {proactive.alerts.map((al, i) => (
            <div key={i} className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-amber-950">
                <AlertTriangle className="h-4 w-4 text-amber-700" />
                Proactive Alert: {al.title}
              </div>
              <p className="mt-1 text-amber-900">{al.detail}</p>
            </div>
          ))}
        </div>
      )}

      {/* Operational KPI Strip: SLA, FCR, First Response, Tokens */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="text-slate-500 font-semibold uppercase text-[10px]">SLA Compliance</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {s.slaComplianceRate !== null && s.slaComplianceRate !== undefined ? `${s.slaComplianceRate}%` : 'N/A'}
          </div>
          <div className="text-[11px] text-slate-500">{s.slaBreachedCount ?? 0} overdue thread(s)</div>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="text-slate-500 font-semibold uppercase text-[10px]">First Contact Resolution</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {s.firstContactResolutionRate !== null && s.firstContactResolutionRate !== undefined
              ? `${s.firstContactResolutionRate}%`
              : 'N/A'}
          </div>
          <div className="text-[11px] text-slate-500">
            Ticket Rate: {s.ticketResolutionRate ?? 0}%
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="text-slate-500 font-semibold uppercase text-[10px]">First Response / Resolution</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {s.firstResponseTimeMs ? `${s.firstResponseTimeMs}ms` : 'N/A'}
          </div>
          <div className="text-[11px] text-slate-500">
            Avg Resolution: {s.avgResolutionMinutes ? `${s.avgResolutionMinutes} min` : 'N/A'}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="text-slate-500 font-semibold uppercase text-[10px]">Groq Token Consumption</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {(s.tokenUsage?.totalTokens ?? 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500">
            {s.tokenUsage?.requests ?? 0} metered completions
          </div>
        </div>
      </div>

      {/* Top Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Active Customers',
            value: s.totalCustomers ?? 0,
            sub: `${s.newCustomers ?? 0} new (7d) · ${s.returningCustomers ?? 0} returning`,
            icon: Users,
          },
          {
            label: 'Total Conversations',
            value: s.totalConversations ?? 0,
            sub: `${s.monthlyConversations ?? 0} in last 30 days`,
            icon: MessageSquare,
          },
          {
            label: 'Memory Failures',
            value: (s.failedRetains ?? 0) + (s.failedRecalls ?? 0),
            sub: `${s.failedRetains ?? 0} retain · ${s.failedRecalls ?? 0} recall failed`,
            icon: AlertTriangle,
          },
          {
            label: 'Groq / Agent Latency',
            value:
              s.averageGroqGenerationMs !== null && s.averageGroqGenerationMs !== undefined
                ? `${s.averageGroqGenerationMs}ms`
                : '—',
            sub:
              s.averageAgentProcessingMs !== null && s.averageAgentProcessingMs !== undefined
                ? `Complete turn: ${s.averageAgentProcessingMs}ms`
                : null,
            icon: Gauge,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                <span>{item.label}</span>
                <Icon className="h-4 w-4 text-indigo-600" />
              </div>
              <div className="mt-2.5 text-3xl font-bold text-slate-900">{item.value}</div>
              {item.sub && <div className="mt-1 text-xs text-slate-500">{item.sub}</div>}
            </div>
          );
        })}
      </div>

      {/* Daily & Weekly Activity + Common Issues */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm lg:col-span-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-indigo-600" />
              Daily & Weekly Conversation Activity
            </h3>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
              {weeklyConversations} this week
            </span>
          </div>

          <div className="space-y-3">
            {dailyActivity.map((day) => (
              <div key={day.date} className="space-y-1">
                <div className="flex justify-between text-xs text-slate-600">
                  <span className="font-medium">{day.label}</span>
                  <span>
                    <strong>{day.conversations}</strong> threads · {day.messages} msgs
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all"
                    style={{ width: `${Math.round((day.messages / maxDaily) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm lg:col-span-6 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-3">Common Customer Issues</h3>
            <div className="space-y-3">
              {complaints.map((c) => (
                <div key={c.category}>
                  <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                    <span>{c.category}</span>
                    <span className="font-bold text-slate-900">{c.count}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-violet-600 transition-all"
                      style={{ width: `${Math.round((c.count / maxComplaint) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
              {complaints.length === 0 && (
                <p className="text-xs text-slate-500">No complaints recorded yet.</p>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              Service &amp; Memory Reliability
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Resolved / Open
                </div>
                <div className="mt-1 text-lg font-bold text-emerald-950">
                  {s.resolvedIssues ?? 0} / {s.unresolvedIssues ?? 0}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-emerald-700">
                  Resolution Rate:{' '}
                  {s.issueResolutionRate !== null && s.issueResolutionRate !== undefined
                    ? `${s.issueResolutionRate}%`
                    : 'N/A'}
                </div>
              </div>

              <div className="rounded-xl border border-violet-200 bg-violet-50/70 p-3.5">
                <div className="flex items-center gap-1 text-[11px] font-semibold text-violet-800">
                  <Database className="h-3.5 w-3.5" /> Retain / Recall
                </div>
                <div className="mt-1 text-lg font-bold text-violet-950">
                  {s.totalMemoriesRetained ?? 0} / {s.totalMemoryRecalls ?? 0}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                  <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" /> Success Rates
                </div>
                <div className="mt-1 text-xs font-bold text-slate-900">
                  Memory:{' '}
                  {s.memorySuccessRate !== null && s.memorySuccessRate !== undefined
                    ? `${s.memorySuccessRate}%`
                    : 'N/A'}
                  <br />
                  Groq:{' '}
                  {s.groqSuccessRate !== null && s.groqSuccessRate !== undefined
                    ? `${s.groqSuccessRate}%`
                    : 'N/A'}
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-800 mb-2">
                Customer Sentiment Distribution
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {[
                  ['Positive', sentiment.Positive, 'bg-emerald-50 text-emerald-800 border-emerald-200'],
                  ['Neutral', sentiment.Neutral, 'bg-slate-50 text-slate-700 border-slate-200'],
                  ['Negative', sentiment.Negative, 'bg-rose-50 text-rose-800 border-rose-200'],
                ].map(([label, count, cls]) => (
                  <div key={label} className={`rounded-xl border p-2.5 ${cls}`}>
                    <div className="text-[10px] font-semibold uppercase">{label}</div>
                    <div className="mt-0.5 text-sm font-bold">
                      {count} ({Math.round((count / totalSentiment) * 100)}%)
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {s.totalErrors > 0 && (
              <div className="mt-3 flex items-center gap-1.5 text-xs text-rose-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                {s.totalErrors} failed operation(s) recorded in System Logs.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Customer Breakdown Table */}
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4 text-sm font-bold text-slate-900">
          Customer Support Breakdown
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3">Customer</th>
                <th className="px-6 py-3">Threads</th>
                <th className="px-6 py-3">Open Issues</th>
                <th className="px-6 py-3">Resolved</th>
                <th className="px-6 py-3">Preferred Channel</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {breakdown.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3.5 font-semibold text-slate-900">
                    {row.name} <span className="text-slate-400 font-normal">({row.id})</span>
                  </td>
                  <td className="px-6 py-3.5">{row.conversations}</td>
                  <td className="px-6 py-3.5">{row.openIssues}</td>
                  <td className="px-6 py-3.5">{row.resolvedIssues}</td>
                  <td className="px-6 py-3.5">{row.preferredChannel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      </div>
      )}
    </div>
  );
}
