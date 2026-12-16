import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { KNOWLEDGE_BASE_ARTICLES } from './knowledgeBase.js';
import { createInitialSeedData } from './seedData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORE_PATH = path.resolve(__dirname, 'runtime-store.json');

function loadStore() {
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.executionTraces)) parsed.executionTraces = [];
      if (!Array.isArray(parsed.memoryEvents)) parsed.memoryEvents = [];
      if (!Array.isArray(parsed.activityLogs)) parsed.activityLogs = [];
      if (!Array.isArray(parsed.benchmarkHistory)) parsed.benchmarkHistory = [];
      if (!Array.isArray(parsed.knowledgeBase)) {
        parsed.knowledgeBase = [...KNOWLEDGE_BASE_ARTICLES];
      }
      return parsed;
    } catch {
      // Fall back to fresh seed data if runtime file is corrupted
    }
  }
  const initial = createInitialSeedData();
  initial.knowledgeBase = [...KNOWLEDGE_BASE_ARTICLES];
  saveStore(initial);
  return initial;
}

function saveStore(data) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

const store = loadStore();

export function getStore() {
  return store;
}

export function persistStore() {
  saveStore(store);
}

export function resetDemoStore() {
  const fresh = createInitialSeedData();
  store.customers = fresh.customers;
  store.conversations = fresh.conversations;
  store.memoryEvents = fresh.memoryEvents;
  store.activityLogs = fresh.activityLogs;
  store.executionTraces = fresh.executionTraces;
  store.benchmarkHistory = fresh.benchmarkHistory || [];
  store.knowledgeBase = [...KNOWLEDGE_BASE_ARTICLES];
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
