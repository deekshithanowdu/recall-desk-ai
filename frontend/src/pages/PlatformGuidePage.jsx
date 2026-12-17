import React from 'react';
import {
  ArrowRight,
  Award,
  BrainCircuit,
  Building2,
  CheckCircle2,
  Cpu,
  Database,
  GitCompare,
  Layers,
  MessageSquare,
  Server,
  Sparkles,
  XCircle,
} from 'lucide-react';

const PROBLEMS = [
  'Customers repeatedly explain the same issues across sessions.',
  'Previous complaints and resolutions are difficult to recall.',
  'Customer preferences are not consistently maintained.',
  'Support teams spend extra time understanding customer history.',
  'Customers receive generic replies instead of personalized assistance.',
  'Repeated issues are difficult to identify across multiple conversations.',
];

const STEPS = [
  {
    step: 'Step 1 · Customer contacts support',
    actor: 'Deekshitha (CUST001)',
    text: '"My order ORD1024 is delayed. I prefer email updates."',
    badge: 'Message received',
  },
  {
    step: 'Step 2 · AI processes the message',
    actor: 'Groq LLM',
    text: 'Groq understands Deekshitha’s message, order reference, and preference and generates a helpful response.',
    badge: 'AI reasoning',
  },
  {
    step: 'Step 3 · Hindsight stores information',
    actor: 'Hindsight Retain',
    text: 'Retains Customer: Deekshitha · Order: ORD1024 · Issue: Delayed order · Preference: Email updates.',
    badge: 'Memory retained',
  },
  {
    step: 'Step 4 · Customer returns later',
    actor: 'Hindsight Recall',
    text: 'Deekshitha asks in a separate session: "Do you remember my previous issue?" Hindsight retrieves stored facts.',
    badge: 'Memory recalled',
  },
  {
    step: 'Step 5 · Personalized AI response',
    actor: 'RecallDesk AI',
    text: '"Yes, Deekshitha! You previously reported a delay with order ORD1024 and mentioned that you prefer email updates. Let’s continue helping you with that issue."',
    badge: 'Context-aware reply',
  },
  {
    step: 'Step 6 · Memory improves',
    actor: 'Adaptive Learning',
    text: 'Deekshitha says: "Please send fewer email updates." RecallDesk AI retains her updated preference for future conversations.',
    badge: 'Preference updated',
  },
];

const AUDIENCE = [
  ['E-commerce companies', 'Handle customer order-related queries'],
  ['Customer support teams', 'Review previous complaints and resolutions'],
  ['SaaS companies', 'Remember customer problems and preferences'],
  ['Service businesses', 'Provide continuous customer assistance'],
  ['Customer service managers', 'Monitor support performance and recurring issues'],
];

const BENEFITS = [
  'Reduces repeated explanations from customers.',
  'Provides personalized customer support.',
  'Remembers previous customer complaints.',
  'Recognizes recurring problems.',
  'Maintains customer preferences.',
  'Helps support teams understand customer history.',
  'Improves continuity between conversations.',
  'Reduces repetitive support work.',
  'Provides better customer experiences.',
  'Enables AI agents to improve through persistent memory.',
];

const COMPARISON_ROWS = [
  ['Limited conversation context', 'Persistent customer memory'],
  ['Generic responses', 'Personalized responses'],
  ['May forget previous issues', 'Recalls previous issues'],
  ['Repeated customer questions', 'Uses previously stored information'],
  ['Limited preference awareness', 'Learns changing preferences'],
  ['Little continuity between sessions', 'Connects interactions across sessions'],
];

export default function PlatformGuidePage({ onNavigate, onStartSarahChat }) {
  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* 1. Hero & Elevator Pitch */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF0FF] px-3 py-1 text-xs font-semibold text-[#4F46E5]">
              <Sparkles className="h-3.5 w-3.5" />
              AI Agents That Learn Using Hindsight
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              RecallDesk AI – Intelligent Customer Support Agent with Persistent Memory
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              An AI support agent that remembers every customer interaction and delivers
              personalized support across separate conversations.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                onClick={onStartSarahChat}
                className="inline-flex items-center gap-2 rounded-xl bg-[#5B52F0] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#4F46E5] transition"
              >
                <MessageSquare className="h-4 w-4" />
                Try Live Support Inbox (Deekshitha CUST001)
              </button>
              <button
                onClick={() => onNavigate('comparison')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                <GitCompare className="h-4 w-4 text-[#635BFF]" />
                Run Memory Benchmark
              </button>
              <button
                onClick={() => onNavigate('dashboard')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                Live Operations Overview
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-indigo-100 bg-[#F5F6FF] p-5 lg:max-w-sm space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#4F46E5]">
              <Award className="h-4 w-4" />
              Project Summary
            </div>
            <p className="text-xs leading-relaxed text-slate-700">
              Traditional chatbots forget past conversations, forcing customers to repeat order
              details and preferences. RecallDesk AI combines <strong>Groq</strong> for fast
              reasoning and <strong>Hindsight</strong> for persistent memory so every returning
              customer gets continuous, personalized support.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Problem Statement & 3. Proposed Solution */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Problem Statement</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Why traditional AI customer support chatbots fall short across repeat interactions
            </p>
          </div>
          <div className="space-y-2.5">
            {PROBLEMS.map((p, idx) => (
              <div
                key={p}
                className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs text-slate-700"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-100 text-[10px] font-bold text-rose-700">
                  {idx + 1}
                </span>
                <span>{p}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Proposed Solution &amp; Architecture</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Four integrated layers transforming a stateless chatbot into a memory-powered agent
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            {[
              {
                title: 'Support Workspace',
                desc: 'Provides the responsive customer support inbox, analytics, and memory dashboards.',
                icon: Layers,
              },
              {
                title: 'Workflow Engine',
                desc: 'Connects the workspace, orchestrates the support workflow, and isolates customer data.',
                icon: Server,
              },
              {
                title: 'AI Response Engine',
                desc: 'Generates fast, context-aware customer support responses and insights.',
                icon: Cpu,
              },
              {
                title: 'Hindsight Memory',
                desc: 'Stores, recalls, and reflects on customer preferences, complaints, and resolutions.',
                icon: Database,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-1.5"
                >
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF0FF] text-[#635BFF]">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    {item.title}
                  </div>
                  <p className="text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-indigo-100 bg-[#F5F6FF] p-3.5 text-xs text-indigo-950">
            <strong>Flow:</strong> Customer / Support Agent → Support Workspace → Workflow Engine →{' '}
            <strong>Hindsight Recall</strong> → <strong>AI Response</strong> →{' '}
            <strong>Hindsight Retain</strong> → Personalized Support
          </div>
        </section>
      </div>

      {/* 4. How RecallDesk AI Is Used (Steps 1–6) */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              How RecallDesk AI Is Used (Example: Deekshitha · CUST001)
            </h3>
            <p className="text-xs text-slate-500">
              End-to-end persistent memory workflow across separate conversations
            </p>
          </div>
          <button
            onClick={onStartSarahChat}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#EEF0FF] px-3.5 py-2 text-xs font-semibold text-[#4F46E5] hover:bg-indigo-100 transition"
          >
            Test This Scenario Live <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 flex flex-col justify-between space-y-2.5 text-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="font-bold text-slate-900">{item.step}</span>
                </div>
                <div className="text-[11px] font-semibold text-[#635BFF] mb-1">{item.actor}</div>
                <p className="text-slate-600 leading-relaxed">{item.text}</p>
              </div>
              <div>
                <span className="inline-block rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                  {item.badge}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Who Can Use It + 7. Traditional vs RecallDesk Comparison */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#635BFF]" />
            <h3 className="text-base font-bold text-slate-900">Who Can Use RecallDesk AI?</h3>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {AUDIENCE.map(([user, usage]) => (
              <div key={user} className="py-3 flex flex-col gap-0.5">
                <span className="font-bold text-slate-900">{user}</span>
                <span className="text-slate-600">{usage}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">
              What Makes RecallDesk AI Different?
            </h3>
            <button
              onClick={() => onNavigate('comparison')}
              className="text-xs font-semibold text-[#635BFF] hover:underline"
            >
              Open Live Benchmark →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2.5 pr-4 font-semibold">Traditional Chatbot</th>
                  <th className="pb-2.5 font-semibold text-[#4F46E5]">RecallDesk AI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {COMPARISON_ROWS.map(([trad, recall]) => (
                  <tr key={trad}>
                    <td className="py-2.5 pr-4 text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                        {trad}
                      </span>
                    </td>
                    <td className="py-2.5 font-semibold text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                        {recall}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* 6. Main Benefits & 10. Hackathon Core Idea */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)] lg:col-span-7 space-y-4">
          <h3 className="text-base font-bold text-slate-900">Main Benefits</h3>
          <div className="grid gap-2 sm:grid-cols-2 text-xs">
            {BENEFITS.map((b) => (
              <div
                key={b}
                className="flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-slate-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>{b}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-gradient-to-br from-[#5B52F0] via-[#6B63FF] to-[#8E88FF] p-6 text-white shadow-sm lg:col-span-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
              <BrainCircuit className="h-3.5 w-3.5" />
              Hackathon Theme Connection
            </div>
            <h3 className="text-lg font-bold">AI Agents That Learn Using Hindsight</h3>
            <p className="text-xs leading-relaxed text-indigo-100">
              A normal chatbot answers customer questions.{' '}
              <strong className="text-white">
                RecallDesk AI remembers the customer, understands their history and uses that
                knowledge to provide better support.
              </strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={onStartSarahChat}
              className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#4F46E5] shadow-sm hover:bg-indigo-50 transition"
            >
              Launch Support Inbox
            </button>
            <button
              onClick={() => onNavigate('memory')}
              className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 transition"
            >
              Explore Memory Center
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
