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
  compareResponses: (payload) =>
    request('/chat/compare', { method: 'POST', body: JSON.stringify(payload) }),
  getBenchmarks: () => request('/chat/benchmarks'),

  getCustomerMemories: (customerId, q) =>
    request(`/memories/${customerId}${q ? `?q=${encodeURIComponent(q)}` : ''}`),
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
  getBankConfig: (customerId) => request(`/memories/${customerId}/config`),

  getKnowledgeBase: (q) =>
    request(`/knowledge-base${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  createKnowledgeBaseArticle: (payload) =>
    request('/knowledge-base', { method: 'POST', body: JSON.stringify(payload) }),
  updateKnowledgeBaseArticle: (id, payload) =>
    request(`/knowledge-base/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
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
