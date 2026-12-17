-- RecallDesk AI PostgreSQL Schema
-- Stores structured application data alongside Hindsight persistent AI memory.

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  bank_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  tier TEXT DEFAULT 'Standard',
  order_reference TEXT DEFAULT '',
  preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  simulated_orders JSONB NOT NULL DEFAULT '[]'::jsonb,
  previous_complaints JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  priority TEXT NOT NULL DEFAULT 'Medium',
  assigned_to TEXT DEFAULT 'AI Agent',
  issue_category TEXT DEFAULT 'General Support',
  intent TEXT DEFAULT 'General Inquiry',
  sentiment TEXT DEFAULT 'Neutral',
  frustration_detected BOOLEAN DEFAULT FALSE,
  frustration_level TEXT DEFAULT 'Low',
  recurring_complaint BOOLEAN DEFAULT FALSE,
  escalation_recommended BOOLEAN DEFAULT FALSE,
  summary TEXT DEFAULT '',
  reported_issues JSONB NOT NULL DEFAULT '[]'::jsonb,
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS memory_events (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  customer_name TEXT,
  bank_id TEXT,
  action TEXT NOT NULL,
  category TEXT DEFAULT 'General',
  status TEXT DEFAULT 'success',
  source TEXT DEFAULT 'hindsight',
  summary TEXT NOT NULL,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  operation TEXT,
  status TEXT NOT NULL,
  customer_id TEXT,
  customer_name TEXT,
  conversation_id TEXT,
  bank_id TEXT,
  detail TEXT NOT NULL,
  duration_ms INTEGER,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS execution_traces (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  customer_name TEXT,
  conversation_id TEXT,
  total_duration_ms INTEGER,
  groq_duration_ms INTEGER,
  status TEXT NOT NULL,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS benchmark_history (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  query TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS knowledge_base (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  policy TEXT NOT NULL
);
