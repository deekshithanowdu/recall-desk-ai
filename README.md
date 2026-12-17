# RecallDesk AI

> **Your AI customer support agent that remembers every customer interaction across sessions.**

RecallDesk AI is a full-stack AI customer support platform powered by **Groq** (`openai/gpt-oss-120b`) and **Hindsight Persistent Memory** (`@vectorize-io/hindsight-client`). Each customer has an isolated Hindsight memory bank so the support agent recalls prior issues, order references, troubleshooting history, and evolving communication preferences across separate conversations.

---

## Problem Statement

Most customer support chatbots treat every conversation as a blank slate. Returning customers must repeatedly explain their order ID, prior complaints, and communication preferences, while support teams waste time re-triaging known issues and re-suggesting failed troubleshooting steps.

## Solution Overview

RecallDesk AI integrates **Hindsight** directly into the support agent loop:
1. **Recall**: Before generating a reply, the backend queries the customer's isolated Hindsight memory bank (`recalldesk_<customerId>`) for relevant past facts and preferences.
2. **Reason & Respond**: Groq (`openai/gpt-oss-120b` or `qwen/qwen3-32b`) combines the current message, recalled Hindsight memories, relevant Knowledge Base policy, and clearly labeled simulated order records to produce a personalized answer.
3. **Retain & Adapt**: Useful new facts, complaints, resolutions, and preference updates are extracted and persisted back to Hindsight (`client.retain()`), skipping trivial greetings.

---

## Architecture

```text
┌─────────────────────────────┐
│   React + Vite + Tailwind   │
│  Overview · Inbox · Memory  │
│  Benchmark · Analytics · KB │
└──────────────┬──────────────┘
               │ HTTP /api/*
               ▼
┌─────────────────────────────┐
│   Node.js + Express API     │
│  agents/supportAgent.js     │
├──────────────┬──────────────┤
│              │              │
▼              ▼              ▼
Hindsight      Groq API       Knowledge Base
Cloud / Local  (gpt-oss-120b) & Runtime Store
(recall/retain)               (logs/profiles)
```

---

## Key Features

- **Overview Dashboard**: Real-time counts for customers, returning customers, open/resolved conversations, retained/recalled memories, average AI latency, memory success rate, and live Backend/Groq/Hindsight connectivity indicators.
- **Support Inbox**: Customer search, conversation threads, AI typing indicator, issue classification (`Delivery`, `Payment`, `Refund`, `Product Quality`, `General Support`), sentiment detection, priority labels, `open`/`pending`/`resolved` status controls, smart reply suggestions, follow-up recommendations, and expandable Hindsight memory badges.
- **Customer Management**: Isolated per-customer profiles (`CUST001`, `CUST002`, `CUST003`), search & filtering, returning customer detection, communication preferences, previous complaints/resolutions, and clearly labeled simulated order records.
- **Memory Center**: Live Hindsight memory bank inspection (`listMemories`), category & status filters, semantic recall testing, manual note retention, and memory audit timeline.
- **Memory Benchmark**: Side-by-side live comparison (**Without Memory** vs **With Hindsight Memory**) displaying response time, memory retrieval time, relevant memory count, retrieved memories, and personalization differences.
- **Conversations**: Searchable cross-session history with customer/status filters, memories used per message, and one-click continuation in Support Inbox.
- **Analytics & System Logs**: Daily/weekly activity, common issue categories, API success/failure rates, and full stage-by-stage execution logs with automatic secret redaction.

---

## Technology Stack

- **Frontend**: React 19, Vite, Tailwind CSS, Lucide React, Fetch API
- **Backend**: Node.js, Express.js, `dotenv`, `groq-sdk`, `@vectorize-io/hindsight-client`
- **AI & Memory**: Groq LLM (`openai/gpt-oss-120b` / `qwen/qwen3-32b`), Hindsight (`https://api.hindsight.ai` or local Docker)

---

## Installation & Setup

### 1. Clone and Install Dependencies

```bash
cd backend
npm install

cd ../frontend
npm install
```

### 2. Configure Backend Environment Variables

Copy `backend/.env.example` to `backend/.env` and set your keys (never commit `backend/.env`):

```env
PORT=5000
FRONTEND_URL=http://localhost:5173

GROQ_API_KEY=your_actual_groq_key
GROQ_MODEL=openai/gpt-oss-120b

HINDSIGHT_API_URL=https://api.hindsight.ai
HINDSIGHT_BASE_URL=https://api.hindsight.ai
HINDSIGHT_API_KEY=your_actual_hindsight_key
HINDSIGHT_BANK_PREFIX=recalldesk
```

> To self-host Hindsight locally instead of using Hindsight Cloud, set `HINDSIGHT_API_URL=http://localhost:8888` and start Hindsight via Docker (`ghcr.io/vectorize-io/hindsight:latest`).

### 3. Run the Application

Terminal 1 (Backend on `http://localhost:5000`):
```bash
cd backend
npm run dev
```

Terminal 2 (Frontend on `http://localhost:5173`):
```bash
cd frontend
npm run dev
```

---

## Demo Scenario (Deekshitha · `CUST001` · `ORD1024`)

1. **Session 1**: `"My order ORD1024 is delayed. I prefer email updates."` → Agent acknowledges the delay and retains `ORD1024` + email preference in Hindsight.
2. **Session 2 (New Conversation)**: `"Can you remember my previous issue?"` → Agent recalls `ORD1024` and Deekshitha's email preference across sessions.
3. **Session 3 (New Conversation)**: `"Please send fewer updates."` → Agent updates Deekshitha's preference to fewer email updates and retains the change.
4. **Session 4 (New Conversation)**: `"What is my preferred communication method?"` → Agent recalls and confirms email updates with fewer notifications.

---

## Known Limitations

- Order statuses (`ORD1024`, `ORD2048`, `ORD3091`) are simulated demo records clearly marked in both the UI and AI system prompt; RecallDesk AI is not connected to live shipping carriers or payment gateways.
- Hindsight Cloud operations require active account credits; if credits are exhausted, RecallDesk AI logs and surfaces the exact error rather than simulating memory success.

---

## Author

- **Account / Name**: `deekshithanowdu` ([GitHub](https://github.com/deekshithanowdu))
- **Email**: `deekshithanowdu@gmail.com`
