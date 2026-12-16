import React from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  Calendar,
  CheckCircle2,
  Database,
  Gauge,
  MessageSquare,
  Repeat,
  ShieldCheck,
  Users,
} from 'lucide-react';

export default function AnalyticsPage({ analytics }) {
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
      <div>
        <h2 className="text-xl font-bold text-slate-900">Support Analytics</h2>
        <p className="text-xs text-slate-500">
          Real-time operational metrics calculated from live conversations, complaints, Groq inference, and Hindsight memory logs.
        </p>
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
                    : '—'}
                  <br />
                  Groq:{' '}
                  {s.groqSuccessRate !== null && s.groqSuccessRate !== undefined
                    ? `${s.groqSuccessRate}%`
                    : '—'}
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
  );
}
