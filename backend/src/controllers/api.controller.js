import { env, getServiceStatus } from '../config/env.js';
import { KNOWLEDGE_BASE_ARTICLES } from '../data/knowledgeBase.js';
import { addActivityLog, getStore, persistStore, resetDemoStore } from '../data/store.js';
import { handleSupportMessage, runMemoryComparison } from '../agents/supportAgent.js';
import { checkGroqHealth } from '../services/groq.service.js';
import { getPostgresStatus } from '../db/postgres.js';
import {
  analyzeCustomerMemoriesIntelligence,
  checkHindsightHealth,
  ensureCustomerBank,
  getBankConfiguration,
  getCustomerBankId,
  listCustomerMemories,
  recallMemories,
  reflectCustomerMemories,
  retainMemory,
} from '../services/hindsight.service.js';

export async function getHealth(req, res) {
  const [hindsight, groq] = await Promise.all([
    checkHindsightHealth(),
    checkGroqHealth(true),
  ]);
  const store = getStore();
  const latestMemoryOp = store.activityLogs.find(
    (l) => (l.type === 'recall' || l.type === 'retain') && (l.status === 'success' || l.status === 'error')
  );
  const latestLlmOp = store.activityLogs.find(
    (l) => l.type === 'llm' && (l.status === 'success' || l.status === 'error')
  );

  const hindsightOperationError =
    latestMemoryOp?.status === 'error' ? latestMemoryOp.detail : null;
  const groqOperationError =
    latestLlmOp?.status === 'error' ? latestLlmOp.detail : null;

  const status = getServiceStatus();
  res.json({
    ok: true,
    service: 'RecallDesk AI Backend',
    timestamp: new Date().toISOString(),
    ...status,
    database: getPostgresStatus(),
    groqConfigured: groq.connected,
    groq: {
      ...groq,
      operationError: groqOperationError,
    },
    hindsight: {
      ...hindsight,
      operationError: hindsightOperationError,
    },
  });
}

export async function postResetDemo(req, res) {
  const store = resetDemoStore();
  addActivityLog({
    type: 'session',
    operation: 'Workspace Reset',
    status: 'info',
    customerId: 'SYSTEM',
    customerName: 'System',
    detail: 'Reset workspace data to initial baseline profiles.',
  });
  res.json({ ok: true, store });
}

export function getCustomers(req, res) {
  const store = getStore();
  res.json({ customers: store.customers });
}

export async function createCustomer(req, res) {
  const { name, email, phone, orderReference, tier } = req.body || {};
  if (!name?.trim()) {
    return res.status(400).json({ error: 'Customer name is required.' });
  }

  const store = getStore();
  const nextNum = store.customers.length + 1;
  const id = `CUST${String(nextNum).padStart(3, '0')}`;
  const now = new Date().toISOString();
  const customer = {
    id,
    bankId: `${env.hindsightBankPrefix}_${id.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}`,
    name: name.trim(),
    email: (email || `${name.trim().toLowerCase().replace(/[^a-z0-9]/g, '')}@gmail.com`).trim(),
    phone: (phone || '').trim(),
    tier: tier || 'Standard',
    orderReference: (orderReference || '').trim().toUpperCase(),
    simulatedOrders: orderReference
      ? [
          {
            orderId: orderReference.trim().toUpperCase(),
            item: 'Support Demo Item',
            simulatedStatus: 'Processing (Simulated)',
            simulatedEta: '3-5 business days (Simulated)',
            lastUpdated: now,
            isSimulated: true,
            disclaimer: 'Simulated demo order status — not connected to live carrier systems.',
          },
        ]
      : [],
    preferences: {
      channel: 'Not set yet',
      notificationFrequency: 'Not set yet',
      responseStyle: 'Balanced',
      language: 'English',
    },
    previousComplaints: [],
    notes: [],
    createdAt: now,
    updatedAt: now,
  };

  store.customers.push(customer);
  persistStore();
  await ensureCustomerBank(customer);

  addActivityLog({
    type: 'session',
    operation: 'Customer Created',
    status: 'info',
    customerId: customer.id,
    customerName: customer.name,
    detail: `Created customer profile ${customer.name} (${customer.id})`,
  });

  res.status(201).json({ customer });
}

export function getCustomerById(req, res) {
  const store = getStore();
  const customer = store.customers.find((c) => c.id === req.params.id);
  if (!customer) {
    return res.status(404).json({ error: 'Customer not found.' });
  }
  const conversations = store.conversations.filter((c) => c.customerId === customer.id);
  const memoryEvents = store.memoryEvents.filter((m) => m.customerId === customer.id);
  res.json({ customer, conversations, memoryEvents });
}

export function updateCustomer(req, res) {
  const store = getStore();
  const customer = store.customers.find((c) => c.id === req.params.id);
  if (!customer) {
    return res.status(404).json({ error: 'Customer not found.' });
  }

  const { name, email, phone, orderReference, preferences } = req.body || {};
  if (name) customer.name = name.trim();
  if (email) customer.email = email.trim();
  if (phone !== undefined) customer.phone = phone.trim();
  if (orderReference !== undefined) customer.orderReference = orderReference.trim();
  if (preferences) {
    customer.preferences = { ...customer.preferences, ...preferences };
  }
  customer.updatedAt = new Date().toISOString();
  persistStore();

  res.json({ customer });
}

export function getConversations(req, res) {
  const store = getStore();
  const { customerId, status } = req.query;
  let items = store.conversations;
  if (customerId) items = items.filter((c) => c.customerId === customerId);
  if (status && status !== 'all') items = items.filter((c) => c.status === status);
  res.json({ conversations: items });
}

export function createConversation(req, res) {
  const { customerId, title } = req.body || {};
  const store = getStore();
  const customer = store.customers.find((c) => c.id === customerId);
  if (!customer) {
    return res.status(404).json({ error: 'Customer not found.' });
  }

  const now = new Date().toISOString();
  const conversation = {
    id: `CONV-${Date.now()}`,
    customerId: customer.id,
    title: title?.trim() || `Support Session (${new Date().toLocaleTimeString()})`,
    status: 'open',
    priority: 'Medium',
    issueCategory: 'General Support',
    sentiment: 'Neutral',
    reportedIssues: [],
    createdAt: now,
    updatedAt: now,
    messages: [],
  };

  store.conversations.unshift(conversation);
  persistStore();

  addActivityLog({
    type: 'session',
    operation: 'Conversation Created',
    status: 'info',
    customerId: customer.id,
    customerName: customer.name,
    detail: `Started new support session ${conversation.id}`,
  });

  res.status(201).json({ conversation });
}

export function updateConversation(req, res) {
  const store = getStore();
  const conversation = store.conversations.find((c) => c.id === req.params.id);
  if (!conversation) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }

  const { status, priority, issueCategory, assignedTo, channel } = req.body || {};
  if (status && ['open', 'pending', 'resolved'].includes(status)) {
    conversation.status = status;
  }
  if (priority && ['Low', 'Medium', 'High', 'Urgent'].includes(priority)) {
    conversation.priority = priority;
  }
  if (issueCategory) {
    conversation.issueCategory = issueCategory;
  }
  if (assignedTo !== undefined) {
    conversation.assignedTo = assignedTo;
  }
  if (channel && ['web_chat', 'voice', 'email', 'whatsapp', 'instagram', 'messenger'].includes(channel)) {
    conversation.channel = channel;
  }
  conversation.updatedAt = new Date().toISOString();
  persistStore();

  res.json({ conversation });
}

export function getConversationById(req, res) {
  const store = getStore();
  const conversation = store.conversations.find((c) => c.id === req.params.id);
  if (!conversation) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }
  res.json({ conversation });
}

export async function postChatMessage(req, res) {
  const { customerId, conversationId, message, model, useMemory = true, channel = 'web_chat' } =
    req.body || {};
  if (!customerId || !message?.trim()) {
    return res.status(400).json({ error: 'customerId and message are required.' });
  }

  try {
    const result = await handleSupportMessage({
      customerId,
      conversationId,
      message: message.trim(),
      model: model || env.groqModel,
      useMemory,
      channel,
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to generate AI response.' });
  }
}

export async function postCompareResponses(req, res) {
  const { customerId, message, model } = req.body || {};
  if (!customerId || !message?.trim()) {
    return res.status(400).json({ error: 'customerId and message are required.' });
  }

  try {
    const result = await runMemoryComparison({
      customerId,
      message: message.trim(),
      model: model || env.groqModel,
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to run benchmark.' });
  }
}

export async function getCustomerMemories(req, res) {
  const store = getStore();
  const customer = store.customers.find((c) => c.id === req.params.customerId);
  if (!customer) {
    return res.status(404).json({ error: 'Customer not found.' });
  }

  const hindsightMemories = await listCustomerMemories(customer, {
    limit: 50,
    q: req.query.q,
  });
  const analyzed = analyzeCustomerMemoriesIntelligence(hindsightMemories.items || [], customer);
  const memoryEvents = store.memoryEvents.filter((e) => e.customerId === customer.id);

  res.json({
    customer,
    bankId: getCustomerBankId(customer),
    hindsight: {
      ...hindsightMemories,
      items: analyzed.items,
    },
    diagnostics: analyzed.diagnostics,
    memoryEvents,
  });
}

export async function postRecallQuery(req, res) {
  const store = getStore();
  const customer = store.customers.find((c) => c.id === req.params.customerId);
  if (!customer) {
    return res.status(404).json({ error: 'Customer not found.' });
  }
  const { query } = req.body || {};
  if (!query?.trim()) {
    return res.status(400).json({ error: 'query is required.' });
  }

  const recall = await recallMemories(customer, query.trim());
  res.json(recall);
}

export async function postRetainNote(req, res) {
  const store = getStore();
  const customer = store.customers.find((c) => c.id === req.params.customerId);
  if (!customer) {
    return res.status(404).json({ error: 'Customer not found.' });
  }
  const { content, context, category } = req.body || {};
  if (!content?.trim()) {
    return res.status(400).json({ error: 'content is required.' });
  }

  const retain = await retainMemory(customer, {
    content: content.trim(),
    context: context || 'Manual agent memory note',
    category: category || 'General',
    tags: ['manual_note', customer.id.toLowerCase()],
  });
  res.json(retain);
}

export function getBenchmarks(req, res) {
  const store = getStore();
  res.json({ benchmarks: store.benchmarkHistory || [] });
}

export async function postReflectMemory(req, res) {
  const store = getStore();
  const customer = store.customers.find((c) => c.id === req.params.customerId);
  if (!customer) {
    return res.status(404).json({ error: 'Customer not found.' });
  }
  const { query } = req.body || {};
  if (!query?.trim()) {
    return res.status(400).json({ error: 'query is required.' });
  }
  const result = await reflectCustomerMemories(customer, query.trim());
  res.json(result);
}

export async function getCustomerBankConfig(req, res) {
  const store = getStore();
  const customer = store.customers.find((c) => c.id === req.params.customerId);
  if (!customer) {
    return res.status(404).json({ error: 'Customer not found.' });
  }
  const result = await getBankConfiguration(customer);
  res.json(result);
}

export function getKnowledgeBase(req, res) {
  const store = getStore();
  const list = store.knowledgeBase || KNOWLEDGE_BASE_ARTICLES;
  const q = (req.query.q || '').trim().toLowerCase();
  const articles = q
    ? list.filter((a) =>
        `${a.title} ${a.category} ${a.summary} ${a.policy}`.toLowerCase().includes(q)
      )
    : list;
  res.json({ articles });
}

export function createKnowledgeBaseArticle(req, res) {
  const { title, category, summary, policy } = req.body || {};
  if (!title?.trim() || !policy?.trim()) {
    return res.status(400).json({ error: 'title and policy are required.' });
  }
  const store = getStore();
  if (!Array.isArray(store.knowledgeBase)) {
    store.knowledgeBase = [...KNOWLEDGE_BASE_ARTICLES];
  }
  const article = {
    id: `KB-${String(store.knowledgeBase.length + 1).padStart(2, '0')}`,
    category: (category || 'General Support').trim(),
    title: title.trim(),
    summary: (summary || policy).trim(),
    policy: policy.trim(),
  };
  store.knowledgeBase.unshift(article);
  persistStore();
  res.status(201).json({ article });
}

export function updateKnowledgeBaseArticle(req, res) {
  const store = getStore();
  const list = store.knowledgeBase || [];
  const article = list.find((a) => a.id === req.params.id);
  if (!article) {
    return res.status(404).json({ error: 'Article not found.' });
  }
  const { title, category, summary, policy } = req.body || {};
  if (title) article.title = title.trim();
  if (category) article.category = category.trim();
  if (summary) article.summary = summary.trim();
  if (policy) article.policy = policy.trim();
  persistStore();
  res.json({ article });
}

export function getAnalytics(req, res) {
  const store = getStore();
  const totalCustomers = store.customers.length;
  const totalConversations = store.conversations.length;

  const pendingConversations = store.conversations.filter((c) => c.status === 'pending').length;
  const resolvedConversations = store.conversations.filter((c) => c.status === 'resolved').length;
  // Normalize any non-pending/non-resolved conversation to open so open + pending + resolved === total
  const openConversations = totalConversations - pendingConversations - resolvedConversations;

  const conversationsPerCustomer = {};
  for (const conv of store.conversations) {
    conversationsPerCustomer[conv.customerId] =
      (conversationsPerCustomer[conv.customerId] || 0) + 1;
  }
  const returningCustomers = Object.values(conversationsPerCustomer).filter((n) => n > 1).length;

  const allComplaints = store.customers.flatMap((c) => c.previousComplaints || []);
  const resolvedIssues = allComplaints.filter((c) => c.status === 'resolved').length;
  const unresolvedIssues = allComplaints.filter((c) => c.status !== 'resolved').length;

  const issueCounts = {};
  for (const conv of store.conversations) {
    const cat = conv.issueCategory || 'General Support';
    issueCounts[cat] = (issueCounts[cat] || 0) + 1;
  }
  for (const c of allComplaints) {
    const cat = c.category || categorizeIssue(c.issue);
    if (!store.conversations.some((conv) => conv.customerId === c.customerId)) {
      issueCounts[cat] = (issueCounts[cat] || 0) + 1;
    }
  }

  const commonComplaints = Object.entries(issueCounts)
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const recallOutcomes = store.activityLogs.filter(
    (l) => l.type === 'recall' && (l.status === 'success' || l.status === 'error')
  );
  const retainOutcomes = store.activityLogs.filter(
    (l) => l.type === 'retain' && (l.status === 'success' || l.status === 'error')
  );
  const llmOutcomes = store.activityLogs.filter(
    (l) => l.type === 'llm' && (l.status === 'success' || l.status === 'error')
  );

  const successfulRecalls = recallOutcomes.filter((l) => l.status === 'success').length;
  const failedRecalls = recallOutcomes.filter((l) => l.status === 'error').length;
  const successfulRetains = retainOutcomes.filter((l) => l.status === 'success').length;
  const failedRetains = retainOutcomes.filter((l) => l.status === 'error').length;

  const memoryTotalOps = successfulRecalls + failedRecalls + successfulRetains + failedRetains;
  const memorySuccessOps = successfulRecalls + successfulRetains;
  const memoryFailedOps = failedRecalls + failedRetains;

  let memorySuccessRate = null;
  if (memoryTotalOps > 0) {
    const rawPct = (memorySuccessOps / memoryTotalOps) * 100;
    memorySuccessRate =
      memoryFailedOps > 0 ? Math.min(99.9, Math.floor(rawPct * 10) / 10) : 100;
  }

  const groqSuccessOps = llmOutcomes.filter((l) => l.status === 'success').length;
  const groqFailedOps = llmOutcomes.filter((l) => l.status === 'error').length;
  let groqSuccessRate = null;
  if (llmOutcomes.length > 0) {
    const rawGroqPct = (groqSuccessOps / llmOutcomes.length) * 100;
    groqSuccessRate =
      groqFailedOps > 0 ? Math.min(99.9, Math.floor(rawGroqPct * 10) / 10) : 100;
  }

  const assistantMessages = store.conversations
    .flatMap((c) => c.messages || [])
    .filter((m) => m.role === 'assistant');

  const groqDurations = assistantMessages
    .filter((m) => typeof m.durationMs === 'number')
    .map((m) => m.durationMs);
  const averageGroqGenerationMs =
    groqDurations.length > 0
      ? Math.round(groqDurations.reduce((a, b) => a + b, 0) / groqDurations.length)
      : null;

  const agentTurnDurations = assistantMessages
    .filter((m) => typeof m.totalDurationMs === 'number')
    .map((m) => m.totalDurationMs);
  const averageAgentProcessingMs =
    agentTurnDurations.length > 0
      ? Math.round(agentTurnDurations.reduce((a, b) => a + b, 0) / agentTurnDurations.length)
      : null;

  const recallDurations = recallOutcomes
    .filter((l) => typeof l.durationMs === 'number')
    .map((l) => l.durationMs);
  const averageHindsightRecallMs =
    recallDurations.length > 0
      ? Math.round(recallDurations.reduce((a, b) => a + b, 0) / recallDurations.length)
      : null;

  const retainDurations = retainOutcomes
    .filter((l) => typeof l.durationMs === 'number')
    .map((l) => l.durationMs);
  const averageHindsightRetainMs =
    retainDurations.length > 0
      ? Math.round(retainDurations.reduce((a, b) => a + b, 0) / retainDurations.length)
      : null;

  const errorLogs = store.activityLogs.filter((l) => l.status === 'error');
  const hindsightErrorLogs = store.activityLogs.filter(
    (l) => (l.type === 'recall' || l.type === 'retain') && l.status === 'error'
  );

  const lastSuccessfulRetain = retainOutcomes.find((l) => l.status === 'success') || null;
  const lastSuccessfulRecall = recallOutcomes.find((l) => l.status === 'success') || null;

  const customerNameById = Object.fromEntries(store.customers.map((c) => [c.id, c.name]));
  const memoryTimeline = (store.memoryEvents || []).slice(0, 15).map((evt) => ({
    ...evt,
    customerName: evt.customerName || customerNameById[evt.customerId] || evt.customerId,
  }));

  const recentTraces = (store.executionTraces || []).slice(0, 5);
  const latestTrace = recentTraces[0] || null;

  // Daily conversation activity (last 7 days computed from conversation createdAt)
  const dayBuckets = {};
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dayBuckets[key] = {
      date: key,
      label: d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
      conversations: 0,
      messages: 0,
    };
  }
  for (const conv of store.conversations) {
    const key = (conv.createdAt || '').slice(0, 10);
    if (dayBuckets[key]) {
      dayBuckets[key].conversations += 1;
      dayBuckets[key].messages += conv.messages?.length || 0;
    }
  }
  const dailyActivity = Object.values(dayBuckets);

  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const newCustomers = store.customers.filter(
    (c) => new Date(c.createdAt || 0).getTime() >= sevenDaysAgo
  ).length;
  const monthlyConversations = store.conversations.filter(
    (c) => new Date(c.createdAt || 0).getTime() >= thirtyDaysAgo
  ).length;

  const sentimentDistribution = { Positive: 0, Neutral: 0, Negative: 0 };
  for (const conv of store.conversations) {
    const sent = conv.sentiment || 'Neutral';
    if (sentimentDistribution[sent] !== undefined) {
      sentimentDistribution[sent] += 1;
    } else {
      sentimentDistribution.Neutral += 1;
    }
  }

  const totalComplaints = resolvedIssues + unresolvedIssues;
  const issueResolutionRate =
    totalComplaints > 0 ? Math.round((resolvedIssues / totalComplaints) * 100) : null;

  const firstResponseSamples = store.conversations
    .map((c) => c.firstResponseMs)
    .filter((v) => typeof v === 'number');
  const firstResponseTimeMs =
    firstResponseSamples.length > 0
      ? Math.round(firstResponseSamples.reduce((a, b) => a + b, 0) / firstResponseSamples.length)
      : averageGroqGenerationMs;

  const resolvedSamples = store.conversations.filter((c) => c.status === 'resolved' && c.createdAt);
  const resolutionDurationsMin = resolvedSamples
    .map((c) => {
      const end = new Date(c.resolvedAt || c.updatedAt || c.createdAt).getTime();
      const start = new Date(c.createdAt).getTime();
      return Math.max(1, Math.round((end - start) / 60000));
    })
    .filter((n) => Number.isFinite(n));
  const avgResolutionMinutes =
    resolutionDurationsMin.length > 0
      ? Math.round(resolutionDurationsMin.reduce((a, b) => a + b, 0) / resolutionDurationsMin.length)
      : null;

  const fcrResolved = resolvedSamples.filter(
    (c) => (c.messages || []).filter((m) => m.role === 'user').length <= 1 && !(c.reopenedCount > 0)
  ).length;
  const firstContactResolutionRate =
    resolvedSamples.length > 0 ? Math.round((fcrResolved / resolvedSamples.length) * 100) : null;

  const nowMs = Date.now();
  const slaTracked = store.conversations.filter((c) => c.slaDeadlineAt);
  const slaBreachedCount = slaTracked.filter(
    (c) => c.status !== 'resolved' && new Date(c.slaDeadlineAt).getTime() < nowMs
  ).length;
  const slaComplianceRate =
    slaTracked.length > 0
      ? Math.round(((slaTracked.length - slaBreachedCount) / slaTracked.length) * 100)
      : null;

  const ticketResolutionRate =
    totalConversations > 0 ? Math.round((resolvedConversations / totalConversations) * 100) : null;
  const recurringComplaintsCount = store.conversations.filter((c) => c.recurringComplaint).length;
  const pendingApprovalsCount = (store.pendingApprovals || []).filter(
    (a) => a.status === 'pending'
  ).length;

  res.json({
    summary: {
      totalCustomers,
      newCustomers,
      totalConversations,
      monthlyConversations,
      openConversations,
      pendingConversations,
      resolvedConversations,
      returningCustomers,
      resolvedIssues,
      unresolvedIssues,
      issueResolutionRate,
      ticketResolutionRate,
      firstResponseTimeMs,
      avgResolutionMinutes,
      firstContactResolutionRate,
      slaComplianceRate,
      slaBreachedCount,
      recurringComplaintsCount,
      pendingApprovalsCount,
      tokenUsage: store.tokenUsage || { promptTokens: 0, completionTokens: 0, totalTokens: 0, requests: 0 },
      successfulRetains,
      failedRetains,
      successfulRecalls,
      failedRecalls,
      attemptedMemoryOps: memoryTotalOps,
      totalMemoriesRetained: successfulRetains,
      totalMemoryRecalls: successfulRecalls,
      memorySuccessRate,
      groqSuccessRate,
      averageResponseTimeMs: averageGroqGenerationMs,
      averageGroqGenerationMs,
      averageHindsightRecallMs,
      averageHindsightRetainMs,
      averageAgentProcessingMs,
      totalErrors: errorLogs.length,
    },
    hindsightStatusSummary: {
      lastSuccessfulRetain,
      lastSuccessfulRecall,
      recentErrors: hindsightErrorLogs.slice(0, 5),
    },
    memoryTimeline,
    latestTrace,
    recentTraces,
    commonComplaints,
    sentimentDistribution,
    dailyActivity,
    customerBreakdown: store.customers.map((c) => ({
      id: c.id,
      name: c.name,
      conversations: conversationsPerCustomer[c.id] || 0,
      openIssues: (c.previousComplaints || []).filter((i) => i.status !== 'resolved').length,
      resolvedIssues: (c.previousComplaints || []).filter((i) => i.status === 'resolved').length,
      preferredChannel: c.preferences?.channel || 'Not set',
    })),
  });
}

function categorizeIssue(text) {
  const lower = (text || '').toLowerCase();
  if (lower.includes('delay') || lower.includes('shipping') || lower.includes('late')) {
    return 'Delivery';
  }
  if (lower.includes('invoice') || lower.includes('billing') || lower.includes('tax')) {
    return 'Payment';
  }
  if (lower.includes('hdmi') || lower.includes('defect') || lower.includes('broken')) {
    return 'Product Quality';
  }
  return 'General Support';
}

export function getActivityLogs(req, res) {
  const store = getStore();
  const { type, customerId, status } = req.query;
  let logs = store.activityLogs;
  if (type && type !== 'all') {
    logs = logs.filter((l) => l.type === type);
  }
  if (customerId && customerId !== 'all') {
    logs = logs.filter((l) => l.customerId === customerId);
  }
  if (status && status !== 'all') {
    logs = logs.filter((l) => l.status === status);
  }
  res.json({ logs });
}
