import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BrainCircuit,
  CheckCircle2,
  Edit3,
  Mail,
  MessageSquare,
  Package,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { api } from '../services/api';
import { CustomerAvatar, formatTimestamp } from '../components/StatusBadge';

export default function CustomersPage({
  customers,
  conversations,
  onSelectCustomerForChat,
  onNavigate,
  onDataUpdated,
}) {
  const [selectedId, setSelectedId] = useState(customers[0]?.id || null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', orderReference: '', tier: 'Standard' });
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [customerActivity, setCustomerActivity] = useState([]);
  const [intelligence, setIntelligence] = useState(null);
  const [profileTab, setProfileTab] = useState('profile');

  const convCountByCustomer = useMemo(() => {
    const counts = {};
    for (const c of conversations) {
      counts[c.customerId] = (counts[c.customerId] || 0) + 1;
    }
    return counts;
  }, [conversations]);

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      if (filter === 'returning' && (convCountByCustomer[c.id] || 0) < 2) return false;
      if (
        filter === 'open_issues' &&
        !(c.previousComplaints || []).some((i) => i.status !== 'resolved')
      ) {
        return false;
      }
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.orderReference || '').toLowerCase().includes(q)
      );
    });
  }, [customers, search, filter, convCountByCustomer]);

  const selected =
    filteredCustomers.find((c) => c.id === selectedId) ||
    filteredCustomers[0] ||
    customers.find((c) => c.id === selectedId) ||
    customers[0];

  const customerConvs = conversations.filter((c) => c.customerId === selected?.id);

  useEffect(() => {
    if (!selected?.id) return;
    api
      .getCustomer(selected.id)
      .then((res) => setCustomerActivity(res.memoryEvents || []))
      .catch(() => setCustomerActivity([]));
    api
      .getCustomerIntelligence(selected.id)
      .then((res) => setIntelligence(res))
      .catch(() => setIntelligence(null));
  }, [selected?.id, conversations.length]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const { customer } = await api.createCustomer(form);
      setForm({ name: '', email: '', phone: '', orderReference: '', tier: 'Standard' });
      setShowCreate(false);
      setSelectedId(customer.id);
      await onDataUpdated();
    } finally {
      setSaving(false);
    }
  };

  const startEditing = () => {
    if (!selected) return;
    setEditForm({
      name: selected.name,
      email: selected.email,
      phone: selected.phone || '',
      orderReference: selected.orderReference || '',
      channel: selected.preferences?.channel || 'Not set yet',
      notificationFrequency: selected.preferences?.notificationFrequency || 'Not set yet',
      responseStyle: selected.preferences?.responseStyle || 'Balanced',
    });
    setEditing(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!selected || !editForm) return;
    setSaving(true);
    try {
      await api.updateCustomer(selected.id, {
        name: editForm.name,
        email: editForm.email,
        phone: editForm.phone,
        orderReference: editForm.orderReference,
        preferences: {
          channel: editForm.channel,
          notificationFrequency: editForm.notificationFrequency,
          responseStyle: editForm.responseStyle,
        },
      });
      setEditing(false);
      await onDataUpdated();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Customer Management</h2>
          <p className="text-xs text-slate-500">
            Isolated per-customer profiles, returning customer detection, preferences, and history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, order..."
              className="rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs shadow-sm focus:outline-none"
            />
          </div>

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium shadow-sm focus:outline-none"
          >
            <option value="all">All Customers</option>
            <option value="returning">Returning Customers</option>
            <option value="open_issues">Open Issues</option>
          </select>

          <button
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 transition"
          >
            <UserPlus className="h-4 w-4" />
            Add Customer
          </button>
        </div>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm grid gap-3 sm:grid-cols-4"
        >
          <input
            required
            placeholder="Full name (e.g. Alex Rivera)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:bg-white focus:outline-none"
          />
          <input
            type="email"
            placeholder="Email address"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:bg-white focus:outline-none"
          />
          <input
            placeholder="Order Ref (e.g. ORD4050)"
            value={form.orderReference}
            onChange={(e) => setForm({ ...form, orderReference: e.target.value })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:bg-white focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {saving ? 'Creating...' : 'Create'}
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Directory */}
        <div className="space-y-2.5 lg:col-span-4">
          {filteredCustomers.map((c) => {
            const active = c.id === selected?.id;
            const isReturning = (convCountByCustomer[c.id] || 0) > 1;
            return (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-indigo-300 bg-indigo-50/70 shadow-sm'
                    : 'border-slate-200/90 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <CustomerAvatar name={c.name} id={c.id} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-slate-900">{c.name}</span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {c.id}
                      </span>
                    </div>
                    <div className="truncate text-xs text-slate-500">{c.email}</div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[10px]">
                  {c.orderReference && (
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 font-semibold text-indigo-700">
                      {c.orderReference}
                    </span>
                  )}
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600">
                    {c.preferences?.channel || 'No channel'}
                  </span>
                  {isReturning && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-700">
                      Returning
                    </span>
                  )}
                </div>
              </button>
            );
          })}
          {filteredCustomers.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
              No customers match your filter.
            </div>
          )}
        </div>

        {/* Profile Detail */}
        {selected && (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-6 lg:col-span-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div className="flex items-center gap-4">
                <CustomerAvatar name={selected.name} id={selected.id} size="lg" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-bold text-slate-900">{selected.name}</h3>
                    <span className="rounded-full bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {selected.tier}
                    </span>
                    {(convCountByCustomer[selected.id] || 0) > 1 && (
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        Returning Customer ({convCountByCustomer[selected.id]} sessions)
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5" /> {selected.email}
                    </span>
                    {selected.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" /> {selected.phone}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Package className="h-3.5 w-3.5" /> Order: {selected.orderReference || 'None'}
                    </span>
                    <span>
                      Isolated Bank: <code>{selected.bankId}</code>
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={startEditing}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Profile
                </button>
                <button
                  onClick={() => {
                    onSelectCustomerForChat(selected.id);
                    onNavigate('chat');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 transition"
                >
                  <MessageSquare className="h-4 w-4" />
                  Open Support Thread
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 pb-3 text-xs font-semibold">
              {[
                ['profile', 'Profile & Orders'],
                ['intelligence', 'AI Intelligence & Churn Risk'],
                ['emotion', 'Emotion Timeline'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setProfileTab(id)}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    profileTab === id
                      ? 'bg-[#EEF0FF] text-[#4F46E5]'
                      : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {profileTab === 'intelligence' && intelligence && (
              <div className="space-y-4 text-xs">
                <div className="rounded-xl border border-indigo-100 bg-[#F5F6FF] p-3 text-[11px] text-indigo-900">
                  <strong>Methodology Note:</strong> {intelligence.isPredictionEstimateDisclaimer}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                    <div className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">
                      Verified Actual Customer Data
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>Conversations: <strong>{intelligence.actualData.totalConversations}</strong></div>
                      <div>Open Issues: <strong>{intelligence.actualData.openIssuesCount}</strong></div>
                      <div>Resolved Issues: <strong>{intelligence.actualData.resolvedIssuesCount}</strong></div>
                      <div>Memory Ops: <strong>{intelligence.actualData.memoryOperationsCount}</strong></div>
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Channels Used: {intelligence.actualData.channelsUsed.join(', ')}
                    </div>
                  </div>

                  <div className="rounded-xl border border-violet-200 bg-violet-50/40 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase tracking-wider text-violet-800 text-[10px]">
                        AI Predictions (Estimated)
                      </span>
                      {intelligence.aiPredictions.vipCustomer && (
                        <span className="rounded-full bg-[#635BFF] px-2 py-0.5 text-[10px] font-bold text-white">
                          VIP
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        Churn Risk:{' '}
                        <strong
                          className={
                            intelligence.aiPredictions.churnRiskLevel === 'High'
                              ? 'text-rose-700'
                              : intelligence.aiPredictions.churnRiskLevel === 'Medium'
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }
                        >
                          {intelligence.aiPredictions.churnRiskLevel} ({intelligence.aiPredictions.churnRiskScore}/100)
                        </strong>
                      </div>
                      <div>
                        Est. CSAT: <strong>{intelligence.aiPredictions.satisfactionPrediction}%</strong>
                      </div>
                      <div>Segment: <strong>{intelligence.aiPredictions.loyaltyTier}</strong></div>
                      <div>Risk Score: <strong>{intelligence.aiPredictions.riskScore}/100</strong></div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-slate-900">
                    <Sparkles className="h-4 w-4 text-[#635BFF]" />
                    Proactive Strategy & Follow-Up Recommendations
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Strategy: <strong>{intelligence.aiPredictions.communicationStrategy}</strong>
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-slate-700">
                    {intelligence.aiPredictions.proactiveRecommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {profileTab === 'emotion' && intelligence && (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-900">
                  Sentiment labels below are text-based estimates derived from conversation messages, not guaranteed emotional states.
                </div>
                {intelligence.emotionTimeline.length > 0 ? (
                  <div className="space-y-2.5">
                    {intelligence.emotionTimeline.map((item) => (
                      <div
                        key={item.conversationId}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{item.title}</span>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                item.sentimentEstimate === 'Negative'
                                  ? 'bg-rose-100 text-rose-700'
                                  : item.sentimentEstimate === 'Positive'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              Est. {item.sentimentEstimate}
                            </span>
                            {item.frustrationDetected && (
                              <span className="rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                                Frustration: {item.frustrationLevel}
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-slate-600">{item.note}</p>
                        <div className="text-[10px] text-slate-400">
                          {item.conversationId} · {formatTimestamp(item.timestamp)}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500">No conversation sentiment history recorded for this customer yet.</p>
                )}
              </div>
            )}

            {profileTab === 'profile' && (
            <div className="space-y-6">

            {editing && editForm && (
              <form
                onSubmit={handleSaveEdit}
                className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3 text-xs"
              >
                <div className="font-bold text-indigo-950">Edit Customer Profile</div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  <input
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    placeholder="Full name"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5"
                  />
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    placeholder="Email"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5"
                  />
                  <input
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    placeholder="Phone number"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5"
                  />
                  <input
                    value={editForm.orderReference}
                    onChange={(e) => setEditForm({ ...editForm, orderReference: e.target.value })}
                    placeholder="Order Ref"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-indigo-600 px-3.5 py-1.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-600"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* Customer Support Statistics */}
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                <div className="text-[10px] font-semibold uppercase text-slate-400">Threads</div>
                <div className="mt-0.5 text-lg font-bold text-slate-900">{customerConvs.length}</div>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                <div className="text-[10px] font-semibold uppercase text-slate-400">Open Issues</div>
                <div className="mt-0.5 text-lg font-bold text-amber-700">
                  {(selected.previousComplaints || []).filter((c) => c.status !== 'resolved').length}
                </div>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                <div className="text-[10px] font-semibold uppercase text-slate-400">Resolved</div>
                <div className="mt-0.5 text-lg font-bold text-emerald-700">
                  {(selected.previousComplaints || []).filter((c) => c.status === 'resolved').length}
                </div>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                <div className="text-[10px] font-semibold uppercase text-slate-400">Memory Events</div>
                <div className="mt-0.5 text-lg font-bold text-indigo-700">
                  {customerActivity.length}
                </div>
              </div>
            </div>

            {/* Preferences */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                Communication Preferences
              </h4>
              <div className="grid gap-3 sm:grid-cols-4">
                {[
                  ['Preferred Channel', selected.preferences?.channel],
                  ['Notification Freq', selected.preferences?.notificationFrequency],
                  ['Response Style', selected.preferences?.responseStyle],
                  ['Language', selected.preferences?.language],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                    <div className="text-[10px] font-semibold uppercase text-slate-400">{k}</div>
                    <div className="mt-1 text-xs font-bold text-slate-800">{v || '—'}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Simulated Orders */}
            {selected.simulatedOrders?.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                  Order Records
                </h4>
                <div className="space-y-2">
                  {selected.simulatedOrders.map((ord) => (
                    <div
                      key={ord.orderId}
                      className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-amber-950">
                          {ord.orderId} · {ord.item}
                        </span>
                        <span className="rounded bg-amber-200 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                          Simulated Order Record
                        </span>
                      </div>
                      <div className="mt-1 text-amber-900">
                        Status: <strong>{ord.simulatedStatus}</strong> · ETA: {ord.simulatedEta}
                      </div>
                      <div className="mt-1 text-[11px] text-amber-700">{ord.disclaimer}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Previous Complaints */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                Reported Issues & Resolutions ({selected.previousComplaints?.length || 0})
              </h4>
              <div className="space-y-2">
                {(selected.previousComplaints || []).map((cmp) => (
                  <div
                    key={cmp.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{cmp.issue}</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          cmp.status === 'resolved'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {cmp.status === 'resolved' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <AlertCircle className="h-3 w-3" />
                        )}
                        {cmp.status}
                      </span>
                    </div>
                    {cmp.troubleshootingTried?.length > 0 && (
                      <div className="mt-1.5 text-slate-600">
                        <strong>Attempted:</strong> {cmp.troubleshootingTried.join(', ')}
                      </div>
                    )}
                    {cmp.resolution && (
                      <div className="mt-1 text-slate-600">
                        <strong>Resolution:</strong> {cmp.resolution}
                      </div>
                    )}
                    <div className="mt-1.5 text-[10px] text-slate-400">
                      Reported {formatTimestamp(cmp.reportedAt)}
                    </div>
                  </div>
                ))}
                {(!selected.previousComplaints || selected.previousComplaints.length === 0) && (
                  <p className="text-xs text-slate-500">No complaints recorded yet.</p>
                )}
              </div>
            </div>

            {/* Notes, Interactions & Activity Timeline */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Memory Notes
                </h4>
                <ul className="space-y-2 text-xs text-slate-600">
                  {(selected.notes || []).map((note, idx) => (
                    <li key={idx} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                      {note}
                    </li>
                  ))}
                  {(!selected.notes || selected.notes.length === 0) && (
                    <li className="text-slate-400">No notes yet.</li>
                  )}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Customer Activity Timeline ({customerActivity.length})
                </h4>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {customerActivity.map((evt) => (
                    <div
                      key={evt.id}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold uppercase text-[10px] text-indigo-700">
                          {evt.action} · {evt.category || 'General'}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {formatTimestamp(evt.timestamp)}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-600 line-clamp-2">{evt.summary}</p>
                    </div>
                  ))}
                  {customerActivity.length === 0 && (
                    <p className="text-xs text-slate-400">No recorded memory activity yet.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
          )}
          </div>
        )}
      </div>
    </div>
  );
}
