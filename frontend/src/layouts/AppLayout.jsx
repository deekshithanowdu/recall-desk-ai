import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  BrainCircuit,
  ChevronDown,
  GitCompare,
  History,
  Info,
  LayoutDashboard,
  MessageSquare,
  PanelLeft,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import KnowledgeBaseModal from '../components/KnowledgeBaseModal';
import { CustomerAvatar, StatusPill, formatTimestamp } from '../components/StatusBadge';

const MAIN_NAV = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'chat', label: 'Support Inbox', icon: MessageSquare },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'memory', label: 'Memory Center', icon: BrainCircuit },
];

const WORKSPACE_NAV = [
  { id: 'history', label: 'Conversations', icon: History },
  { id: 'comparison', label: 'Memory Benchmark', icon: GitCompare },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'activity', label: 'System Logs', icon: Activity },
];

const ALL_NAV = [
  ...MAIN_NAV,
  ...WORKSPACE_NAV,
  { id: 'guide', label: 'Platform Guide & Pitch', icon: Info },
];

export default function AppLayout({
  activeTab,
  onSelectTab,
  customers = [],
  activityLogs = [],
  health,
  backendOnline,
  checkingHealth,
  syncingData,
  onSyncData,
  onRefreshHealth,
  onResetDemo,
  onSelectCustomer,
  resetting,
  children,
}) {
  const [kbOpen, setKbOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const backendStatus = checkingHealth
    ? 'checking'
    : backendOnline
    ? 'connected'
    : 'disconnected';

  const groqHasError = Boolean(
    backendOnline && (!health?.groq?.connected || health?.groq?.operationError)
  );
  const groqStatus = checkingHealth
    ? 'checking'
    : !backendOnline
    ? 'disconnected'
    : groqHasError
    ? 'error'
    : 'connected';

  const hindsightHasError = Boolean(
    backendOnline && (!health?.hindsight?.connected || health?.hindsight?.operationError)
  );
  const hindsightStatus = checkingHealth
    ? 'checking'
    : !backendOnline
    ? 'disconnected'
    : hindsightHasError
    ? 'error'
    : 'connected';

  const hindsightConnected = hindsightStatus === 'connected';
  const groqConnected = groqStatus === 'connected';

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        (c.orderReference || '').toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }, [customers, searchQuery]);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="flex min-h-screen bg-[#F7F8FC] text-slate-900">
      {/* Light Crisp SaaS Sidebar (Relay Style) */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-slate-200/80 bg-white transition-all duration-200 lg:flex ${
          sidebarCollapsed ? 'w-20' : 'w-60'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#635BFF] to-violet-600 text-white shadow-sm">
              <BrainCircuit className="h-4 w-4" />
            </div>
            {!sidebarCollapsed && (
              <span className="truncate text-base font-bold tracking-tight text-slate-900">
                RecallDesk
              </span>
            )}
          </div>
          <button
            onClick={() => setSidebarCollapsed((v) => !v)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            title="Toggle sidebar"
          >
            <PanelLeft className="h-4 w-4" />
          </button>
        </div>

        {/* Workspace Switcher */}
        {!sidebarCollapsed && (
          <div className="px-4 pb-3">
            <button
              onClick={() => onSelectTab('dashboard')}
              className="flex w-full items-center justify-between rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-slate-50"
            >
              <span className="truncate">RecallDesk Support</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>
          </div>
        )}

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-5">
          <div>
            {!sidebarCollapsed && (
              <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Main
              </div>
            )}
            <div className="space-y-1">
              {MAIN_NAV.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelectTab(item.id)}
                    title={item.label}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
                      active
                        ? 'bg-[#EEF0FF] text-[#4F46E5] font-semibold'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-[#5B52F0]' : 'text-slate-400'
                      }`}
                    />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            {!sidebarCollapsed && (
              <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Workspace
              </div>
            )}
            <div className="space-y-1">
              {WORKSPACE_NAV.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelectTab(item.id)}
                    title={item.label}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
                      active
                        ? 'bg-[#EEF0FF] text-[#4F46E5] font-semibold'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-[#5B52F0]' : 'text-slate-400'
                      }`}
                    />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Bottom Utility Links & Profile */}
        <div className="border-t border-slate-100 p-3 space-y-1">
          <button
            onClick={() => onSelectTab('guide')}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
              activeTab === 'guide'
                ? 'bg-[#EEF0FF] text-[#4F46E5] font-semibold'
                : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
            }`}
            title="Platform Guide & Problem Statement"
          >
            <Info
              className={`h-4 w-4 shrink-0 ${
                activeTab === 'guide' ? 'text-[#5B52F0]' : 'text-slate-400'
              }`}
            />
            {!sidebarCollapsed && <span>About &amp; Guide</span>}
          </button>

          <button
            onClick={() => setKbOpen(true)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 transition"
            title="Knowledge Base"
          >
            <BookOpen className="h-4 w-4 shrink-0 text-slate-400" />
            {!sidebarCollapsed && <span>Knowledge Base</span>}
          </button>

          <button
            onClick={onResetDemo}
            disabled={resetting}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 disabled:opacity-50 transition"
            title="Reset Sample Data"
          >
            <RotateCcw className={`h-4 w-4 shrink-0 text-slate-400 ${resetting ? 'animate-spin' : ''}`} />
            {!sidebarCollapsed && (
              <span>{resetting ? 'Resetting...' : 'Reset Sample Data'}</span>
            )}
          </button>

          {!sidebarCollapsed && (
            <div className="mt-2 flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <CustomerAvatar name="Support Lead" id="AGENT-1" size="sm" />
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-slate-900">RecallDesk AI</div>
                  <div className="text-[10px] text-slate-500 truncate">
                    Support Agent Workspace
                  </div>
                </div>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            </div>
          )}
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex flex-1 flex-col min-w-0 relative">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/60 bg-[#F7F8FC]/90 px-4 py-4 backdrop-blur-md sm:px-7">
          <div className="min-w-0">
            <div className="flex items-center gap-2 lg:hidden mb-1">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#635BFF] text-white">
                <BrainCircuit className="h-4 w-4" />
              </div>
              <span className="font-bold text-slate-900">RecallDesk AI</span>
            </div>
            {activeTab === 'dashboard' ? (
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                  {greeting}, Support Team
                </h1>
                <p className="text-xs text-slate-500">
                  Here’s what’s happening with your customers and persistent memory today.
                </p>
              </div>
            ) : (
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                  {ALL_NAV.find((n) => n.id === activeTab)?.label || 'Overview'}
                </h1>
                <p className="text-xs text-slate-500">
                  RecallDesk AI · Persistent Customer Memory Workspace
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Functional Global Customer Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search customers..."
                className="w-48 sm:w-60 rounded-full border border-slate-200 bg-white pl-9 pr-4 py-2 text-xs text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
              />
              {searchFocused && searchQuery.trim() && (
                <div className="absolute right-0 mt-1.5 w-72 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg z-30">
                  {searchResults.length > 0 ? (
                    searchResults.map((c) => (
                      <button
                        key={c.id}
                        onMouseDown={() => {
                          onSelectCustomer(c.id);
                          setSearchQuery('');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs hover:bg-slate-50"
                      >
                        <CustomerAvatar name={c.name} id={c.id} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-slate-900 truncate">{c.name}</div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {c.id} · {c.orderReference || c.email}
                          </div>
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="px-3 py-2 text-xs text-slate-500">No matching customers.</div>
                  )}
                </div>
              )}
            </div>

            {/* Live Connection Status Pills */}
            <div className="hidden xl:flex items-center gap-1.5">
              <StatusPill
                status={backendStatus}
                label={
                  backendStatus === 'checking'
                    ? 'Backend Checking'
                    : backendStatus === 'connected'
                    ? 'Backend Online'
                    : 'Backend Disconnected'
                }
                detail={backendOnline ? 'Support service reachable' : 'Cannot reach support service'}
              />
              <StatusPill
                status={groqStatus}
                label={
                  groqStatus === 'checking'
                    ? 'AI Engine Checking'
                    : groqStatus === 'connected'
                    ? 'AI Engine Connected'
                    : groqStatus === 'disconnected'
                    ? 'AI Engine Disconnected'
                    : 'AI Engine Error'
                }
                detail={
                  groqStatus === 'connected'
                    ? 'Inference service online'
                    : health?.groq?.operationError || health?.groq?.error || 'AI service error'
                }
              />
              <StatusPill
                status={hindsightStatus}
                label={
                  hindsightStatus === 'checking'
                    ? 'Memory Checking'
                    : hindsightStatus === 'connected'
                    ? 'Memory Connected'
                    : hindsightStatus === 'disconnected'
                    ? 'Memory Disconnected'
                    : 'Memory Error'
                }
                detail={
                  hindsightStatus === 'connected'
                    ? 'Persistent memory engine active'
                    : health?.hindsight?.operationError || health?.hindsight?.error || 'Memory engine error'
                }
              />
            </div>

            {/* Sync, Verify, About, and Notifications Bell */}
            <button
              onClick={() => onSelectTab(activeTab === 'guide' ? 'dashboard' : 'guide')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition ${
                activeTab === 'guide'
                  ? 'border-indigo-300 bg-[#EEF0FF] text-[#4F46E5]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
              title="Problem Statement, How It Works & Pitch"
            >
              <Info className="h-3.5 w-3.5 text-[#635BFF]" />
              <span>{activeTab === 'guide' ? 'Back to App' : 'About'}</span>
            </button>

            <button
              onClick={onSyncData}
              disabled={syncingData}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-slate-50 disabled:opacity-60 transition"
              title="Sync live dashboard statistics and logs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingData ? 'animate-spin text-indigo-600' : 'text-slate-500'}`} />
              <span>{syncingData ? 'Syncing' : 'Sync'}</span>
            </button>

            <button
              onClick={onRefreshHealth}
              disabled={checkingHealth}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-slate-50 disabled:opacity-60 transition"
              title="Verify Support Service, AI Engine, and Memory connections"
            >
              <ShieldCheck className={`h-3.5 w-3.5 ${checkingHealth ? 'animate-pulse text-indigo-600' : 'text-emerald-600'}`} />
              <span>{checkingHealth ? 'Checking' : 'Verify'}</span>
            </button>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-slate-50"
                title="Recent alerts & activity"
              >
                <Bell className="h-4 w-4" />
                {activityLogs.some((l) => l.status === 'error') && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl z-30">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 text-xs font-bold text-slate-900">
                    <span>Recent Agent Events</span>
                    <button
                      onClick={() => {
                        setNotifOpen(false);
                        onSelectTab('activity');
                      }}
                      className="text-indigo-600 hover:underline font-semibold"
                    >
                      System Logs
                    </button>
                  </div>
                  <div className="mt-2 space-y-2 max-h-60 overflow-y-auto">
                    {activityLogs.slice(0, 5).map((log) => (
                      <div key={log.id} className="rounded-xl bg-slate-50 p-2 text-[11px]">
                        <div className="flex justify-between font-semibold text-slate-800">
                          <span>{log.operation || log.type}</span>
                          <span className="text-[10px] text-slate-400">
                            {formatTimestamp(log.timestamp)}
                          </span>
                        </div>
                        <div className="text-slate-600 line-clamp-2 mt-0.5">{log.detail}</div>
                      </div>
                    ))}
                    {activityLogs.length === 0 && (
                      <p className="py-3 text-center text-xs text-slate-400">No recent events.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Nav */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 lg:hidden">
          {ALL_NAV.map((item) => (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === item.id
                  ? 'bg-[#EEF0FF] text-[#4F46E5]'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Service Alert Banner only if offline/error */}
        {!checkingHealth && (!backendOnline || !groqConnected || !hindsightConnected) && (
          <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-900 sm:px-7">
            <span className="font-semibold">Service Alert: </span>
            {!backendOnline && <span>Backend server is disconnected. </span>}
            {backendOnline && !groqConnected && (
              <span>
                AI Engine Error: {health?.groq?.operationError || health?.groq?.error || 'Not configured'}.{' '}
              </span>
            )}
            {backendOnline && !hindsightConnected && (
              <span>
                Memory Service Error:{' '}
                {health?.hindsight?.operationError || health?.hindsight?.error || 'Not reachable'}.
              </span>
            )}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-7 pb-20">{children}</main>

        {/* Floating "Ask RecallDesk AI" Pill (Relay Style) */}
        {activeTab !== 'chat' && (
          <button
            onClick={() => onSelectTab('chat')}
            className="fixed bottom-5 right-6 z-30 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#635BFF] to-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/30 hover:brightness-105 transition"
          >
            <Sparkles className="h-4 w-4" />
            Ask RecallDesk AI
          </button>
        )}
      </div>

      <KnowledgeBaseModal open={kbOpen} onClose={() => setKbOpen(false)} />
    </div>
  );
}
