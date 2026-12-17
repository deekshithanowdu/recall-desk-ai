const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getHealth: (force = false) => request(`/health${force ? '?force=true' : ''}`),
  resetDemo: () => request('/demo/reset', { method: 'POST' }),

  getCustomers: () => request('/customers'),
  createCustomer: (payload) =>
    request('/customers', { method: 'POST', body: JSON.stringify(payload) }),
  getCustomer: (id) => request(`/customers/${id}`),
  updateCustomer: (id, payload) =>
    request(`/customers/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  getConversations: (customerId, status) => {
    const qs = new URLSearchParams();
    if (customerId) qs.set('customerId', customerId);
    if (status && status !== 'all') qs.set('status', status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/conversations${suffix}`);
  },
  createConversation: (payload) =>
    request('/conversations', { method: 'POST', body: JSON.stringify(payload) }),
  updateConversation: (id, payload) =>
    request(`/conversations/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  sendChatMessage: (payload) =>
    request('/chat/message', { method: 'POST', body: JSON.stringify(payload) }),
  transcribeVoice: (payload) =>
    request('/voice/transcribe', { method: 'POST', body: JSON.stringify(payload) }),
  compareResponses: (payload) =>
    request('/chat/compare', { method: 'POST', body: JSON.stringify(payload) }),
  getBenchmarks: () => request('/chat/benchmarks'),
  getSimulatorScenarios: () => request('/chat/simulator'),
  runSimulator: (payload) =>
    request('/chat/simulate', { method: 'POST', body: JSON.stringify(payload) }),
  evaluateResponse: (payload) =>
    request('/chat/evaluate', { method: 'POST', body: JSON.stringify(payload) }),

  getCustomerMemories: (customerId, q) =>
    request(`/memories/${customerId}${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  getMemoryGraph: (customerId) => request(`/memories/${customerId}/graph`),
  testRecall: (customerId, query) =>
    request(`/memories/${customerId}/recall`, {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),
  reflectMemory: (customerId, query) =>
    request(`/memories/${customerId}/reflect`, {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),
  retainNote: (customerId, content, context, category) =>
    request(`/memories/${customerId}/retain`, {
      method: 'POST',
      body: JSON.stringify({ content, context, category }),
    }),
  submitMemoryFeedback: (customerId, payload) =>
    request(`/memories/${customerId}/feedback`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  correctMemoryUnit: (customerId, unitId, payload) =>
    request(`/memories/${customerId}/unit/${encodeURIComponent(unitId || 'new')}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteMemoryUnit: (customerId, unitId) =>
    request(`/memories/${customerId}/unit/${encodeURIComponent(unitId)}`, {
      method: 'DELETE',
    }),
  getBankConfig: (customerId) => request(`/memories/${customerId}/config`),

  addConversationNote: (id, payload) =>
    request(`/conversations/${id}/notes`, { method: 'POST', body: JSON.stringify(payload) }),
  handoffConversation: (id, payload) =>
    request(`/conversations/${id}/handoff`, { method: 'POST', body: JSON.stringify(payload) }),
  submitMessageFeedback: (id, payload) =>
    request(`/conversations/${id}/feedback`, { method: 'POST', body: JSON.stringify(payload) }),
  reopenConversation: (id) =>
    request(`/conversations/${id}/reopen`, { method: 'POST' }),

  getApprovals: () => request('/approvals'),
  resolveApproval: (id, payload) =>
    request(`/approvals/${id}/resolve`, { method: 'POST', body: JSON.stringify(payload) }),

  getCustomerIntelligence: (id) => request(`/customers/${id}/intelligence`),
  getProactiveInsights: () => request('/insights/proactive'),
  askBusinessInsights: (payload) =>
    request('/insights/ask', { method: 'POST', body: JSON.stringify(payload) }),
  getChannelsStatus: () => request('/channels/status'),
  formatChannelReply: (payload) =>
    request('/channels/format', { method: 'POST', body: JSON.stringify(payload) }),
  dispatchChannelMessage: (payload) =>
    request('/channels/dispatch', { method: 'POST', body: JSON.stringify(payload) }),

  getKnowledgeBase: (q) =>
    request(`/knowledge-base${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  createKnowledgeBaseArticle: (payload) =>
    request('/knowledge-base', { method: 'POST', body: JSON.stringify(payload) }),
  updateKnowledgeBaseArticle: (id, payload) =>
    request(`/knowledge-base/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  uploadKnowledgeDocument: (payload) =>
    request('/knowledge-base/upload', { method: 'POST', body: JSON.stringify(payload) }),
  getKnowledgeDiagnostics: () => request('/knowledge-base/diagnostics'),

  getAdminOverview: () => request('/admin/overview'),
  updateSettings: (payload) =>
    request('/admin/settings', { method: 'POST', body: JSON.stringify(payload) }),
  exportBackup: () => request('/admin/export'),
  restoreBackup: (snapshot) =>
    request('/admin/restore', { method: 'POST', body: JSON.stringify({ snapshot }) }),
  getAnalytics: () => request('/analytics'),
  getActivityLogs: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.type) qs.set('type', params.type);
    if (params.customerId) qs.set('customerId', params.customerId);
    if (params.status) qs.set('status', params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/activity${suffix}`);
  },
};
