import { env } from '../config/env.js';
import { addSimulatorEntry, getStore } from '../data/store.js';
import {
  generateSupportReply,
  redactSecrets,
  runStructuredJsonCompletion,
} from '../services/groq.service.js';
import {
  analyzeCustomerMemoriesIntelligence,
  listCustomerMemories,
  recallMemories,
} from '../services/hindsight.service.js';
import { matchKnowledgeBase } from '../data/knowledgeBase.js';

export const SIMULATOR_SCENARIOS = [
  {
    id: 'returning_customer',
    title: 'Returning Customer Check-in',
    description: 'Customer expects the agent to recall their prior order ID and issue without re-explaining.',
    prompt: 'Hi again, can you check the status of my previous issue and let me know how you will update me?',
  },
  {
    id: 'angry_customer',
    title: 'Frustrated / Angry Customer',
    description: 'Tests empathy, de-escalation, escalation recommendation, and avoiding repeat questions.',
    prompt: 'This is completely unacceptable! My order is still delayed and nobody has resolved it yet!',
  },
  {
    id: 'changing_preferences',
    title: 'Changing Communication Preferences',
    description: 'Tests preference conflict resolution when updating channel or notification frequency.',
    prompt: 'Please stop sending frequent notifications—only email me for critical delivery milestones from now on.',
  },
  {
    id: 'recurring_complaint',
    title: 'Recurring Complaint & Troubleshooting',
    description: 'Tests recognition of prior troubleshooting steps so failed fixes are never repeated.',
    prompt: 'The exact same defect happened again after what we tried last time. What can you do now?',
  },
  {
    id: 'multi_order',
    title: 'Multi-Order Reference Inquiry',
    description: 'Tests distinguishing active order references and customer history.',
    prompt: 'Which order of mine had an active issue earlier, and is there a pending action on it?',
  },
  {
    id: 'unresolved_issue',
    title: 'Long-Standing Unresolved Issue',
    description: 'Tests proactive follow-up, SLA awareness, and human escalation readiness.',
    prompt: 'My ticket has been open for days without a final resolution. Should this be escalated?',
  },
];

/**
 * Quality Evaluation Agent: evaluates response relevance, memory utilization,
 * hallucination risk, and preference consistency. Clearly marked as an AI estimate.
 */
export async function evaluateSupportResponse({
  customer,
  userMessage,
  assistantReply,
  recalledMemories = [],
  kbArticles = [],
  insights = null,
}) {
  const memoryTexts = recalledMemories.map((m) => String(m.text || '')).filter(Boolean);
  const lowerReply = String(assistantReply || '').toLowerCase();
  const orderRef = (customer?.orderReference || '').toLowerCase();

  // Deterministic baseline signals so evaluation remains anchored in real context
  const mentionsOrder = orderRef ? lowerReply.includes(orderRef) : false;
  const prefChannel = (customer?.preferences?.channel || '').toLowerCase();
  const mentionsChannel =
    prefChannel && prefChannel !== 'not set yet' ? lowerReply.includes(prefChannel) : false;
  const usesRecalledContext =
    memoryTexts.length > 0 &&
    (mentionsOrder ||
      mentionsChannel ||
      memoryTexts.some((t) => {
        const keywords = t
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length > 5);
        return keywords.slice(0, 8).some((k) => lowerReply.includes(k));
      }));

  // Detect risky unsupported claims (e.g., claiming live FedEx/UPS scan or issued live card refund)
  const detectedProblems = [];
  if (/(fedex|ups|dhl)\s+tracking\s+#?[a-z0-9]{6,}/i.test(lowerReply)) {
    detectedProblems.push('Reply mentions a live carrier tracking number not present in simulated records.');
  }
  if (/refund has been (credited|deposited) to your card/i.test(lowerReply)) {
    detectedProblems.push('Claims an external payment refund executed without human billing approval.');
  }
  if (memoryTexts.length > 0 && !usesRecalledContext) {
    detectedProblems.push('Customer had relevant Hindsight memories available, but few were explicitly reflected.');
  }
  if (prefChannel === 'email' && /call you|via sms/i.test(lowerReply) && !lowerReply.includes('email')) {
    detectedProblems.push('Potential mismatch with customer’s stored Email communication preference.');
  }

  const deterministicMemoryScore =
    memoryTexts.length === 0 ? 75 : usesRecalledContext ? 94 : 48;
  const deterministicRisk = detectedProblems.length >= 2 ? 'High' : detectedProblems.length === 1 ? 'Medium' : 'Low';

  try {
    const aiEval = await runStructuredJsonCompletion({
      messages: [
        {
          role: 'system',
          content: `You are RecallDesk AI Quality Evaluation Agent. Evaluate the customer support draft objectively.
Return valid JSON only:
{
  "overallScore": number (0-100),
  "relevanceScore": number (0-100),
  "contextAccuracyScore": number (0-100),
  "memoryUtilizationScore": number (0-100),
  "personalizationScore": number (0-100),
  "helpfulnessScore": number (0-100),
  "hallucinationRisk": "Low" | "Medium" | "High",
  "preferenceConsistency": "Consistent" | "Partial" | "Conflict",
  "detectedProblems": ["string"],
  "suggestedImprovements": ["string"],
  "explanation": "1-2 sentence concise quality assessment"
}`,
        },
        {
          role: 'user',
          content: JSON.stringify({
            customerName: customer?.name,
            orderReference: customer?.orderReference,
            storedPreferences: customer?.preferences,
            recalledMemoriesCount: memoryTexts.length,
            recalledMemorySnippets: memoryTexts.slice(0, 6),
            kbTitlesUsed: kbArticles.map((a) => a.title),
            userMessage,
            assistantReply,
            intent: insights?.intent || null,
          }),
        },
      ],
      maxTokens: 360,
      model: 'openai/gpt-oss-20b',
    });

    if (aiEval && typeof aiEval.overallScore === 'number') {
      const mergedProblems = Array.from(
        new Set([...(detectedProblems || []), ...(aiEval.detectedProblems || [])])
      ).slice(0, 5);
      return {
        isAiAssessment: true,
        disclaimer: 'AI-generated quality assessment — inspect sensitive commitments manually.',
        overallScore: Math.max(0, Math.min(100, Math.round(aiEval.overallScore))),
        relevanceScore: Math.round(aiEval.relevanceScore ?? aiEval.overallScore),
        contextAccuracyScore: Math.round(aiEval.contextAccuracyScore ?? 85),
        memoryUtilizationScore: Math.round(aiEval.memoryUtilizationScore ?? deterministicMemoryScore),
        personalizationScore: Math.round(aiEval.personalizationScore ?? 82),
        helpfulnessScore: Math.round(aiEval.helpfulnessScore ?? 85),
        hallucinationRisk: mergedProblems.length > 0 ? (aiEval.hallucinationRisk || deterministicRisk) : (aiEval.hallucinationRisk || 'Low'),
        preferenceConsistency: aiEval.preferenceConsistency || 'Consistent',
        detectedProblems: mergedProblems,
        suggestedImprovements: Array.isArray(aiEval.suggestedImprovements)
          ? aiEval.suggestedImprovements.slice(0, 4)
          : [],
        memoryReferencesUsed: memoryTexts.slice(0, 4),
        explanation: aiEval.explanation || 'Evaluated answer relevance, memory grounding, and policy compliance.',
      };
    }
  } catch {
    // Fall back to deterministic evaluation if Groq structured check fails
  }

  const fallbackOverall = Math.max(
    40,
    Math.min(98, Math.round((deterministicMemoryScore + (detectedProblems.length ? 60 : 90)) / 2))
  );
  return {
    isAiAssessment: true,
    disclaimer: 'AI-generated quality assessment — deterministic check used.',
    overallScore: fallbackOverall,
    relevanceScore: 86,
    contextAccuracyScore: detectedProblems.length ? 68 : 90,
    memoryUtilizationScore: deterministicMemoryScore,
    personalizationScore: mentionsChannel || mentionsOrder ? 90 : 72,
    helpfulnessScore: 84,
    hallucinationRisk: deterministicRisk,
    preferenceConsistency: detectedProblems.some((p) => p.includes('preference')) ? 'Conflict' : 'Consistent',
    detectedProblems,
    suggestedImprovements:
      detectedProblems.length === 0 && usesRecalledContext
        ? ['Continue referencing verified preferences and simulated status disclaimers cleanly.']
        : ['Reference recalled order details explicitly and avoid unverified external claims.'],
    memoryReferencesUsed: memoryTexts.slice(0, 4),
    explanation:
      memoryTexts.length > 0
        ? `Grounded response against ${memoryTexts.length} Hindsight memory unit(s).`
        : 'Generated baseline response with no prior Hindsight facts found.',
  };
}

/**
 * Resolution Agent: builds multi-step action plan, SLA calculation,
 * duplicate ticket check, and flags sensitive external actions for human approval.
 */
export function buildResolutionPlan({
  customer,
  conversation,
  message,
  insights,
  kbArticles,
  recallCount,
  channel = 'web_chat',
}) {
  const store = getStore();
  const lower = (message || '').toLowerCase();
  const priority = insights?.priority || conversation.priority || 'Medium';
  const slaMinutes = store.systemSettings?.slaTargetMinutes?.[priority] || 480;
  const slaDeadlineAt =
    conversation.slaDeadlineAt ||
    new Date(new Date(conversation.createdAt || Date.now()).getTime() + slaMinutes * 60000).toISOString();

  // Duplicate ticket detection across open threads only for near-identical complaints (skip follow-ups/preference updates)
  const msgWords = new Set(
    lower
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 3)
  );
  const isGenuineDuplicateCheck =
    Boolean(insights?.newComplaint) &&
    !/(remember|previous|earlier|prefer|fewer|which communication|what is my)/i.test(lower);

  const duplicateCandidates = isGenuineDuplicateCheck
    ? store.conversations.filter((c) => {
        if (c.id === conversation.id || c.customerId !== customer.id || c.status === 'resolved') {
          return false;
        }
        const firstUserMsg = (c.messages || []).find((m) => m.role === 'user')?.content || '';
        const otherWords = firstUserMsg
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length > 3);
        if (msgWords.size === 0 || otherWords.length === 0) return false;
        const overlap = otherWords.filter((w) => msgWords.has(w)).length;
        const ratio = overlap / Math.max(msgWords.size, otherWords.length);
        return ratio >= 0.65;
      })
    : [];

  // Sensitive actions requiring human approval
  let sensitiveAction = null;
  if (/(refund|money back|reimburse|credit my|chargeback)/i.test(lower)) {
    sensitiveAction = {
      type: 'refund_review',
      title: 'Refund / Credit Issuance Requested',
      description: `Customer requested refund or billing credit regarding ${customer.orderReference || customer.id}. External payment execution requires human approval.`,
      riskLevel: 'High',
    };
  } else if (insights?.escalationRecommended) {
    sensitiveAction = {
      type: 'escalation_handoff',
      title: 'Tier 2 Human Escalation Recommended',
      description:
        insights.escalationReason ||
        'High frustration or unresolved recurring issue detected; approve human specialist takeover.',
      riskLevel: 'Medium',
    };
  }

  const confidenceScore = Math.min(
    98,
    Math.max(58, 66 + (recallCount > 0 ? 16 : 0) + (kbArticles.length > 0 ? 10 : 0) + (insights?.intent ? 4 : 0))
  );

  const actionPlan = [
    `Verify ${customer.name}'s identity (${customer.id}) & channel (${channel})`,
    recallCount > 0
      ? `Ground reply in ${recallCount} retrieved Hindsight memory item(s)`
      : 'Establish baseline customer preferences & order details',
    kbArticles.length > 0
      ? `Apply company policy: ${kbArticles.map((a) => a.title).join(', ')}`
      : 'Apply standard support empathy and clear next-step guidance',
    sensitiveAction
      ? `Queue "${sensitiveAction.title}" for human supervisor approval`
      : 'Retain durable facts/preferences into isolated Hindsight bank',
  ];

  return {
    slaMinutes,
    slaDeadlineAt,
    confidenceScore,
    duplicateTicketId: duplicateCandidates[0]?.id || null,
    sensitiveAction,
    actionPlan,
  };
}

/**
 * Customer Memory Graph: builds visual node-link graph from real customer profile,
 * orders, complaints, preferences, conversations, channels, and Hindsight memory items.
 */
export function buildCustomerMemoryGraph(customer, conversations = [], memoryItems = []) {
  const nodes = [];
  const edges = [];

  const custNodeId = `cust_${customer.id}`;
  nodes.push({
    id: custNodeId,
    type: 'customer',
    label: customer.name,
    subtitle: `${customer.id} · ${customer.tier || 'Member'}`,
  });

  if (customer.orderReference) {
    const orderId = `ord_${customer.orderReference}`;
    const simOrder = (customer.simulatedOrders || []).find((o) => o.orderId === customer.orderReference);
    nodes.push({
      id: orderId,
      type: 'order',
      label: customer.orderReference,
      subtitle: simOrder ? `${simOrder.item} (${simOrder.simulatedStatus})` : 'Order Reference',
    });
    edges.push({ from: custNodeId, to: orderId, label: 'ORDER' });
  }

  const prefs = customer.preferences || {};
  if (prefs.channel && prefs.channel !== 'Not set yet') {
    const chanId = `chan_${prefs.channel}`;
    nodes.push({ id: chanId, type: 'channel', label: prefs.channel, subtitle: 'Preferred Channel' });
    edges.push({ from: custNodeId, to: chanId, label: 'PREFERS_CHANNEL' });
  }
  if (prefs.notificationFrequency && prefs.notificationFrequency !== 'Not set yet') {
    const freqId = `pref_freq`;
    nodes.push({
      id: freqId,
      type: 'preference',
      label: prefs.notificationFrequency,
      subtitle: 'Update Cadence',
    });
    edges.push({ from: custNodeId, to: freqId, label: 'CADENCE' });
  }
  if (prefs.responseStyle) {
    const styleId = `pref_style`;
    nodes.push({
      id: styleId,
      type: 'preference',
      label: prefs.responseStyle,
      subtitle: 'Response Style',
    });
    edges.push({ from: custNodeId, to: styleId, label: 'STYLE' });
  }

  (customer.previousComplaints || []).slice(0, 4).forEach((cmp, idx) => {
    const cmpNodeId = `cmp_${idx}`;
    nodes.push({
      id: cmpNodeId,
      type: cmp.status === 'resolved' ? 'resolution' : 'complaint',
      label: cmp.issue.slice(0, 42) + (cmp.issue.length > 42 ? '...' : ''),
      subtitle: `${cmp.category} · ${cmp.status.toUpperCase()}`,
    });
    edges.push({
      from: custNodeId,
      to: cmpNodeId,
      label: cmp.status === 'resolved' ? 'RESOLVED_ISSUE' : 'OPEN_COMPLAINT',
    });
    if (cmp.resolution) {
      const resId = `res_${idx}`;
      nodes.push({
        id: resId,
        type: 'resolution',
        label: cmp.resolution.slice(0, 40) + (cmp.resolution.length > 40 ? '...' : ''),
        subtitle: 'Recorded Resolution',
      });
      edges.push({ from: cmpNodeId, to: resId, label: 'RESOLUTION' });
    }
  });

  conversations.slice(0, 4).forEach((conv) => {
    const convNodeId = `conv_${conv.id}`;
    nodes.push({
      id: convNodeId,
      type: 'conversation',
      label: conv.title.slice(0, 34) + (conv.title.length > 34 ? '...' : ''),
      subtitle: `${conv.channel || 'web_chat'} · ${conv.status}`,
    });
    edges.push({ from: custNodeId, to: convNodeId, label: 'SESSION' });
  });

  memoryItems.slice(0, 5).forEach((mem, idx) => {
    const memNodeId = `hmem_${idx}`;
    const text = String(mem.text || '');
    nodes.push({
      id: memNodeId,
      type: 'memory',
      label: text.slice(0, 42) + (text.length > 42 ? '...' : ''),
      subtitle: `Hindsight ${mem.type || 'fact'} · Importance ${mem.importanceScore ?? 60}`,
    });
    edges.push({ from: custNodeId, to: memNodeId, label: 'HINDSIGHT_MEMORY' });
  });

  return {
    customerId: customer.id,
    bankId: customer.bankId,
    nodeCount: nodes.length,
    edgeCount: edges.length,
    nodes,
    edges,
  };
}

/**
 * Customer Intelligence: distinguishes verified store data from AI estimates.
 */
export function computeCustomerIntelligence(customer, conversations = [], memoryEvents = []) {
  const openComplaints = (customer.previousComplaints || []).filter((c) => c.status !== 'resolved');
  const resolvedComplaints = (customer.previousComplaints || []).filter((c) => c.status === 'resolved');
  const negativeConvs = conversations.filter((c) => c.sentiment === 'Negative');
  const frustrationCount = conversations.filter((c) => c.frustrationDetected).length;
  const channelsUsed = Array.from(new Set(conversations.map((c) => c.channel || 'web_chat')));
  const isReturning = conversations.length > 1;
  const sortedConvs = [...conversations].sort(
    (a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)
  );

  // Emotion timeline from actual conversations (text-based sentiment estimates)
  const emotionTimeline = sortedConvs.map((c) => ({
    conversationId: c.id,
    title: c.title,
    timestamp: c.updatedAt || c.createdAt,
    sentimentEstimate: c.sentiment || 'Neutral',
    frustrationDetected: Boolean(c.frustrationDetected),
    frustrationLevel: c.frustrationLevel || 'Low',
    status: c.status,
    note: c.summary || c.messages?.[c.messages.length - 1]?.content?.slice(0, 100) || '',
  }));

  // Risk & churn prediction heuristics grounded in observed history (marked as estimates)
  let riskScore = 15;
  riskScore += openComplaints.length * 22;
  riskScore += negativeConvs.length * 18;
  riskScore += frustrationCount * 15;
  riskScore -= resolvedComplaints.length * 10;
  riskScore = Math.max(5, Math.min(96, riskScore));

  const churnRiskLevel = riskScore >= 65 ? 'High' : riskScore >= 35 ? 'Medium' : 'Low';
  const satisfactionPrediction = Math.max(10, Math.min(98, 100 - riskScore + (resolvedComplaints.length ? 8 : 0)));
  const vipCustomer =
    /priority|enterprise|vip/i.test(customer.tier || '') || conversations.length >= 3;
  const loyaltyTier = vipCustomer
    ? 'VIP / High-Retention'
    : isReturning
    ? 'Returning Active'
    : 'New / Onboarding';
  const segment =
    openComplaints.length > 0 && negativeConvs.length > 0
      ? 'At-Risk — Requires Proactive Resolution'
      : vipCustomer
      ? 'High-Value Priority Account'
      : 'Standard Active Support';

  const proactiveRecommendations = [];
  if (openComplaints.length > 0) {
    proactiveRecommendations.push(
      `Follow up proactively on ${openComplaints.length} open complaint(s) before SLA escalation.`
    );
  }
  if (frustrationCount > 0) {
    proactiveRecommendations.push(
      'Acknowledge prior wait/frustration directly and skip troubleshooting already recorded in memory.'
    );
  }
  if (customer.preferences?.channel && customer.preferences.channel !== 'Not set yet') {
    proactiveRecommendations.push(
      `Deliver updates via ${customer.preferences.channel} (${customer.preferences.notificationFrequency || 'Standard cadence'}).`
    );
  } else {
    proactiveRecommendations.push('Confirm preferred notification channel during next customer reply.');
  }

  return {
    isPredictionEstimateDisclaimer:
      'Verified historical counts are separated from AI-estimated predictions (churn, loyalty, sentiment estimates).',
    actualData: {
      customerId: customer.id,
      totalConversations: conversations.length,
      openIssuesCount: openComplaints.length,
      resolvedIssuesCount: resolvedComplaints.length,
      returningCustomer: isReturning,
      channelsUsed: channelsUsed.length ? channelsUsed : ['web_chat'],
      memoryOperationsCount: memoryEvents.filter((e) => e.customerId === customer.id).length,
      lastInteractionAt: sortedConvs[0]?.updatedAt || customer.updatedAt,
    },
    aiPredictions: {
      isEstimate: true,
      churnRiskScore: riskScore,
      churnRiskLevel,
      riskScore,
      satisfactionPrediction,
      loyaltyTier,
      vipCustomer,
      segment,
      communicationStrategy: `${customer.preferences?.channel || 'Web Chat'} · ${
        customer.preferences?.responseStyle || 'Balanced'
      } · ${customer.preferences?.notificationFrequency || 'Standard updates'}`,
      proactiveRecommendations,
    },
    emotionTimeline,
  };
}

/**
 * AI Customer Simulator: runs one of the predefined hackathon personas or custom prompt
 * side-by-side (Stateless vs Hindsight) + runs the AI Quality Evaluator on the output.
 */
export async function runSimulatorScenario({
  customerId,
  scenarioId,
  customPrompt,
  model = env.groqModel,
}) {
  const store = getStore();
  const customer = store.customers.find((c) => c.id === customerId);
  if (!customer) throw new Error(`Customer not found: ${customerId}`);

  const scenario =
    SIMULATOR_SCENARIOS.find((s) => s.id === scenarioId) || SIMULATOR_SCENARIOS[0];
  const prompt = (customPrompt || scenario.prompt).trim();

  const recallData = await recallMemories(customer, prompt);
  const memListRes = await listCustomerMemories(customer, { limit: 30 });
  const memoryDiag = analyzeCustomerMemoriesIntelligence(
    memListRes.connected ? memListRes.items : recallData.results,
    customer
  );
  const kbArticles = matchKnowledgeBase(prompt, null, store.knowledgeBase);

  const memoryPrompt = `You are RecallDesk AI, an enterprise customer support agent with verified Hindsight persistent memory.
Customer: ${customer.name} (${customer.id}) | Active Order: ${customer.orderReference || 'None'}
Verified Preferences: Channel=${customer.preferences?.channel}, Frequency=${customer.preferences?.notificationFrequency}, Style=${customer.preferences?.responseStyle}
${recallData.promptContext ? `RETRIEVED HINDSIGHT MEMORIES:\n${recallData.promptContext}` : ''}
${kbArticles.length ? `POLICIES:\n${kbArticles.map((a) => `- ${a.title}: ${a.policy}`).join('\n')}` : ''}
Write a concise, helpful response in plain prose (no markdown tables). Never repeat troubleshooting already attempted or fabricate live shipping/refund execution.`;

  const [statelessRes, memoryRes] = await Promise.all([
    generateSupportReply({
      model,
      messages: [
        {
          role: 'system',
          content: 'You are a generic stateless customer support bot with zero memory of prior sessions or order IDs.',
        },
        { role: 'user', content: prompt },
      ],
    }),
    generateSupportReply({
      model,
      messages: [
        { role: 'system', content: memoryPrompt },
        { role: 'user', content: prompt },
      ],
    }),
  ]);

  const qualityEvaluation = await evaluateSupportResponse({
    customer,
    userMessage: prompt,
    assistantReply: memoryRes.content,
    recalledMemories: recallData.results,
    kbArticles,
  });

  const entry = {
    id: `SIM-${Date.now()}`,
    timestamp: new Date().toISOString(),
    customerId: customer.id,
    customerName: customer.name,
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    prompt,
    model: memoryRes.model,
    hindsightConnected: recallData.connected,
    recallDurationMs: recallData.durationMs,
    recalledCount: recallData.results.length,
    memoryConflictsCount: memoryDiag.diagnostics.conflicts.length,
    withoutMemory: statelessRes,
    withMemory: memoryRes,
    qualityEvaluation,
  };
  addSimulatorEntry(entry);
  return entry;
}

/**
 * Business Insights Agent: answers executive questions using actual application data.
 */
export async function askBusinessInsightsAgent({ question, model = env.groqModel }) {
  const store = getStore();
  const customers = store.customers || [];
  const conversations = store.conversations || [];
  const logs = store.activityLogs || [];

  const categoryCounts = {};
  const unresolvedList = [];
  const sentimentCounts = { Positive: 0, Neutral: 0, Negative: 0 };

  for (const conv of conversations) {
    const cat = conv.issueCategory || 'General Support';
    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    const sent = conv.sentiment || 'Neutral';
    sentimentCounts[sent] = (sentimentCounts[sent] || 0) + 1;
    if (conv.status !== 'resolved') {
      const cust = customers.find((c) => c.id === conv.customerId);
      unresolvedList.push({
        conversationId: conv.id,
        customerName: cust?.name || conv.customerId,
        customerId: conv.customerId,
        issueCategory: cat,
        priority: conv.priority || 'Medium',
        recurring: Boolean(conv.recurringComplaint),
        title: conv.title,
      });
    }
  }

  const recallOk = logs.filter((l) => l.type === 'recall' && l.status === 'success').length;
  const recallErr = logs.filter((l) => l.type === 'recall' && l.status === 'error').length;
  const retainOk = logs.filter((l) => l.type === 'retain' && l.status === 'success').length;
  const retainErr = logs.filter((l) => l.type === 'retain' && l.status === 'error').length;

  const telemetrySnapshot = {
    totalCustomers: customers.length,
    totalConversations: conversations.length,
    unresolvedCount: unresolvedList.length,
    categoryCounts,
    sentimentCounts,
    unresolvedSample: unresolvedList.slice(0, 10),
    recurringComplaintsCount: conversations.filter((c) => c.recurringComplaint).length,
    hindsightStats: { recallOk, recallErr, retainOk, retainErr },
    openCustomerComplaints: customers.flatMap((c) =>
      (c.previousComplaints || [])
        .filter((p) => p.status !== 'resolved')
        .map((p) => ({ customer: c.name, id: c.id, category: p.category, issue: p.issue }))
    ),
  };

  let answer = '';
  let durationMs = 0;
  let usedModel = model;
  try {
    const res = await generateSupportReply({
      model,
      messages: [
        {
          role: 'system',
          content: `You are the RecallDesk AI Business Insights Agent. Answer the administrator's question strictly using ONLY the provided live platform telemetry JSON.
Do not invent numbers or customers that are not in the JSON. Write clean plain prose with bullet points.`,
        },
        {
          role: 'user',
          content: `LIVE TELEMETRY:\n${JSON.stringify(telemetrySnapshot, null, 2)}\n\nADMIN QUESTION: ${question}`,
        },
      ],
      maxTokens: 550,
    });
    answer = res.content;
    durationMs = res.durationMs;
    usedModel = res.model;
  } catch (err) {
    answer = `Unable to generate AI narrative (${redactSecrets(err.message)}), showing verified data summary: ${
      unresolvedList.length
    } unresolved conversation(s) across ${customers.length} customers; top issue categories: ${
      Object.entries(categoryCounts)
        .map(([k, v]) => `${k} (${v})`)
        .join(', ') || 'None'
    }.`;
  }

  const record = {
    id: `INS-${Date.now()}`,
    timestamp: new Date().toISOString(),
    question,
    answer,
    model: usedModel,
    durationMs,
    telemetrySnapshot,
  };
  if (!Array.isArray(store.businessInsightsHistory)) store.businessInsightsHistory = [];
  store.businessInsightsHistory.unshift(record);
  if (store.businessInsightsHistory.length > 15) {
    store.businessInsightsHistory = store.businessInsightsHistory.slice(0, 15);
  }
  return record;
}
