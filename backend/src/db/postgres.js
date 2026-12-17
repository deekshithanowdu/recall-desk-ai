import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { env } from '../config/env.js';

const { Pool } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCHEMA_PATH = path.resolve(__dirname, 'schema.sql');

let pool = null;
let pgReady = false;
let pgError = null;

export function isPostgresConfigured() {
  return Boolean(env.databaseUrl);
}

export function getPostgresStatus() {
  return {
    configured: isPostgresConfigured(),
    connected: pgReady,
    mode: pgReady ? 'postgresql' : 'local_json_store',
    error: pgError,
  };
}

export async function initPostgresIfConfigured() {
  if (!env.databaseUrl) {
    return false;
  }
  try {
    pool = new Pool({
      connectionString: env.databaseUrl,
      connectionTimeoutMillis: 3000,
    });
    const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf-8');
    await pool.query(schemaSql);
    pgReady = true;
    pgError = null;
    return true;
  } catch (err) {
    pgReady = false;
    pgError = err?.message || 'PostgreSQL connection failed';
    return false;
  }
}

export async function syncStoreToPostgres(store) {
  if (!pool || !pgReady) return;
  try {
    for (const c of store.customers || []) {
      await pool.query(
        `INSERT INTO customers (id, bank_id, name, email, phone, tier, order_reference, preferences, simulated_orders, previous_complaints, notes, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         ON CONFLICT (id) DO UPDATE SET
           name=EXCLUDED.name, email=EXCLUDED.email, phone=EXCLUDED.phone, tier=EXCLUDED.tier,
           order_reference=EXCLUDED.order_reference, preferences=EXCLUDED.preferences,
           simulated_orders=EXCLUDED.simulated_orders, previous_complaints=EXCLUDED.previous_complaints,
           notes=EXCLUDED.notes, updated_at=EXCLUDED.updated_at`,
        [
          c.id,
          c.bankId,
          c.name,
          c.email,
          c.phone || '',
          c.tier || 'Standard',
          c.orderReference || '',
          JSON.stringify(c.preferences || {}),
          JSON.stringify(c.simulatedOrders || []),
          JSON.stringify(c.previousComplaints || []),
          JSON.stringify(c.notes || []),
          c.createdAt || new Date().toISOString(),
          c.updatedAt || new Date().toISOString(),
        ]
      );
    }

    for (const conv of store.conversations || []) {
      await pool.query(
        `INSERT INTO conversations (id, customer_id, title, status, priority, assigned_to, issue_category, intent, sentiment, frustration_detected, frustration_level, recurring_complaint, escalation_recommended, summary, reported_issues, messages, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
         ON CONFLICT (id) DO UPDATE SET
           title=EXCLUDED.title, status=EXCLUDED.status, priority=EXCLUDED.priority,
           assigned_to=EXCLUDED.assigned_to, issue_category=EXCLUDED.issue_category,
           intent=EXCLUDED.intent, sentiment=EXCLUDED.sentiment,
           frustration_detected=EXCLUDED.frustration_detected, frustration_level=EXCLUDED.frustration_level,
           recurring_complaint=EXCLUDED.recurring_complaint, escalation_recommended=EXCLUDED.escalation_recommended,
           summary=EXCLUDED.summary, reported_issues=EXCLUDED.reported_issues,
           messages=EXCLUDED.messages, updated_at=EXCLUDED.updated_at`,
        [
          conv.id,
          conv.customerId,
          conv.title,
          conv.status || 'open',
          conv.priority || 'Medium',
          conv.assignedTo || 'AI Agent',
          conv.issueCategory || 'General Support',
          conv.intent || 'General Inquiry',
          conv.sentiment || 'Neutral',
          Boolean(conv.frustrationDetected),
          conv.frustrationLevel || 'Low',
          Boolean(conv.recurringComplaint),
          Boolean(conv.escalationRecommended),
          conv.summary || '',
          JSON.stringify(conv.reportedIssues || []),
          JSON.stringify(conv.messages || []),
          conv.createdAt || new Date().toISOString(),
          conv.updatedAt || new Date().toISOString(),
        ]
      );
    }

    for (const art of store.knowledgeBase || []) {
      await pool.query(
        `INSERT INTO knowledge_base (id, category, title, summary, policy)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (id) DO UPDATE SET
           category=EXCLUDED.category, title=EXCLUDED.title, summary=EXCLUDED.summary, policy=EXCLUDED.policy`,
        [art.id, art.category, art.title, art.summary, art.policy]
      );
    }
  } catch (err) {
    pgError = err?.message || 'PostgreSQL sync warning';
  }
}
