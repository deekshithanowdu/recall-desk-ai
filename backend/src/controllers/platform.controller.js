import { env, getChannelIntegrationsStatus } from '../config/env.js';
import { KNOWLEDGE_BASE_ARTICLES } from '../data/knowledgeBase.js';
import {
  addActivityLog,
  addAuditLog,
  addMemoryEvent,
  getStore,
  persistStore,
  restoreStoreBackup,
} from '../data/store.js';
import {
  askBusinessInsightsAgent,
  buildCustomerMemoryGraph,
  computeCustomerIntelligence,
  evaluateSupportResponse,
  runSimulatorScenario,
  SIMULATOR_SCENARIOS,
} from '../agents/specializedAgents.js';
import {
  analyzeCustomerMemoriesIntelligence,
  correctCustomerMemory,
  deleteCustomerMemoryDocument,
  listCustomerMemories,
} from '../services/hindsight.service.js';
import {
  generateSupportReply,
  redactSecrets,
  transcribeVoiceAudio,
} from '../services/groq.service.js';

function findCustomerOr404(req, res, param = 'customerId') {
  const store = getStore();
  const customer = store.customers.find((c) => c.id === req.params[param]);
  if (!customer) {
    res.status(404).json({ error: `Customer not found: ${req.params[param]}` });
    return null;
  }
  return customer;
}

export async function getMemoryGraph(req, res) {
  const customer = findCustomerOr404(req, res);
  if (!customer) return;

  const store = getStore();
  const convs = store.conversations.filter((c) => c.customerId === customer.id);
  const memRes = await listCustomerMemories(customer, { limit: 40 });
  const analyzed = analyzeCustomerMemoriesIntelligence(memRes.items || [], customer);
  const graph = buildCustomerMemoryGraph(customer, convs, analyzed.items);

  res.json({
    ...graph,
    hindsightConnected: memRes.connected,
    hindsightError: memRes.error,
  });
}

export async function postMemoryFeedback(req, res) {
  const customer = findCustomerOr404(req, res);
  if (!customer) return;

  const { memoryId, text, rating, note } = req.body || {};
  if (!rating || !['accurate', 'outdated', 'irrelevant'].includes(rating)) {
    return res.status(400).json({ error: 'rating must be accurate, outdated, or irrelevant.' });
  }

  const evt = addMemoryEvent({
    customerId: customer.id,
    customerName: customer.name,
    bankId: customer.bankId,
    action: 'feedback',
    category: 'Feedback',
    status: rating === 'accurate' ? 'success' : 'warning',
    source: 'human_feedback',
    summary: `Marked "${(text || memoryId || 'memory').slice(0, 72)}" as ${rating}${
      note ? ` (${note})` : ''
    }`,
  });

  addAuditLog({
    action: 'memory_feedback',
    customerId: customer.id,
    detail: `Memory feedback (${rating}): ${(text || memoryId || '').slice(0, 64)}`,
  });

  res.json({ ok: true, event: evt });
}

export async function patchMemoryUnit(req, res) {
  const customer = findCustomerOr404(req, res);
  if (!customer) return;

  const { correctedText, oldText, category } = req.body || {};
  if (!correctedText?.trim()) {
    return res.status(400).json({ error: 'correctedText is required.' });
  }

  const result = await correctCustomerMemory(customer, {
    documentId: req.params.unitId !== 'new' ? req.params.unitId : null,
    oldText: oldText || '',
    correctedText: correctedText.trim(),
    category: category || 'Correction',
  });

  res.json({ ok: Boolean(result.retain?.connected), result });
}

export async function deleteMemoryUnit(req, res) {
  const customer = findCustomerOr404(req, res);
  if (!customer) return;

  const documentId = req.params.unitId;
  if (!documentId) {
    return res.status(400).json({ error: 'documentId is required.' });
  }

  const result = await deleteCustomerMemoryDocument(customer, documentId);
  if (!result.connected) {
    return res.status(502).json({ error: result.error || 'Failed to delete Hindsight memory document.' });
  }
  res.json({ ok: true, result });
}

export function getSimulatorScenariosList(req, res) {
  const store = getStore();
  res.json({
    scenarios: SIMULATOR_SCENARIOS,
    history: store.simulatorHistory || [],
  });
}

export async function postRunSimulator(req, res) {
  const { customerId, scenarioId, customPrompt, model } = req.body || {};
  if (!customerId) {
    return res.status(400).json({ error: 'customerId is required.' });
  }
  try {
    const result = await runSimulatorScenario({
      customerId,
      scenarioId,
      customPrompt,
      model: model || env.groqModel,
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Simulator execution failed.' });
  }
}

export async function postEvaluateResponse(req, res) {
  const { customerId, userMessage, assistantReply, recalledMemories = [] } = req.body || {};
  const store = getStore();
  const customer = store.customers.find((c) => c.id === customerId) || { id: customerId, name: 'Customer' };
  if (!userMessage?.trim() || !assistantReply?.trim()) {
    return res.status(400).json({ error: 'userMessage and assistantReply are required.' });
  }
  const evaluation = await evaluateSupportResponse({
    customer,
    userMessage,
    assistantReply,
    recalledMemories,
  });
  res.json({ evaluation });
}

export function postConversationNote(req, res) {
  const store = getStore();
  const conversation = store.conversations.find((c) => c.id === req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });

  const { author = 'Support Agent', content } = req.body || {};
  if (!content?.trim()) return res.status(400).json({ error: 'Note content is required.' });

  if (!Array.isArray(conversation.internalNotes)) conversation.internalNotes = [];
  const note = {
    id: `NOTE-${Date.now()}`,
    author,
    content: content.trim(),
    timestamp: new Date().toISOString(),
  };
  conversation.internalNotes.unshift(note);
  conversation.updatedAt = note.timestamp;
  addAuditLog({
    action: 'internal_note_added',
    actor: author,
    customerId: conversation.customerId,
    detail: `Added internal note on ${conversation.id}`,
  });
  persistStore();
  res.status(201).json({ note, conversation });
}

export function postConversationHandoff(req, res) {
  const store = getStore();
  const conversation = store.conversations.find((c) => c.id === req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });

  const { assignedTo = 'Tier 2 Specialist', reason = 'Human takeover requested' } = req.body || {};
  conversation.humanTakeover = assignedTo !== 'AI Agent';
  conversation.assignedTo = assignedTo;
  if (conversation.humanTakeover && conversation.status === 'open') {
    conversation.status = 'pending';
  }
  conversation.updatedAt = new Date().toISOString();

  addActivityLog({
    type: 'session',
    operation: conversation.humanTakeover ? 'Human Handoff Activated' : 'Returned to AI Agent',
    status: 'info',
    customerId: conversation.customerId,
    conversationId: conversation.id,
    detail: `${conversation.id} assigned to ${assignedTo}: ${reason}`,
  });
  addAuditLog({
    action: 'conversation_handoff',
    actor: assignedTo,
    customerId: conversation.customerId,
    detail: `Assigned ${conversation.id} -> ${assignedTo} (${reason})`,
  });
  persistStore();
  res.json({ conversation });
}

export function postMessageFeedback(req, res) {
  const store = getStore();
  const conversation = store.conversations.find((c) => c.id === req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });

  const { messageId, rating, comment } = req.body || {};
  const msg = (conversation.messages || []).find((m) => m.id === messageId);
  if (!msg) return res.status(404).json({ error: 'Message not found.' });

  msg.humanFeedback = {
    rating: rating === 'helpful' ? 'helpful' : 'needs_review',
    comment: comment || '',
    timestamp: new Date().toISOString(),
  };
  addAuditLog({
    action: 'ai_reply_feedback',
    customerId: conversation.customerId,
    detail: `Marked ${messageId} as ${msg.humanFeedback.rating}`,
  });
  persistStore();
  res.json({ message: msg, conversation });
}

export function postReopenConversation(req, res) {
  const store = getStore();
  const conversation = store.conversations.find((c) => c.id === req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });

  conversation.status = 'open';
  conversation.reopenedCount = (conversation.reopenedCount || 0) + 1;
  conversation.updatedAt = new Date().toISOString();
  addActivityLog({
    type: 'session',
    operation: 'Ticket Reopened',
    status: 'warning',
    customerId: conversation.customerId,
    conversationId: conversation.id,
    detail: `Reopened ${conversation.id} (reopen count: ${conversation.reopenedCount})`,
  });
  persistStore();
  res.json({ conversation });
}

export function getPendingApprovals(req, res) {
  const store = getStore();
  res.json({ approvals: store.pendingApprovals || [] });
}

export function postResolveApproval(req, res) {
  const store = getStore();
  const item = (store.pendingApprovals || []).find((a) => a.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Approval item not found.' });

  const { decision = 'approved', actor = 'Sahithi Admin', note = '' } = req.body || {};
  item.status = decision === 'rejected' ? 'rejected' : 'approved';
  item.reviewedBy = actor;
  item.reviewedAt = new Date().toISOString();
  item.note = note;

  addAuditLog({
    action: `approval_${item.status}`,
    actor,
    customerId: item.customerId,
    detail: `${item.title} (${item.conversationId}) ${item.status} by ${actor}`,
  });
  persistStore();
  res.json({ approval: item });
}

export function getCustomerIntelligence(req, res) {
  const customer = findCustomerOr404(req, res, 'id');
  if (!customer) return;

  const store = getStore();
  const convs = store.conversations.filter((c) => c.customerId === customer.id);
  const intel = computeCustomerIntelligence(customer, convs, store.memoryEvents || []);
  res.json(intel);
}

export async function postAskBusinessInsights(req, res) {
  const { question, model } = req.body || {};
  if (!question?.trim()) {
    return res.status(400).json({ error: 'question is required.' });
  }
  const result = await askBusinessInsightsAgent({
    question: question.trim(),
    model: model || env.groqModel,
  });
  persistStore();
  res.json(result);
}

export function getProactiveInsights(req, res) {
  const store = getStore();
  const alerts = [];
  const unresolvedIssues = [];
  const churnAtRisk = [];

  for (const cust of store.customers) {
    const convs = store.conversations.filter((c) => c.customerId === cust.id);
    const intel = computeCustomerIntelligence(cust, convs, store.memoryEvents || []);
    if (intel.aiPredictions.churnRiskScore >= 50) {
      churnAtRisk.push({
        customerId: cust.id,
        customerName: cust.name,
        riskScore: intel.aiPredictions.churnRiskScore,
        riskLevel: intel.aiPredictions.churnRiskLevel,
        recommendation: intel.aiPredictions.proactiveRecommendations[0],
      });
    }
    const openCmps = (cust.previousComplaints || []).filter((c) => c.status !== 'resolved');
    if (openCmps.length > 0) {
      unresolvedIssues.push({
        customerId: cust.id,
        customerName: cust.name,
        count: openCmps.length,
        latestIssue: openCmps[0].issue,
      });
    }
  }

  const recurringCount = store.conversations.filter((c) => c.recurringComplaint).length;
  if (recurringCount > 0) {
    alerts.push({
      severity: 'warning',
      title: `${recurringCount} recurring complaint thread(s) detected`,
      detail: 'Customers contacted support multiple times on open delivery or billing problems.',
    });
  }
  if (churnAtRisk.length > 0) {
    alerts.push({
      severity: 'high',
      title: `${churnAtRisk.length} customer(s) flagged with elevated churn risk`,
      detail: churnAtRisk.map((c) => `${c.customerName} (${c.riskScore}/100)`).join(', '),
    });
  }

  res.json({
    alerts,
    churnAtRisk,
    unresolvedIssues,
    businessInsightsHistory: store.businessInsightsHistory || [],
    dailySummary: {
      totalCustomers: store.customers.length,
      totalConversations: store.conversations.length,
      openTickets: store.conversations.filter((c) => c.status === 'open').length,
      pendingApprovals: (store.pendingApprovals || []).filter((a) => a.status === 'pending').length,
    },
  });
}

export function postUploadKnowledgeDocument(req, res) {
  const { title, category = 'Policy Document', summary, content, filename } = req.body || {};
  if (!title?.trim() || !content?.trim()) {
    return res.status(400).json({ error: 'title and document content are required.' });
  }
  const store = getStore();
  if (!Array.isArray(store.knowledgeBase)) store.knowledgeBase = [...KNOWLEDGE_BASE_ARTICLES];

  const doc = {
    id: `KB-${String(store.knowledgeBase.length + 1).padStart(2, '0')}`,
    category: category.trim(),
    title: title.trim(),
    summary: (summary || content.slice(0, 160)).trim(),
    policy: content.trim(),
    sourceFilename: filename || null,
    uploadedAt: new Date().toISOString(),
  };
  store.knowledgeBase.unshift(doc);
  addAuditLog({
    action: 'knowledge_document_uploaded',
    detail: `Uploaded KB document ${doc.id}: ${doc.title}`,
  });
  persistStore();
  res.status(201).json({ article: doc });
}

export function getKnowledgeDiagnostics(req, res) {
  const store = getStore();
  const articles = store.knowledgeBase || KNOWLEDGE_BASE_ARTICLES;
  const coveredCategories = new Set(articles.map((a) => (a.category || '').toLowerCase()));
  const requestedCategories = Array.from(
    new Set(store.conversations.map((c) => c.issueCategory || 'General Support'))
  );

  const gaps = requestedCategories.filter(
    (cat) => !coveredCategories.has(cat.toLowerCase())
  );
  const outdatedPolicies = articles.filter((a) => {
    const updated = new Date(a.uploadedAt || '2026-01-01').getTime();
    return Date.now() - updated > 180 * 86400000;
  });

  res.json({
    totalArticles: articles.length,
    gaps: gaps.map((g) => `No dedicated policy article covers category "${g}".`),
    outdatedPolicies: outdatedPolicies.map((a) => ({ id: a.id, title: a.title })),
  });
}

export function getChannelsStatus(req, res) {
  res.json({ channels: getChannelIntegrationsStatus() });
}

export function getAdminOverview(req, res) {
  const store = getStore();
  res.json({
    teamMembers: store.teamMembers || [],
    tokenUsage: store.tokenUsage || { promptTokens: 0, completionTokens: 0, totalTokens: 0, requests: 0, byModel: {} },
    systemSettings: store.systemSettings || {},
    pendingApprovals: store.pendingApprovals || [],
    auditLogs: (store.auditLogs || []).slice(0, 50),
    channels: getChannelIntegrationsStatus(),
    modelConfig: {
      activeModel: env.groqModel,
      hindsightUrl: env.hindsightApiUrl,
      postgresConfigured: Boolean(env.databaseUrl),
    },
  });
}

export function postUpdateSettings(req, res) {
  const store = getStore();
  const updates = req.body || {};
  store.systemSettings = {
    ...(store.systemSettings || {}),
    ...updates,
  };
  addAuditLog({
    action: 'settings_updated',
    detail: `Updated system settings (${Object.keys(updates).join(', ')})`,
  });
  persistStore();
  res.json({ systemSettings: store.systemSettings });
}

export function getExportBackup(req, res) {
  const store = getStore();
  addAuditLog({ action: 'backup_exported', detail: 'Exported full RecallDesk JSON snapshot.' });
  res.json({
    exportedAt: new Date().toISOString(),
    version: '2.0',
    snapshot: store,
  });
}

export function postRestoreBackup(req, res) {
  try {
    const { snapshot } = req.body || {};
    const restored = restoreStoreBackup(snapshot);
    addAuditLog({ action: 'backup_restored', detail: 'Restored platform state from JSON backup.' });
    res.json({
      ok: true,
      customersCount: restored.customers.length,
      conversationsCount: restored.conversations.length,
    });
  } catch (error) {
    res.status(400).json({ error: error.message || 'Restore failed' });
  }
}

export async function postTranscribeVoice(req, res) {
  const { audioBase64, filename, mimeType } = req.body || {};
  if (!audioBase64) {
    return res.status(400).json({ error: 'audioBase64 is required.' });
  }
  try {
    const result = await transcribeVoiceAudio({
      base64Audio: audioBase64,
      filename: filename || 'voice-input.webm',
      mimeType: mimeType || 'audio/webm',
    });
    addActivityLog({
      type: 'llm',
      operation: 'Voice Transcription Completed',
      status: 'success',
      customerId: 'SYSTEM',
      customerName: 'Voice AI',
      durationMs: result.durationMs,
      detail: `Transcribed voice audio via ${result.model} (${result.text.length} chars) in ${result.durationMs}ms.`,
    });
    res.json(result);
  } catch (error) {
    const message = redactSecrets(error?.message || 'Voice transcription failed');
    res.status(500).json({ error: message });
  }
}

export async function postFormatForChannel(req, res) {
  const { customerId, conversationId, channel = 'whatsapp', content, model } = req.body || {};
  if (!content?.trim()) {
    return res.status(400).json({ error: 'content is required to format for a channel.' });
  }

  const store = getStore();
  const customer = store.customers.find((c) => c.id === customerId);
  const rulesByChannel = {
    whatsapp: 'Format this customer support reply for WhatsApp: concise short paragraphs, bold key IDs/dates with *single asterisks*, friendly mobile tone, no HTML.',
    email: 'Format this customer support reply as a clean professional email with a concise Subject: line, personalized greeting, structured paragraphs, and courteous sign-off.',
    instagram: 'Format this reply for Instagram DM: warm, conversational, concise (< 450 characters), easy to read on mobile.',
    messenger: 'Format this reply for Facebook Messenger: clear, friendly conversational bullets (< 500 characters).',
    voice: 'Rewrite this reply for spoken Voice AI readback: natural, concise sentences without symbols or bullet punctuation.',
    web_chat: 'Keep clean live web chat formatting.',
  };

  try {
    const llm = await generateSupportReply({
      model: model || env.groqModel,
      messages: [
        {
          role: 'system',
          content: `You adapt verified support responses for specific communication channels without adding or inventing any new facts, tracking numbers, or policy promises.\nCustomer: ${
            customer?.name || 'Customer'
          } | Order: ${customer?.orderReference || 'On file'}\nInstruction: ${
            rulesByChannel[channel] || rulesByChannel.web_chat
          }`,
        },
        { role: 'user', content: content.trim() },
      ],
      maxTokens: 450,
    });

    if (conversationId) {
      const conv = store.conversations.find((c) => c.id === conversationId);
      if (conv) {
        conv.channel = channel;
        conv.formattedChannelDraft = {
          channel,
          content: llm.content,
          generatedAt: new Date().toISOString(),
        };
        conv.updatedAt = new Date().toISOString();
        persistStore();
      }
    }

    addActivityLog({
      type: 'llm',
      operation: `Channel Format (${channel})`,
      status: 'success',
      customerId: customer?.id || 'SYSTEM',
      customerName: customer?.name || 'Customer',
      conversationId: conversationId || null,
      durationMs: llm.durationMs,
      detail: `Formatted support reply for ${channel} channel (${llm.content.length} chars).`,
    });

    res.json({
      channel,
      formattedContent: llm.content,
      model: llm.model,
      durationMs: llm.durationMs,
    });
  } catch (error) {
    res.status(500).json({ error: redactSecrets(error?.message || 'Channel formatting failed') });
  }
}

export function postDispatchChannel(req, res) {
  const { customerId, conversationId, channel = 'whatsapp', recipient, content } = req.body || {};
  if (!channel || !content?.trim()) {
    return res.status(400).json({ error: 'channel and content are required.' });
  }
  const store = getStore();
  const customer = store.customers.find((c) => c.id === customerId);
  const channels = getChannelIntegrationsStatus();
  const chMeta = channels.find((c) => c.id === channel);
  const isLiveApi = Boolean(chMeta?.connected);

  if (conversationId) {
    const conv = store.conversations.find((c) => c.id === conversationId);
    if (conv) {
      conv.channel = channel;
      conv.lastChannelDispatch = {
        channel,
        recipient: recipient || customer?.email || customer?.phone || 'customer',
        mode: isLiveApi ? 'live_api' : 'client_handoff_or_draft',
        timestamp: new Date().toISOString(),
      };
      persistStore();
    }
  }

  addActivityLog({
    type: 'session',
    operation: `Channel Handoff (${channel})`,
    status: 'success',
    customerId: customer?.id || 'SYSTEM',
    customerName: customer?.name || 'Customer',
    conversationId: conversationId || null,
    detail: isLiveApi
      ? `Dispatched via configured ${channel} integration.`
      : `Prepared ${channel} client handoff/draft (${chMeta?.requirements || 'client handoff'}).`,
  });
  addAuditLog({
    action: 'channel_dispatch',
    customerId: customer?.id || null,
    detail: `Channel ${channel} dispatch/handoff logged for ${conversationId || 'thread'}.`,
  });

  res.json({
    ok: true,
    channel,
    liveIntegration: isLiveApi,
    mode: isLiveApi ? 'live_api' : 'client_handoff_or_draft',
    timestamp: new Date().toISOString(),
  });
}
