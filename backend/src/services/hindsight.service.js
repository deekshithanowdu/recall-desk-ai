import { HindsightClient, recallResponseToPromptString } from '@vectorize-io/hindsight-client';
import { env } from '../config/env.js';
import { addActivityLog, addMemoryEvent } from '../data/store.js';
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

export async function recallMemories(customer, query) {
  const bankId = getCustomerBankId(customer);
  const startedAt = Date.now();

  addActivityLog({
    type: 'recall',
    operation: 'Hindsight Recall Started',
    status: 'info',
    customerId: customer.id,
    customerName: customer.name,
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
      operation: 'Hindsight Recall Succeeded',
      status: 'success',
      customerId: customer.id,
      customerName: customer.name,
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
      operation: 'Hindsight Recall Failed',
      status: 'error',
      customerId: customer.id,
      customerName: customer.name,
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
  { content, context, documentId, tags = [], category = 'General' }
) {
  const bankId = getCustomerBankId(customer);
  const startedAt = Date.now();

  addActivityLog({
    type: 'retain',
    operation: 'Hindsight Retain Started',
    status: 'info',
    customerId: customer.id,
    customerName: customer.name,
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
      operation: 'Hindsight Retain Succeeded',
      status: 'success',
      customerId: customer.id,
      customerName: customer.name,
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
      operation: 'Hindsight Retain Failed',
      status: 'error',
      customerId: customer.id,
      customerName: customer.name,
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
