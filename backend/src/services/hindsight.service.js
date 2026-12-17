import { HindsightClient, recallResponseToPromptString } from '@vectorize-io/hindsight-client';
import { env } from '../config/env.js';
import { addActivityLog, addAuditLog, addMemoryEvent, getStore } from '../data/store.js';
import { redactSecrets } from './groq.service.js';

function createClient() {
  const options = {
    baseUrl: env.hindsightApiUrl,
  };
  if (env.hindsightApiKey) {
    options.apiKey = env.hindsightApiKey;
  }
  return new HindsightClient(options);
}

export function getCustomerBankId(customer) {
  if (customer?.bankId) return customer.bankId;
  const safeId = String(customer?.id || 'unknown').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  return `${env.hindsightBankPrefix}_${safeId}`;
}

export async function checkHindsightHealth() {
  const startedAt = Date.now();
  try {
    const client = createClient();
    const version = await client.getVersion({
      signal: AbortSignal.timeout(3000),
    });
    return {
      connected: true,
      url: env.hindsightApiUrl,
      version,
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      connected: false,
      url: env.hindsightApiUrl,
      error: redactSecrets(error?.message || 'Unable to reach Hindsight server'),
      latencyMs: Date.now() - startedAt,
    };
  }
}

export async function ensureCustomerBank(customer) {
  const bankId = getCustomerBankId(customer);
  try {
    const client = createClient();
    await client.createBank(bankId, {
      name: `RecallDesk Customer: ${customer.name} (${customer.id})`,
      retainMission:
        'Extract durable customer support facts: order references, reported issues, troubleshooting steps already tried, resolutions, and communication preferences (channel, frequency, response length, language). Update preferences when newer messages override old ones.',
      reflectMission:
        'Provide concise, accurate customer support context highlighting active issues, prior troubleshooting, and current communication preferences.',
      enableObservations: true,
      signal: AbortSignal.timeout(5000),
    });
    return { ok: true, bankId };
  } catch (error) {
    return {
      ok: false,
      bankId,
      error: redactSecrets(error?.message || 'Bank initialization failed'),
    };
  }
}

export async function recallMemories(customer, query, conversationId = null) {
  const bankId = getCustomerBankId(customer);
  const startedAt = Date.now();

  addActivityLog({
    type: 'recall',
    operation: 'Hindsight recall started',
    status: 'info',
    customerId: customer.id,
    customerName: customer.name,
    conversationId,
    bankId,
    detail: `Querying Hindsight bank ${bankId} for relevant memories.`,
  });

  try {
    const client = createClient();
    await ensureCustomerBank(customer);

    const response = await client.recall(bankId, query, {
      maxTokens: 1200,
      budget: 'mid',
      includeEntities: true,
      trace: true,
      signal: AbortSignal.timeout(10000),
    });

    const results = response?.results || [];
    const promptContext = results.length > 0 ? recallResponseToPromptString(response) : '';
    const durationMs = Date.now() - startedAt;

    addMemoryEvent({
      customerId: customer.id,
      customerName: customer.name,
      bankId,
      action: 'recall',
      category: 'Retrieval',
      status: 'success',
      source: 'hindsight',
      summary: `Recalled ${results.length} memory unit(s) for query: "${query.slice(0, 80)}"`,
      durationMs,
    });

    addActivityLog({
      type: 'recall',
      operation: 'Hindsight recall succeeded',
      status: 'success',
      customerId: customer.id,
      customerName: customer.name,
      conversationId,
      bankId,
      detail: `Retrieved ${results.length} relevant memory unit(s) for "${query.slice(0, 72)}"`,
      durationMs,
      metadata: {
        count: results.length,
        memories: results.map((r) => ({ id: r.id, type: r.type, text: r.text })),
      },
    });

    return {
      connected: true,
      bankId,
      results,
      promptContext,
      entities: response?.entities || null,
      durationMs,
      error: null,
    };
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const message = redactSecrets(error?.message || 'Hindsight recall request failed');

    addMemoryEvent({
      customerId: customer.id,
      customerName: customer.name,
      bankId,
      action: 'recall',
      category: 'Retrieval',
      status: 'error',
      source: 'hindsight',
      summary: `Recall failed (${message}) for query: "${query.slice(0, 80)}"`,
      durationMs,
    });

    addActivityLog({
      type: 'recall',
      operation: 'Hindsight recall failed',
      status: 'error',
      customerId: customer.id,
      customerName: customer.name,
      conversationId,
      bankId,
      detail: `Hindsight recall error: ${message}`,
      durationMs,
    });

    return {
      connected: false,
      bankId,
      results: [],
      promptContext: '',
      entities: null,
      durationMs,
      error: message,
    };
  }
}

export async function retainMemory(
  customer,
  { content, context, documentId, conversationId = null, tags = [], category = 'General' }
) {
  const bankId = getCustomerBankId(customer);
  const startedAt = Date.now();

  addActivityLog({
    type: 'retain',
    operation: 'Hindsight retain started',
    status: 'info',
    customerId: customer.id,
    customerName: customer.name,
    conversationId,
    bankId,
    detail: `Persisting ${category} memory into Hindsight bank ${bankId}.`,
  });

  try {
    const client = createClient();
    await ensureCustomerBank(customer);

    const response = await client.retain(bankId, content, {
      timestamp: new Date().toISOString(),
      context: context || `Customer support interaction with ${customer.name} (${customer.id})`,
      documentId,
      tags,
      metadata: {
        customerId: customer.id,
        customerName: customer.name,
        category,
      },
      async: false,
      signal: AbortSignal.timeout(15000),
    });

    const durationMs = Date.now() - startedAt;

    addMemoryEvent({
      customerId: customer.id,
      customerName: customer.name,
      bankId,
      action: 'retain',
      category,
      status: 'success',
      source: 'hindsight',
      summary: content,
      tags,
      documentId,
      durationMs,
    });

    addActivityLog({
      type: 'retain',
      operation: 'Hindsight retain succeeded',
      status: 'success',
      customerId: customer.id,
      customerName: customer.name,
      conversationId,
      bankId,
      detail: `Stored ${category} memory (${response?.items_count ?? 1} unit) into ${bankId}`,
      durationMs,
      metadata: {
        documentId,
        category,
        tags,
        itemsCount: response?.items_count ?? 1,
      },
    });

    return {
      connected: true,
      bankId,
      response,
      durationMs,
      error: null,
    };
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const message = redactSecrets(error?.message || 'Hindsight retain request failed');

    addMemoryEvent({
      customerId: customer.id,
      customerName: customer.name,
      bankId,
      action: 'retain',
      category,
      status: 'error',
      source: 'hindsight',
      summary: `Failed to retain (${message}): ${content}`,
      tags,
      documentId,
      durationMs,
    });

    addActivityLog({
      type: 'retain',
      operation: 'Hindsight retain failed',
      status: 'error',
      customerId: customer.id,
      customerName: customer.name,
      conversationId,
      bankId,
      detail: `Hindsight retain error: ${message}`,
      durationMs,
    });

    return {
      connected: false,
      bankId,
      response: null,
      durationMs,
      error: message,
    };
  }
}

export async function listCustomerMemories(customer, { limit = 50, q } = {}) {
  const bankId = getCustomerBankId(customer);
  try {
    const client = createClient();
    const res = await client.listMemories(bankId, {
      limit,
      offset: 0,
      ...(q ? { q } : {}),
      signal: AbortSignal.timeout(6000),
    });

    return {
      connected: true,
      bankId,
      items: res?.items || [],
      total: res?.total ?? (res?.items?.length || 0),
      error: null,
    };
  } catch (error) {
    return {
      connected: false,
      bankId,
      items: [],
      total: 0,
      error: redactSecrets(error?.message || 'Unable to list memories from Hindsight server'),
    };
  }
}

export async function reflectCustomerMemories(customer, query) {
  const bankId = getCustomerBankId(customer);
  const startedAt = Date.now();
  try {
    const client = createClient();
    await ensureCustomerBank(customer);
    const res = await client.reflect(bankId, query, {
      context: `Customer support reflection for ${customer.name} (${customer.id})`,
      includeFacts: true,
      signal: AbortSignal.timeout(15000),
    });
    const durationMs = Date.now() - startedAt;

    addMemoryEvent({
      customerId: customer.id,
      customerName: customer.name,
      bankId,
      action: 'reflect',
      category: 'Reasoning',
      status: 'success',
      source: 'hindsight',
      summary: res?.text || 'Reflection completed.',
      durationMs,
    });

    addActivityLog({
      type: 'recall',
      operation: 'Hindsight Reflect Succeeded',
      status: 'success',
      customerId: customer.id,
      customerName: customer.name,
      bankId,
      detail: `Hindsight Reflect synthesized reasoning for "${query.slice(0, 64)}"`,
      durationMs,
    });

    return {
      connected: true,
      bankId,
      text: res?.text || '',
      basedOn: res?.based_on || null,
      durationMs,
      error: null,
    };
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const message = redactSecrets(error?.message || 'Hindsight reflect failed');
    addActivityLog({
      type: 'recall',
      operation: 'Hindsight Reflect Failed',
      status: 'error',
      customerId: customer.id,
      customerName: customer.name,
      bankId,
      detail: `Hindsight reflect error: ${message}`,
      durationMs,
    });
    return {
      connected: false,
      bankId,
      text: '',
      basedOn: null,
      durationMs,
      error: message,
    };
  }
}

export async function getBankConfiguration(customer) {
  const bankId = getCustomerBankId(customer);
  try {
    const client = createClient();
    const res = await client.getBankConfig(bankId, { signal: AbortSignal.timeout(4000) });
    return { connected: true, bankId, config: res?.config || {}, overrides: res?.overrides || {} };
  } catch (error) {
    return {
      connected: false,
      bankId,
      config: null,
      error: redactSecrets(error?.message || 'Unable to load bank config'),
    };
  }
}

export async function deleteCustomerMemoryDocument(customer, documentId) {
  const bankId = getCustomerBankId(customer);
  const startedAt = Date.now();
  try {
    const client = createClient();
    await client.deleteDocument(bankId, documentId, { signal: AbortSignal.timeout(8000) });
    const durationMs = Date.now() - startedAt;

    addMemoryEvent({
      customerId: customer.id,
      customerName: customer.name,
      bankId,
      action: 'delete',
      category: 'Correction',
      status: 'success',
      source: 'hindsight',
      documentId,
      summary: `Deleted Hindsight document ${documentId}`,
      durationMs,
    });
    addAuditLog({
      action: 'memory_deleted',
      customerId: customer.id,
      detail: `Deleted Hindsight memory document ${documentId} from ${bankId}`,
    });
    return { connected: true, bankId, documentId, durationMs };
  } catch (error) {
    const message = redactSecrets(error?.message || 'Unable to delete document');
    addActivityLog({
      type: 'retain',
      operation: 'Hindsight delete failed',
      status: 'error',
      customerId: customer.id,
      customerName: customer.name,
      bankId,
      detail: `Delete failed for ${documentId}: ${message}`,
      durationMs: Date.now() - startedAt,
    });
    return { connected: false, bankId, documentId, error: message };
  }
}

export async function correctCustomerMemory(
  customer,
  { documentId = null, oldText = '', correctedText, category = 'Correction' }
) {
  let deleted = null;
  if (documentId) {
    deleted = await deleteCustomerMemoryDocument(customer, documentId);
  }
  const retainRes = await retainMemory(customer, {
    content: `[CUSTOMER MEMORY CORRECTION]\nSupersedes: ${oldText || 'Previous record'}\nVerified Fact: ${correctedText}`,
    context: `Admin/agent memory correction for ${customer.name} (${customer.id})`,
    documentId: `CORR-${Date.now()}`,
    category,
    tags: ['memory_correction', customer.id.toLowerCase(), category.toLowerCase()],
  });
  addAuditLog({
    action: 'memory_corrected',
    customerId: customer.id,
    detail: `Corrected memory (${oldText?.slice(0, 48) || 'prior'} -> ${correctedText.slice(0, 64)})`,
  });
  return { deleted, retain: retainRes };
}

export function analyzeCustomerMemoriesIntelligence(items = [], customer = null) {
  const store = getStore();
  const expirationDays = store.systemSettings?.memoryExpirationDays || 180;
  const now = Date.now();
  const seenNormalized = new Map();
  const preferenceEntries = [];
  const conflicts = [];
  const duplicates = [];
  const outdated = [];

  const enriched = items.map((item, idx) => {
    const text = String(item.text || item.content || '');
    const lower = text.toLowerCase();
    const norm = lower.replace(/[^a-z0-9]+/g, ' ').trim();
    const createdAt = item.created_at || item.occurred_start || item.mentioned_at || null;
    const ageDays = createdAt ? Math.floor((now - new Date(createdAt).getTime()) / 86400000) : 0;

    // Duplicate detection (prefix or exact normalized overlap)
    const sig = norm.slice(0, 90);
    let isDuplicate = false;
    if (sig.length > 20 && seenNormalized.has(sig)) {
      isDuplicate = true;
      duplicates.push({
        id: item.id || `dup-${idx}`,
        text: text.slice(0, 120),
        duplicateOf: seenNormalized.get(sig),
      });
    } else if (sig.length > 20) {
      seenNormalized.set(sig, item.id || `mem-${idx}`);
    }

    // Importance score (1-100 heuristic grounded in factual content)
    let importance = 50;
    if (/(ord\d+|complaint|defect|delay|broken|refund|invoice|escalation)/i.test(text)) {
      importance += 30;
    }
    if (/(prefer|email|sms|phone|fewer|concise|brief|short|language)/i.test(text)) {
      importance += 20;
    }
    if (isDuplicate) importance -= 25;
    if (ageDays > expirationDays) importance -= 20;
    importance = Math.max(10, Math.min(100, importance));

    // Preference conflict detection
    if (/(fewer|less frequent|reduce|email|sms|phone|short|concise|detailed)/i.test(lower)) {
      preferenceEntries.push({
        id: item.id || `pref-${idx}`,
        text,
        createdAt,
        mentionsFewer: /(fewer|less frequent|minimal|only critical|reduce)/i.test(lower),
        mentionsNormal: /(normal|regular|all updates|daily)/i.test(lower),
        mentionsEmail: /\bemail\b/i.test(lower),
        mentionsSms: /\bsms\b|\btext message\b/i.test(lower),
        mentionsPhone: /\bphone\b|\bcall\b/i.test(lower),
      });
    }

    const isExpired = ageDays > expirationDays;
    if (isExpired) {
      outdated.push({
        id: item.id || `old-${idx}`,
        reason: `Exceeds ${expirationDays}-day retention policy (${ageDays}d old)`,
        text: text.slice(0, 120),
      });
    }

    return {
      ...item,
      importanceScore: importance,
      isDuplicate,
      isExpired,
      ageDays,
    };
  });

  // Check conflicting notification frequency or channel across memories vs latest customer profile
  const hasFewer = preferenceEntries.some((p) => p.mentionsFewer);
  const hasNormal = preferenceEntries.some((p) => p.mentionsNormal);
  if (hasFewer && hasNormal) {
    conflicts.push({
      field: 'Notification Frequency',
      olderValue: 'Regular / Normal updates',
      resolvedValue: customer?.preferences?.notificationFrequency || 'Fewer notifications',
      explanation:
        'Newer preference ("fewer updates") supersedes earlier regular update requests; latest preference is prioritized.',
    });
  }
  const channels = new Set();
  for (const p of preferenceEntries) {
    if (p.mentionsEmail) channels.add('Email');
    if (p.mentionsSms) channels.add('SMS');
    if (p.mentionsPhone) channels.add('Phone');
  }
  if (channels.size > 1) {
    conflicts.push({
      field: 'Preferred Channel',
      olderValue: Array.from(channels).join(' / '),
      resolvedValue: customer?.preferences?.channel || 'Latest selected channel',
      explanation: `Multiple channels appeared in history (${Array.from(channels).join(', ')}); latest verified channel takes precedence.`,
    });
  }

  return {
    items: enriched,
    diagnostics: {
      totalAnalyzed: items.length,
      conflicts,
      duplicatesCount: duplicates.length,
      duplicates: duplicates.slice(0, 10),
      outdatedCount: outdated.length,
      outdated: outdated.slice(0, 10),
      expirationPolicyDays: expirationDays,
    },
  };
}
