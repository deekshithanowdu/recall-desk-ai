import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { syncStoreToPostgres } from '../db/postgres.js';
import { KNOWLEDGE_BASE_ARTICLES } from './knowledgeBase.js';
import { createInitialSeedData } from './seedData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORE_PATH = path.resolve(__dirname, 'runtime-store.json');

const DEFAULT_TEAM_MEMBERS = [
  { id: 'AGT-AI', name: 'RecallDesk AI Agent', role: 'AI Responder', permissions: ['recall', 'retain', 'draft_reply', 'classify'], active: true },
  { id: 'AGT-01', name: 'Sahithi Admin', role: 'Support Admin', permissions: ['manage_team', 'approve_actions', 'delete_memory', 'backup_restore'], active: true },
  { id: 'AGT-02', name: 'Tier 2 Specialist', role: 'Human Agent', permissions: ['takeover', 'internal_notes', 'resolve_ticket', 'approve_actions'], active: true },
  { id: 'AGT-03', name: 'Billing Ops', role: 'Billing Specialist', permissions: ['takeover', 'internal_notes', 'refund_review'], active: true },
];

const DEFAULT_SETTINGS = {
  memoryExpirationDays: 180,
  autoRetainEnabled: true,
  conflictAutoResolve: true,
  requireApprovalForSensitiveActions: true,
  slaTargetMinutes: { Urgent: 30, High: 120, Medium: 480, Low: 1440 },
};

function ensureStoreShape(parsed) {
  if (!Array.isArray(parsed.executionTraces)) parsed.executionTraces = [];
  if (!Array.isArray(parsed.memoryEvents)) parsed.memoryEvents = [];
  if (!Array.isArray(parsed.activityLogs)) parsed.activityLogs = [];
  if (!Array.isArray(parsed.benchmarkHistory)) parsed.benchmarkHistory = [];
  if (!Array.isArray(parsed.simulatorHistory)) parsed.simulatorHistory = [];
  if (!Array.isArray(parsed.pendingApprovals)) parsed.pendingApprovals = [];
  if (!Array.isArray(parsed.auditLogs)) parsed.auditLogs = [];
  if (!Array.isArray(parsed.businessInsightsHistory)) parsed.businessInsightsHistory = [];
  if (!Array.isArray(parsed.teamMembers)) parsed.teamMembers = [...DEFAULT_TEAM_MEMBERS];
  if (!parsed.tokenUsage || typeof parsed.tokenUsage !== 'object') {
    parsed.tokenUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0, requests: 0, byModel: {} };
  }
  if (!parsed.systemSettings || typeof parsed.systemSettings !== 'object') {
    parsed.systemSettings = { ...DEFAULT_SETTINGS };
  }
  if (!Array.isArray(parsed.knowledgeBase)) {
    parsed.knowledgeBase = [...KNOWLEDGE_BASE_ARTICLES];
  }
  return parsed;
}

function loadStore() {
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      return ensureStoreShape(JSON.parse(raw));
    } catch {
      // Fall back to fresh seed data if runtime file is corrupted
    }
  }
  const initial = ensureStoreShape(createInitialSeedData());
  saveStore(initial);
  return initial;
}

function saveStore(data) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  syncStoreToPostgres(data).catch(() => {});
}

const store = loadStore();

export function getStore() {
  return store;
}

export function persistStore() {
  saveStore(store);
}

export function resetDemoStore() {
  const fresh = ensureStoreShape(createInitialSeedData());
  store.customers = fresh.customers;
  store.conversations = fresh.conversations;
  store.memoryEvents = fresh.memoryEvents;
  store.activityLogs = fresh.activityLogs;
  store.executionTraces = fresh.executionTraces;
  store.benchmarkHistory = fresh.benchmarkHistory || [];
  store.simulatorHistory = [];
  store.pendingApprovals = [];
  store.auditLogs = [];
  store.businessInsightsHistory = [];
  store.tokenUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0, requests: 0, byModel: {} };
  store.teamMembers = [...DEFAULT_TEAM_MEMBERS];
  store.systemSettings = { ...DEFAULT_SETTINGS };
  store.knowledgeBase = [...KNOWLEDGE_BASE_ARTICLES];
  saveStore(store);
  return store;
}

export function addAuditLog(entry) {
  if (!Array.isArray(store.auditLogs)) store.auditLogs = [];
  const log = {
    id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actor: 'System',
    role: 'Admin',
    ...entry,
  };
  store.auditLogs.unshift(log);
  if (store.auditLogs.length > 200) store.auditLogs = store.auditLogs.slice(0, 200);
  saveStore(store);
  return log;
}

export function recordTokenUsage(model, usage) {
  if (!usage) return;
  if (!store.tokenUsage) {
    store.tokenUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0, requests: 0, byModel: {} };
  }
  const p = Number(usage.prompt_tokens || 0);
  const c = Number(usage.completion_tokens || 0);
  const t = Number(usage.total_tokens || p + c);
  store.tokenUsage.promptTokens += p;
  store.tokenUsage.completionTokens += c;
  store.tokenUsage.totalTokens += t;
  store.tokenUsage.requests += 1;
  if (model) {
    if (!store.tokenUsage.byModel[model]) {
      store.tokenUsage.byModel[model] = { requests: 0, totalTokens: 0 };
    }
    store.tokenUsage.byModel[model].requests += 1;
    store.tokenUsage.byModel[model].totalTokens += t;
  }
  saveStore(store);
}

export function addPendingApproval(entry) {
  if (!Array.isArray(store.pendingApprovals)) store.pendingApprovals = [];
  const item = {
    id: `APR-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    status: 'pending',
    createdAt: new Date().toISOString(),
    ...entry,
  };
  store.pendingApprovals.unshift(item);
  if (store.pendingApprovals.length > 50) store.pendingApprovals = store.pendingApprovals.slice(0, 50);
  saveStore(store);
  return item;
}

export function addSimulatorEntry(entry) {
  if (!Array.isArray(store.simulatorHistory)) store.simulatorHistory = [];
  store.simulatorHistory.unshift(entry);
  if (store.simulatorHistory.length > 25) store.simulatorHistory = store.simulatorHistory.slice(0, 25);
  saveStore(store);
  return entry;
}

export function restoreStoreBackup(snapshot) {
  if (!snapshot || typeof snapshot !== 'object' || !Array.isArray(snapshot.customers)) {
    throw new Error('Invalid backup snapshot: missing customers array');
  }
  const restored = ensureStoreShape(snapshot);
  Object.assign(store, restored);
  saveStore(store);
  return store;
}

export function addBenchmarkEntry(entry) {
  if (!Array.isArray(store.benchmarkHistory)) {
    store.benchmarkHistory = [];
  }
  store.benchmarkHistory.unshift(entry);
  if (store.benchmarkHistory.length > 30) {
    store.benchmarkHistory = store.benchmarkHistory.slice(0, 30);
  }
  saveStore(store);
  return entry;
}

export function addActivityLog(entry) {
  const log = {
    id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  store.activityLogs.unshift(log);
  if (store.activityLogs.length > 300) {
    store.activityLogs = store.activityLogs.slice(0, 300);
  }
  saveStore(store);
  return log;
}

export function addMemoryEvent(entry) {
  const evt = {
    id: `MEM-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  store.memoryEvents.unshift(evt);
  if (store.memoryEvents.length > 300) {
    store.memoryEvents = store.memoryEvents.slice(0, 300);
  }
  saveStore(store);
  return evt;
}

export function addExecutionTrace(trace) {
  if (!Array.isArray(store.executionTraces)) {
    store.executionTraces = [];
  }
  store.executionTraces.unshift(trace);
  if (store.executionTraces.length > 50) {
    store.executionTraces = store.executionTraces.slice(0, 50);
  }
  saveStore(store);
  return trace;
}
