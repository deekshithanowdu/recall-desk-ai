import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  BrainCircuit,
  CheckCircle2,
  Clock,
  GitCompare,
  History,
  Play,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { formatTimestamp } from '../components/StatusBadge';

const PRESET_PROMPTS = [
  'My order is delayed again.',
  'Can you remember my previous issue?',
  'What is my preferred communication method?',
  'Any update on my ticket? Keep it brief.',
];

function QualityEvaluationPanel({ evalData }) {
  if (!evalData) return null;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-[#635BFF]" />
          AI Quality Evaluator ({evalData.overallScore}/100)
        </div>
        <span className="rounded-full bg-[#EEF0FF] px-2.5 py-0.5 text-[10px] font-semibold text-[#4F46E5]">
          {evalData.disclaimer || 'AI-generated assessment — not guaranteed factual accuracy'}
        </span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-6 text-xs">
        {[
          ['Relevance', evalData.relevanceScore],
          ['Context Accuracy', evalData.contextAccuracyScore],
          ['Memory Use', evalData.memoryUtilizationScore],
          ['Personalization', evalData.personalizationScore],
          ['Helpfulness', evalData.helpfulnessScore],
        ].map(([label, val]) => (
          <div key={label} className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
            <div className="text-[10px] text-slate-500">{label}</div>
            <div className="mt-0.5 text-sm font-bold text-slate-900">{val}/100</div>
          </div>
        ))}
        <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
          <div className="text-[10px] text-slate-500">Hallucination Risk</div>
          <div
            className={`mt-0.5 text-sm font-bold ${
              evalData.hallucinationRisk === 'Low'
                ? 'text-emerald-700'
                : evalData.hallucinationRisk === 'High'
                ? 'text-rose-700'
                : 'text-amber-700'
            }`}
          >
            {evalData.hallucinationRisk} · {evalData.preferenceConsistency}
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-600">{evalData.explanation}</p>

      {evalData.detectedProblems?.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-800">
          <div className="font-bold mb-1">Detected Problems:</div>
          <ul className="list-disc list-inside space-y-0.5">
            {evalData.detectedProblems.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      {evalData.suggestedImprovements?.length > 0 && (
        <div className="rounded-xl border border-indigo-100 bg-[#F5F6FF] p-3 text-xs text-indigo-900">
          <div className="font-bold mb-1">Suggested Improvements:</div>
          <ul className="list-disc list-inside space-y-0.5">
            {evalData.suggestedImprovements.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function ComparisonPage({ customers, onDataUpdated }) {
  const [subTab, setSubTab] = useState('benchmark');
  const [customerId, setCustomerId] = useState(customers[0]?.id || 'CUST001');
  const [message, setMessage] = useState('My order is delayed again.');
  const [model, setModel] = useState('openai/gpt-oss-120b');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  const [scenarios, setScenarios] = useState([]);
  const [simHistory, setSimHistory] = useState([]);
  const [selectedScenarioId, setSelectedScenarioId] = useState('returning_customer');
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);

  useEffect(() => {
    api.getBenchmarks().then((res) => setHistory(res.benchmarks || [])).catch(() => {});
    api
      .getSimulatorScenarios()
      .then((res) => {
        setScenarios(res.scenarios || []);
        setSimHistory(res.history || []);
      })
      .catch(() => {});
  }, []);

  const runComparison = async (promptOverride) => {
    const query = (promptOverride ?? message).trim();
    if (!query || loading) return;
    setLoading(true);
    setError('');
    try {
      const data = await api.compareResponses({
        customerId,
        message: query,
        model,
      });
      setResult(data);
      const bmkRes = await api.getBenchmarks().catch(() => null);
      if (bmkRes?.benchmarks) setHistory(bmkRes.benchmarks);
      await onDataUpdated();
    } catch (err) {
      setError(err.message || 'Benchmark failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRunSimulator = async () => {
    if (simLoading) return;
    setSimLoading(true);
    setError('');
    try {
      const res = await api.runSimulator({
        customerId,
        scenarioId: selectedScenarioId,
        model,
      });
      setSimResult(res);
      const list = await api.getSimulatorScenarios().catch(() => null);
      if (list?.history) setSimHistory(list.history);
      await onDataUpdated();
    } catch (err) {
      setError(err.message || 'Simulator run failed.');
    } finally {
      setSimLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Memory Benchmark &amp; Simulator</h2>
          <p className="text-xs text-slate-500">
            Live comparison (Stateless vs Hindsight memory), AI Quality Evaluator, and 6-persona AI Customer Simulator.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold shadow-sm">
          <button
            onClick={() => setSubTab('benchmark')}
            className={`rounded-lg px-3 py-1.5 transition ${
              subTab === 'benchmark' ? 'bg-[#635BFF] text-white shadow-sm' : 'text-slate-600'
            }`}
          >
            Side-by-Side Benchmark
          </button>
          <button
            onClick={() => setSubTab('simulator')}
            className={`rounded-lg px-3 py-1.5 transition ${
              subTab === 'simulator' ? 'bg-[#635BFF] text-white shadow-sm' : 'text-slate-600'
            }`}
          >
            AI Customer Simulator
          </button>
        </div>
      </div>

      {subTab === 'simulator' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-4">
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Target Customer</label>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.orderReference || c.id})
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Customer Simulator Scenario
                </label>
                <div className="flex gap-2">
                  <select
                    value={selectedScenarioId}
                    onChange={(e) => setSelectedScenarioId(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
                  >
                    {scenarios.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleRunSimulator}
                    disabled={simLoading}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#635BFF] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#5249F5] disabled:opacity-50"
                  >
                    <Bot className="h-4 w-4" />
                    {simLoading ? 'Simulating...' : 'Run Scenario'}
                  </button>
                </div>
              </div>
            </div>
            {scenarios.find((s) => s.id === selectedScenarioId) && (
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-600">
                <strong>Scenario Prompt:</strong> "{scenarios.find((s) => s.id === selectedScenarioId).prompt}"
              </div>
            )}
          </div>

          {simResult && (
            <div className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm space-y-2">
                  <div className="text-xs font-bold text-rose-700 uppercase">
                    Without Memory ({simResult.withoutMemory?.durationMs}ms)
                  </div>
                  <p className="text-sm text-slate-800 whitespace-pre-wrap">{simResult.withoutMemory?.content}</p>
                </div>
                <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-indigo-700 uppercase">
                    <span>With Hindsight ({simResult.withMemory?.durationMs}ms)</span>
                    <span>
                      {simResult.recalledCount} memories · {simResult.memoryConflictsCount} conflicts
                    </span>
                  </div>
                  <p className="text-sm text-slate-900 whitespace-pre-wrap">{simResult.withMemory?.content}</p>
                </div>
              </div>
              <QualityEvaluationPanel evalData={simResult.qualityEvaluation} />
            </div>
          )}

          {simHistory.length > 0 && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-2">
              <div className="text-xs font-bold uppercase text-slate-500">
                Simulator Run History ({simHistory.length})
              </div>
              {simHistory.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  onClick={() => setSimResult(item)}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:bg-slate-50"
                >
                  <span>
                    <strong>{item.scenarioTitle}</strong> · {item.customerName}
                  </span>
                  <span className="text-slate-500">
                    Eval {item.qualityEvaluation?.overallScore ?? '—'}/100 · {formatTimestamp(item.timestamp)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'benchmark' && (
      <div className="space-y-5">

      {/* Controls */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-4">
        <div className="grid gap-3 md:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Customer</label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:bg-white focus:outline-none"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.orderReference || c.id})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Incoming Customer Message
            </label>
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="e.g. My order is delayed again."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Model</label>
            <div className="flex gap-2">
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-xs focus:outline-none"
              >
                <option value="openai/gpt-oss-120b">Standard AI Mode</option>
                <option value="qwen/qwen3.8-27b">Deep Reasoning Mode</option>
              </select>
              <button
                onClick={() => runComparison()}
                disabled={loading || !message.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition"
              >
                <Play className="h-3.5 w-3.5" />
                {loading ? 'Running...' : 'Run'}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 mr-1">Sample Inquiries:</span>
          {PRESET_PROMPTS.map((p) => (
            <button
              key={p}
              onClick={() => {
                setMessage(p);
                runComparison(p);
              }}
              disabled={loading}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition"
            >
              {p}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <strong>Error:</strong> {error}
          </div>
        )}
      </div>

      {/* Benchmark Telemetry & Personalization Differences */}
      {result && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase text-slate-400">
                  Relevant Memories
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    result.hindsightConnected
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  Recall: {result.hindsightConnected ? 'Succeeded' : 'Failed'}
                </span>
              </div>
              <div className="mt-1 text-2xl font-bold text-indigo-700">
                {result.relevantMemoryCount ?? result.recalledMemories.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Memory Retrieval Time
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-2xl font-bold text-slate-900">
                <Clock className="h-4 w-4 text-violet-500" />
                {result.recallDurationMs ?? 0}ms
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Stateless Latency
              </div>
              <div className="mt-1 text-2xl font-bold text-rose-700">
                {result.withoutMemory.durationMs}ms
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Memory-Aware Latency
              </div>
              <div className="mt-1 text-2xl font-bold text-emerald-700">
                {result.withMemory.durationMs}ms
              </div>
            </div>
          </div>

          {result.evaluation && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                AI Response Evaluation
              </div>
              <div className="grid gap-3 sm:grid-cols-4 text-xs">
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <div className="text-slate-500">Context Score</div>
                  <div className="mt-1 font-bold text-slate-900">
                    Without: {result.evaluation.contextScoreWithout}/100 → With:{' '}
                    <span className="text-emerald-700">{result.evaluation.contextScoreWith}/100</span>
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <div className="text-slate-500">Order Reference Recalled</div>
                  <div className="mt-1 font-bold text-slate-900">
                    {result.evaluation.orderIdRecalled ? 'Yes (Auto-detected)' : 'No / Already provided'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <div className="text-slate-500">Preferences Honored</div>
                  <div className="mt-1 font-bold text-slate-900">
                    {result.evaluation.preferenceHonored ? 'Yes' : 'Not applicable'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <div className="text-slate-500">Avoided Repeat Questions</div>
                  <div className="mt-1 font-bold text-slate-900">
                    {result.evaluation.avoidedRepeatQuestions ? 'Yes' : 'No'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {result.personalizationDifferences?.length > 0 && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs">
              <div className="font-bold text-indigo-950 mb-1.5 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Observed Personalization Differences
              </div>
              <ul className="space-y-1 text-indigo-900 list-disc list-inside">
                {result.personalizationDifferences.map((diff, idx) => (
                  <li key={idx}>{diff}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Without Memory */}
            <div className="rounded-2xl border border-rose-200/80 bg-white shadow-sm overflow-hidden">
              <div className="flex items-center justify-between border-b border-rose-100 bg-rose-50/70 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <XCircle className="h-5 w-5 text-rose-600" />
                  <div>
                    <div className="text-sm font-bold text-rose-950">Without Memory</div>
                    <div className="text-[11px] text-rose-700">
                      Stateless LLM · 0 memories retrieved
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 border border-rose-200">
                  {result.withoutMemory.durationMs}ms
                </span>
              </div>

              <div className="p-5 space-y-4">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600">
                  <strong>{result.customer.name}:</strong> "{result.query}"
                </div>
                <div className="rounded-xl border border-rose-100 bg-rose-50/30 p-4 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {result.withoutMemory.reply}
                </div>
                <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-500 mt-0.5" />
                  <span>
                    No Hindsight context retrieved; agent cannot recall prior order IDs, issues, or preferences.
                  </span>
                </div>
              </div>
            </div>

            {/* With Hindsight Memory */}
            <div className="rounded-2xl border border-indigo-200 bg-white shadow-sm overflow-hidden">
              <div className="flex items-center justify-between border-b border-indigo-100 bg-indigo-50/80 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <BrainCircuit className="h-5 w-5 text-indigo-600" />
                  <div>
                    <div className="text-sm font-bold text-indigo-950">With Hindsight Memory</div>
                    <div className="text-[11px] text-indigo-700">
                      {result.recalledMemories.length} retrieved · recall {result.recallDurationMs}ms
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 border border-indigo-200">
                  {result.withMemory.durationMs}ms
                </span>
              </div>

              <div className="p-5 space-y-4">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600">
                  <strong>{result.customer.name}:</strong> "{result.query}"
                </div>
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/30 p-4 text-sm text-slate-900 whitespace-pre-wrap leading-relaxed">
                  {result.withMemory.reply}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-indigo-800">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" />
                      Retrieved Hindsight Memories ({result.recalledMemories.length}):
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        result.hindsightConnected
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      Recall Status: {result.hindsightConnected ? 'Succeeded' : 'Failed'}
                    </span>
                  </div>
                  {result.recalledMemories.length > 0 ? (
                    result.recalledMemories.map((m, idx) => (
                      <div
                        key={m.id || idx}
                        className="rounded-xl border border-violet-100 bg-violet-50/70 px-3.5 py-2.5 text-xs text-slate-700"
                      >
                        <span className="mr-1.5 rounded bg-violet-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-violet-900">
                          {m.type}
                        </span>
                        {m.text}
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                      <CheckCircle2 className="h-4 w-4 text-indigo-500 shrink-0" />
                      <span>
                        {result.hindsightConnected
                          ? '0 Hindsight memories found for this customer yet — complete Session 1 in Support Inbox first.'
                          : `Hindsight error: ${result.hindsightError}`}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
          {result.qualityEvaluation && (
            <QualityEvaluationPanel evalData={result.qualityEvaluation} />
          )}
        </div>
      )}

      {!result && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <GitCompare className="mx-auto h-10 w-10 text-slate-300 mb-3" />
          <div className="text-sm font-bold text-slate-700">
            Run a Side-by-Side Memory Benchmark
          </div>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            Click <strong>Run</strong> to measure retrieval latency, memory count, and response personalization side-by-side.
          </p>
        </div>
      )}

      {history.length > 0 && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <History className="h-4 w-4 text-indigo-600" />
            Benchmark Run History ({history.length})
          </div>
          <div className="divide-y divide-slate-100">
            {history.slice(0, 8).map((item) => (
              <button
                key={item.id}
                onClick={() => setResult(item)}
                className="flex w-full flex-wrap items-center justify-between gap-2 py-2.5 text-left text-xs hover:bg-slate-50 px-2 rounded-lg transition"
              >
                <div>
                  <span className="font-semibold text-slate-900">{item.customer?.name}</span> — "
                  {item.query}"
                </div>
                <div className="text-[11px] text-slate-500">
                  {item.relevantMemoryCount} memories · Recall {item.recallDurationMs}ms ·{' '}
                  {formatTimestamp(item.timestamp)}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
      </div>
      )}
    </div>
  );
}
