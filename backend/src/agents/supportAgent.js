import { env } from '../config/env.js';
import { matchKnowledgeBase } from '../data/knowledgeBase.js';
import {
  addActivityLog,
  addBenchmarkEntry,
  addExecutionTrace,
  addMemoryEvent,
  getStore,
  persistStore,
} from '../data/store.js';
import {
  extractCustomerInsights,
  generateSupportReply,
  redactSecrets,
} from '../services/groq.service.js';
import { recallMemories, retainMemory } from '../services/hindsight.service.js';

function buildMemoryAwareSystemPrompt({ customer, recalledPromptContext, kbArticles = [] }) {
  const simulatedOrdersText = (customer.simulatedOrders || [])
    .map(
      (o) =>
        `- Order ${o.orderId} (${o.item}): Status = "${o.simulatedStatus}", ETA = "${o.simulatedEta}" [SIMULATED DEMO DATA — not a live carrier lookup]`
    )
    .join('\n');

  const complaintsText = (customer.previousComplaints || [])
    .map(
      (c) =>
        `- [${c.status.toUpperCase()}] ${c.issue}${
          c.troubleshootingTried?.length ? ` | Already tried: ${c.troubleshootingTried.join(', ')}` : ''
        }${c.resolution ? ` | Resolution/Note: ${c.resolution}` : ''}`
    )
    .join('\n');

  const kbText = kbArticles
    .map((a) => `- [${a.category}] ${a.title}: ${a.policy}`)
    .join('\n');

  return `You are RecallDesk AI, an intelligent, empathetic business customer support agent powered by Hindsight persistent memory.

CUSTOMER PROFILE:
- Customer ID: ${customer.id}
- Name: ${customer.name}
- Known Order Reference: ${customer.orderReference || 'Unknown'}
- Current Communication Preferences:
  * Preferred Channel: ${customer.preferences?.channel || 'Not specified'}
  * Notification Frequency: ${customer.preferences?.notificationFrequency || 'Not specified'}
  * Response Style: ${customer.preferences?.responseStyle || 'Balanced'}
  * Language: ${customer.preferences?.language || 'English'}

SIMULATED ORDER RECORDS (IMPORTANT: These are simulated demo records; if you mention status or ETA, clearly note it is simulated demo order info and never claim access to real live shipping carriers or real refunds):
${simulatedOrdersText || '- No simulated orders on file.'}

KNOWN PREVIOUS COMPLAINTS & TROUBLESHOOTING:
${complaintsText || '- None recorded yet.'}

RECALLED PERSISTENT MEMORIES FROM HINDSIGHT:
${recalledPromptContext || 'No prior Hindsight memories were retrieved for this query yet.'}

${kbText ? `RELEVANT SUPPORT POLICY / KNOWLEDGE BASE:\n${kbText}\n` : ''}
AGENT BEHAVIOR RULES:
1. Lead directly with a clear, plain-language answer (2–4 concise sentences unless the customer specifically asks for detailed steps). Do not use raw Markdown syntax like **asterisks** or noisy bullet clutter.
2. Ground your response in the recalled Hindsight memories and customer profile so the customer never repeats themselves.
3. Do NOT ask for information already recalled or known (such as order ID or previously stated preferences).
4. Strictly respect the customer's communication preferences (e.g., if they prefer short/concise responses, keep your reply brief; if they ask for fewer updates or email updates, explicitly confirm and honor both).
5. Never re-suggest troubleshooting steps that already failed in previous interactions.
6. Never invent live shipping statuses, real refunds, or external business actions.
7. Ask a concise follow-up question ONLY if essential information is genuinely missing.`;
}

function buildStatelessSystemPrompt() {
  return `You are a generic customer support chatbot with NO persistent memory across sessions and NO access to customer profile history or stored preferences.
Respond politely based ONLY on the current message. If the customer references an issue, order, or preference not explicitly stated in this single message, ask them to provide those details.`;
}

function applyInsightsToCustomer(customer, insights) {
  const changes = [];
  const now = new Date().toISOString();

  if (insights.channel && insights.channel !== customer.preferences.channel) {
    changes.push(`channel: "${customer.preferences.channel}" → "${insights.channel}"`);
    customer.preferences.channel = insights.channel;
  }
  if (
    insights.notificationFrequency &&
    insights.notificationFrequency !== customer.preferences.notificationFrequency
  ) {
    changes.push(
      `notificationFrequency: "${customer.preferences.notificationFrequency}" → "${insights.notificationFrequency}"`
    );
    customer.preferences.notificationFrequency = insights.notificationFrequency;
  }
  if (insights.responseStyle && insights.responseStyle !== customer.preferences.responseStyle) {
    changes.push(`responseStyle: "${customer.preferences.responseStyle}" → "${insights.responseStyle}"`);
    customer.preferences.responseStyle = insights.responseStyle;
  }
  if (insights.language && insights.language !== customer.preferences.language) {
    changes.push(`language: "${customer.preferences.language}" → "${insights.language}"`);
    customer.preferences.language = insights.language;
  }
  if (insights.orderReference && insights.orderReference !== customer.orderReference) {
    changes.push(`orderReference: "${customer.orderReference || 'None'}" → "${insights.orderReference}"`);
    customer.orderReference = insights.orderReference;
  }

  if (insights.newComplaint) {
    const duplicate = customer.previousComplaints.find(
      (c) => c.issue.toLowerCase() === insights.newComplaint.toLowerCase()
    );
    if (!duplicate) {
      customer.previousComplaints.unshift({
        id: `CMP-${Date.now().toString().slice(-4)}`,
        issue: insights.newComplaint.slice(0, 180),
        category: insights.issueCategory || 'General Support',
        status: insights.resolvedComplaint ? 'resolved' : 'open',
        reportedAt: now,
        troubleshootingTried: insights.troubleshootingStep ? [insights.troubleshootingStep] : [],
        resolution: insights.resolvedComplaint ? 'Resolved during AI support session' : '',
      });
      changes.push('recorded new complaint');
    }
  } else if (insights.resolvedComplaint && customer.previousComplaints.length > 0) {
    const openItem = customer.previousComplaints.find((c) => c.status !== 'resolved');
    if (openItem) {
      openItem.status = 'resolved';
      openItem.resolution = 'Marked resolved by customer in conversation';
      changes.push(`resolved complaint ${openItem.id}`);
    }
  }

  if (insights.memorySummary && insights.shouldRetain && !customer.notes.includes(insights.memorySummary)) {
    customer.notes.unshift(insights.memorySummary);
    if (customer.notes.length > 15) customer.notes = customer.notes.slice(0, 15);
  }

  if (changes.length > 0) {
    customer.updatedAt = now;
    addActivityLog({
      type: 'preference_update',
      operation: 'Adaptive Preference Sync',
      status: 'info',
      customerId: customer.id,
      customerName: customer.name,
      detail: `Updated customer profile: ${changes.join('; ')}`,
    });
    addMemoryEvent({
      customerId: customer.id,
      customerName: customer.name,
      bankId: customer.bankId,
      action: 'update',
      category: 'Preference',
      status: 'success',
      source: 'profile_sync',
      summary: `Profile updated: ${changes.join('; ')}`,
    });
  }

  persistStore();
  return changes;
}

export async function handleSupportMessage({
  customerId,
  conversationId,
  message,
  model = env.groqModel,
  useMemory = true,
}) {
  const turnStartedAt = Date.now();
  const store = getStore();
  const customer = store.customers.find((c) => c.id === customerId);
  if (!customer) {
    throw new Error(`Customer not found: ${customerId}`);
  }

  const traceSteps = [
    {
      step: 'Customer message received',
      status: 'completed',
      timestamp: new Date().toISOString(),
      detail: `Received "${message.slice(0, 80)}${message.length > 80 ? '...' : ''}"`,
    },
    {
      step: 'Customer identified',
      status: 'completed',
      timestamp: new Date().toISOString(),
      detail: `Identified ${customer.name} (${customer.id}) · Bank ${customer.bankId}`,
    },
  ];

  addActivityLog({
    type: 'session',
    operation: 'Customer Message Received',
    status: 'info',
    customerId: customer.id,
    customerName: customer.name,
    detail: `Identified customer ${customer.name} (${customer.id}); incoming message length ${message.length} chars.`,
  });

  let conversation = conversationId
    ? store.conversations.find((c) => c.id === conversationId && c.customerId === customerId)
    : null;

  if (!conversation) {
    const now = new Date().toISOString();
    conversation = {
      id: `CONV-${Date.now()}`,
      customerId: customer.id,
      title: message.slice(0, 56) + (message.length > 56 ? '...' : ''),
      status: 'open',
      priority: 'Medium',
      assignedTo: 'AI Agent',
      issueCategory: 'General Support',
      sentiment: 'Neutral',
      summary: '',
      reportedIssues: [],
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
    store.conversations.unshift(conversation);
    addActivityLog({
      type: 'session',
      operation: 'Conversation Created',
      status: 'info',
      customerId: customer.id,
      customerName: customer.name,
      detail: `Started new conversation ${conversation.id}`,
    });
  }

  const userMsgObj = {
    id: `MSG-${Date.now()}-u`,
    role: 'user',
    content: message,
    timestamp: new Date().toISOString(),
  };
  conversation.messages.push(userMsgObj);
  conversation.updatedAt = userMsgObj.timestamp;
  persistStore();

  // 1. HINDSIGHT RECALL
  let recallData = {
    connected: false,
    bankId: customer.bankId,
    results: [],
    promptContext: '',
    durationMs: 0,
    error: null,
  };

  if (useMemory) {
    traceSteps.push({
      step: 'Hindsight recall started',
      status: 'completed',
      timestamp: new Date().toISOString(),
      detail: `Querying bank ${customer.bankId}`,
    });
    recallData = await recallMemories(customer, message);
    traceSteps.push({
      step: recallData.connected ? 'Hindsight recall succeeded' : 'Hindsight recall failed',
      status: recallData.connected ? 'completed' : 'failed',
      timestamp: new Date().toISOString(),
      durationMs: recallData.durationMs,
      detail: recallData.connected
        ? `Retrieved ${recallData.results.length} memory unit(s)`
        : recallData.error,
    });
  } else {
    traceSteps.push({
      step: 'Hindsight recall skipped',
      status: 'skipped',
      timestamp: new Date().toISOString(),
      detail: 'Memory disabled for this request',
    });
  }

  // 2. KNOWLEDGE BASE + PROMPT + GROQ GENERATION
  const kbArticles = matchKnowledgeBase(
    message,
    conversation.issueCategory,
    store.knowledgeBase
  );
  const systemPrompt = useMemory
    ? buildMemoryAwareSystemPrompt({
        customer,
        recalledPromptContext: recallData.promptContext,
        kbArticles,
      })
    : buildStatelessSystemPrompt();

  const recentHistory = conversation.messages.slice(-8).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  addActivityLog({
    type: 'llm',
    operation: 'Groq Generation Started',
    status: 'info',
    customerId: customer.id,
    customerName: customer.name,
    detail: `Dispatching prompt to Groq (${model}) with ${recallData.results.length} recalled memory item(s).`,
  });
  traceSteps.push({
    step: 'Groq response generation started',
    status: 'completed',
    timestamp: new Date().toISOString(),
    detail: `Model ${model} with ${recallData.results.length} recalled memory item(s)`,
  });

  let llmResult;
  try {
    llmResult = await generateSupportReply({
      model,
      messages: [{ role: 'system', content: systemPrompt }, ...recentHistory],
    });

    addActivityLog({
      type: 'llm',
      operation: 'Groq Generation Succeeded',
      status: 'success',
      customerId: customer.id,
      customerName: customer.name,
      detail: `Groq (${llmResult.model}) generated response in ${llmResult.durationMs}ms (${
        useMemory ? 'memory enabled' : 'memory disabled'
      })`,
      durationMs: llmResult.durationMs,
    });
    traceSteps.push({
      step: 'Groq response generated',
      status: 'completed',
      timestamp: new Date().toISOString(),
      durationMs: llmResult.durationMs,
      detail: `Model ${llmResult.model} responded in ${llmResult.durationMs}ms`,
    });
  } catch (error) {
    addActivityLog({
      type: 'llm',
      operation: 'Groq Generation Failed',
      status: 'error',
      customerId: customer.id,
      customerName: customer.name,
      detail: `Groq LLM error: ${redactSecrets(error.message)}`,
    });
    traceSteps.push({
      step: 'Groq generation failed',
      status: 'failed',
      timestamp: new Date().toISOString(),
      detail: redactSecrets(error.message),
    });
    addExecutionTrace({
      id: `TRC-${Date.now()}`,
      timestamp: new Date().toISOString(),
      customerId: customer.id,
      customerName: customer.name,
      conversationId: conversation.id,
      totalDurationMs: Date.now() - turnStartedAt,
      groqDurationMs: null,
      status: 'failed',
      steps: traceSteps,
    });
    throw error;
  }

  // 3. INSIGHT EXTRACTION & HINDSIGHT RETAIN
  let retainResult = null;
  let retainSkipped = false;
  let profileChanges = [];
  let insights = null;

  if (useMemory) {
    insights = await extractCustomerInsights({
      customer,
      userMessage: message,
      assistantReply: llmResult.content,
    });

    userMsgObj.sentiment = insights.sentiment;
    conversation.issueCategory = insights.issueCategory || conversation.issueCategory;
    conversation.sentiment = insights.sentiment || conversation.sentiment;
    conversation.frustrationDetected = Boolean(insights.frustrationDetected);
    conversation.frustrationLevel = insights.frustrationLevel || 'Low';
    conversation.priority = insights.priority || conversation.priority;
    conversation.summary = insights.memorySummary || conversation.summary;

    const priorOpenCount = (customer.previousComplaints || []).length;
    const isRecurringComplaint =
      priorOpenCount > 0 &&
      (insights.newComplaint !== null ||
        /again|previous|still|same issue|recurring/i.test(message));
    conversation.recurringComplaint = Boolean(isRecurringComplaint);

    const resolvedList = (customer.previousComplaints || [])
      .filter((c) => c.status === 'resolved')
      .map((c) => c.resolution || c.issue);
    conversation.previousResolutionsRecognized = resolvedList;

    profileChanges = applyInsightsToCustomer(customer, insights);
    if (insights.newComplaint && !conversation.reportedIssues.includes(insights.newComplaint)) {
      conversation.reportedIssues.push(insights.newComplaint.slice(0, 120));
    }
    if (insights.resolvedComplaint) {
      conversation.status = 'resolved';
    }

    if (insights.shouldRetain) {
      traceSteps.push({
        step: 'Hindsight retain started',
        status: 'completed',
        timestamp: new Date().toISOString(),
        detail: `Persisting ${insights.memoryCategory || 'General'} memory into ${customer.bankId}`,
      });
      const retainDocument = [
        `Customer: ${customer.name} (${customer.id})`,
        `Category: ${insights.memoryCategory || 'General'} | Issue Type: ${insights.issueCategory}`,
        `Session: ${conversation.id}`,
        `Customer Message: ${message}`,
        `Support Agent Reply: ${llmResult.content}`,
        customer.orderReference ? `Active Order Reference: ${customer.orderReference}` : null,
        customer.preferences?.channel && customer.preferences.channel !== 'Not set yet'
          ? `Current Preferred Channel: ${customer.preferences.channel}`
          : null,
        customer.preferences?.notificationFrequency &&
        customer.preferences.notificationFrequency !== 'Not set yet'
          ? `Current Notification Frequency: ${customer.preferences.notificationFrequency}`
          : null,
        customer.preferences?.responseStyle
          ? `Current Response Style: ${customer.preferences.responseStyle}`
          : null,
        insights.newComplaint ? `Reported Issue: ${insights.newComplaint}` : null,
      ]
        .filter(Boolean)
        .join('\n');

      retainResult = await retainMemory(customer, {
        content: retainDocument,
        context: `RecallDesk AI support conversation ${conversation.id} with ${customer.name}`,
        documentId: `${conversation.id}_${Date.now()}`,
        category: insights.memoryCategory || 'General',
        tags: [
          'customer_support',
          customer.id.toLowerCase(),
          conversation.id.toLowerCase(),
          (insights.memoryCategory || 'general').toLowerCase(),
        ],
      });
      traceSteps.push({
        step: retainResult.connected ? 'Hindsight retain succeeded' : 'Hindsight retain failed',
        status: retainResult.connected ? 'completed' : 'failed',
        timestamp: new Date().toISOString(),
        durationMs: retainResult.durationMs,
        detail: retainResult.connected
          ? `Retained ${insights.memoryCategory || 'General'} memory`
          : retainResult.error,
      });
    } else {
      retainSkipped = true;
      addActivityLog({
        type: 'retain',
        operation: 'Hindsight Retain Skipped',
        status: 'warning',
        customerId: customer.id,
        customerName: customer.name,
        bankId: customer.bankId,
        detail: 'Skipped Hindsight retain: message contained no durable customer facts or preferences.',
      });
      traceSteps.push({
        step: 'Hindsight retain skipped',
        status: 'skipped',
        timestamp: new Date().toISOString(),
        detail: 'No durable facts or preferences detected',
      });
    }
  } else {
    traceSteps.push({
      step: 'Hindsight retain skipped',
      status: 'skipped',
      timestamp: new Date().toISOString(),
      detail: 'Memory disabled for this request',
    });
  }

  const totalDurationMs = Date.now() - turnStartedAt;

  addExecutionTrace({
    id: `TRC-${Date.now()}`,
    timestamp: new Date().toISOString(),
    customerId: customer.id,
    customerName: customer.name,
    conversationId: conversation.id,
    totalDurationMs,
    groqDurationMs: llmResult.durationMs,
    status: traceSteps.some((s) => s.status === 'failed') ? 'partial_error' : 'completed',
    steps: traceSteps,
  });

  addActivityLog({
    type: 'session',
    operation: 'Turn Completed',
    status: 'success',
    customerId: customer.id,
    customerName: customer.name,
    detail: `Completed support turn for ${conversation.id} in ${totalDurationMs}ms.`,
    durationMs: totalDurationMs,
  });

  const assistantMsgObj = {
    id: `MSG-${Date.now()}-a`,
    role: 'assistant',
    content: llmResult.content,
    timestamp: new Date().toISOString(),
    model: llmResult.model,
    durationMs: llmResult.durationMs,
    totalDurationMs,
    mode: useMemory ? 'with_memory' : 'without_memory',
    issueCategory: insights?.issueCategory || conversation.issueCategory,
    sentiment: insights?.sentiment || conversation.sentiment,
    frustrationDetected: Boolean(insights?.frustrationDetected),
    frustrationLevel: insights?.frustrationLevel || 'Low',
    recurringComplaint: Boolean(conversation.recurringComplaint),
    previousResolutionsRecognized: conversation.previousResolutionsRecognized || [],
    suggestedReplies: insights?.suggestedReplies || [],
    followUpRecommendation: insights?.followUpRecommendation || null,
    kbUsed: kbArticles.map((a) => ({ id: a.id, title: a.title, category: a.category })),
    recalledMemories: (recallData.results || []).map((r) => ({
      id: r.id,
      type: r.type || 'fact',
      text: r.text,
      context: r.context || null,
    })),
    hindsightRecallConnected: recallData.connected,
    hindsightRecallDurationMs: recallData.durationMs,
    hindsightRecallError: recallData.error,
    hindsightRetainConnected: retainResult ? retainResult.connected : null,
    hindsightRetainSkipped: retainSkipped,
    hindsightRetainError: retainResult ? retainResult.error : null,
    profileChanges,
  };

  conversation.messages.push(assistantMsgObj);
  conversation.updatedAt = assistantMsgObj.timestamp;
  persistStore();

  return {
    conversation,
    customer,
    userMessage: userMsgObj,
    assistantMessage: assistantMsgObj,
    recall: recallData,
    retain: retainResult,
    retainSkipped,
    profileChanges,
  };
}

export async function runMemoryComparison({ customerId, message, model = env.groqModel }) {
  const store = getStore();
  const customer = store.customers.find((c) => c.id === customerId);
  if (!customer) {
    throw new Error(`Customer not found: ${customerId}`);
  }

  const recallData = await recallMemories(customer, message);
  const kbArticles = matchKnowledgeBase(message, null, store.knowledgeBase);

  const memoryPrompt = buildMemoryAwareSystemPrompt({
    customer,
    recalledPromptContext: recallData.promptContext,
    kbArticles,
  });
  const statelessPrompt = buildStatelessSystemPrompt();

  const [withoutMemoryRes, withMemoryRes] = await Promise.all([
    generateSupportReply({
      model,
      messages: [
        { role: 'system', content: statelessPrompt },
        { role: 'user', content: message },
      ],
    }),
    generateSupportReply({
      model,
      messages: [
        { role: 'system', content: memoryPrompt },
        { role: 'user', content: message },
      ],
    }),
  ]);

  const differences = [];
  if (customer.orderReference) {
    const orderMentionedWith = withMemoryRes.content
      .toUpperCase()
      .includes(customer.orderReference.toUpperCase());
    const orderMentionedWithout = withoutMemoryRes.content
      .toUpperCase()
      .includes(customer.orderReference.toUpperCase());
    if (orderMentionedWith && !orderMentionedWithout) {
      differences.push(`Identified order reference ${customer.orderReference} automatically without re-asking.`);
    }
  }
  if (
    customer.preferences?.channel &&
    customer.preferences.channel !== 'Not set yet' &&
    withMemoryRes.content.toLowerCase().includes(customer.preferences.channel.toLowerCase())
  ) {
    differences.push(`Applied stored ${customer.preferences.channel} communication preference.`);
  }
  if (recallData.results.length > 0) {
    differences.push(
      `Grounded response in ${recallData.results.length} retrieved Hindsight memory unit(s).`
    );
  } else if (!recallData.connected) {
    differences.push(`Hindsight recall was unavailable (${recallData.error}); used account profile only.`);
  }

  addActivityLog({
    type: 'llm',
    operation: 'Memory Benchmark Completed',
    status: 'success',
    customerId: customer.id,
    customerName: customer.name,
    detail: `Ran Memory Benchmark for "${message.slice(0, 56)}" (recall: ${recallData.durationMs}ms, ${recallData.results.length} memories)`,
    durationMs: Math.max(withoutMemoryRes.durationMs, withMemoryRes.durationMs) + recallData.durationMs,
  });

  const orderMentionedWith = Boolean(
    customer.orderReference &&
      withMemoryRes.content.toUpperCase().includes(customer.orderReference.toUpperCase())
  );
  const orderMentionedWithout = Boolean(
    customer.orderReference &&
      withoutMemoryRes.content.toUpperCase().includes(customer.orderReference.toUpperCase())
  );
  const preferenceAppliedWith = Boolean(
    customer.preferences?.channel &&
      customer.preferences.channel !== 'Not set yet' &&
      withMemoryRes.content.toLowerCase().includes(customer.preferences.channel.toLowerCase())
  );
  const avoidedRepeatQuestions =
    !/provide your order|what is your order|share your order/i.test(withMemoryRes.content);

  const evaluation = {
    orderIdRecalled: orderMentionedWith && !orderMentionedWithout,
    preferenceHonored: preferenceAppliedWith,
    avoidedRepeatQuestions,
    memoriesGroundedCount: recallData.results.length,
    latencyDeltaMs: withMemoryRes.durationMs - withoutMemoryRes.durationMs,
    contextScoreWithout: orderMentionedWithout ? 35 : 15,
    contextScoreWith: Math.min(
      100,
      30 +
        (orderMentionedWith ? 25 : 0) +
        (preferenceAppliedWith ? 25 : 0) +
        (recallData.results.length > 0 ? 20 : 0)
    ),
  };

  const benchmarkResult = {
    id: `BMK-${Date.now()}`,
    timestamp: new Date().toISOString(),
    customer,
    query: message,
    recalledMemories: (recallData.results || []).map((r) => ({
      id: r.id,
      type: r.type || 'fact',
      text: r.text,
    })),
    relevantMemoryCount: recallData.results.length,
    recallDurationMs: recallData.durationMs,
    hindsightConnected: recallData.connected,
    hindsightError: recallData.error,
    personalizationDifferences: differences,
    evaluation,
    withoutMemory: {
      reply: withoutMemoryRes.content,
      model: withoutMemoryRes.model,
      durationMs: withoutMemoryRes.durationMs,
    },
    withMemory: {
      reply: withMemoryRes.content,
      model: withMemoryRes.model,
      durationMs: withMemoryRes.durationMs,
    },
  };

  addBenchmarkEntry(benchmarkResult);
  return benchmarkResult;
}
