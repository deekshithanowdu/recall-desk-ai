import { Router } from 'express';
import {
  createConversation,
  createCustomer,
  createKnowledgeBaseArticle,
  getActivityLogs,
  getAnalytics,
  getBenchmarks,
  getConversationById,
  getConversations,
  getCustomerBankConfig,
  getCustomerById,
  getCustomerMemories,
  getCustomers,
  getHealth,
  getKnowledgeBase,
  postChatMessage,
  postCompareResponses,
  postRecallQuery,
  postReflectMemory,
  postResetDemo,
  postRetainNote,
  updateConversation,
  updateCustomer,
  updateKnowledgeBaseArticle,
} from '../controllers/api.controller.js';
import {
  deleteMemoryUnit,
  getAdminOverview,
  getChannelsStatus,
  getCustomerIntelligence,
  getExportBackup,
  getKnowledgeDiagnostics,
  getMemoryGraph,
  getPendingApprovals,
  getProactiveInsights,
  getSimulatorScenariosList,
  patchMemoryUnit,
  postAskBusinessInsights,
  postConversationHandoff,
  postConversationNote,
  postDispatchChannel,
  postEvaluateResponse,
  postFormatForChannel,
  postMemoryFeedback,
  postMessageFeedback,
  postReopenConversation,
  postResolveApproval,
  postRestoreBackup,
  postRunSimulator,
  postUpdateSettings,
  postUploadKnowledgeDocument,
  postTranscribeVoice,
} from '../controllers/platform.controller.js';

const router = Router();

router.get('/health', getHealth);
router.post('/demo/reset', postResetDemo);

router.get('/customers', getCustomers);
router.post('/customers', createCustomer);
router.get('/customers/:id', getCustomerById);
router.patch('/customers/:id', updateCustomer);
router.get('/customers/:id/intelligence', getCustomerIntelligence);

router.get('/conversations', getConversations);
router.post('/conversations', createConversation);
router.get('/conversations/:id', getConversationById);
router.patch('/conversations/:id', updateConversation);
router.post('/conversations/:id/notes', postConversationNote);
router.post('/conversations/:id/handoff', postConversationHandoff);
router.post('/conversations/:id/feedback', postMessageFeedback);
router.post('/conversations/:id/reopen', postReopenConversation);

router.post('/chat/message', postChatMessage);
router.post('/voice/transcribe', postTranscribeVoice);
router.post('/chat/compare', postCompareResponses);
router.get('/chat/benchmarks', getBenchmarks);
router.get('/chat/simulator', getSimulatorScenariosList);
router.post('/chat/simulate', postRunSimulator);
router.post('/chat/evaluate', postEvaluateResponse);

router.get('/memories/:customerId', getCustomerMemories);
router.get('/memories/:customerId/graph', getMemoryGraph);
router.post('/memories/:customerId/recall', postRecallQuery);
router.post('/memories/:customerId/reflect', postReflectMemory);
router.post('/memories/:customerId/retain', postRetainNote);
router.post('/memories/:customerId/feedback', postMemoryFeedback);
router.patch('/memories/:customerId/unit/:unitId', patchMemoryUnit);
router.delete('/memories/:customerId/unit/:unitId', deleteMemoryUnit);
router.get('/memories/:customerId/config', getCustomerBankConfig);

router.get('/knowledge-base', getKnowledgeBase);
router.post('/knowledge-base', createKnowledgeBaseArticle);
router.patch('/knowledge-base/:id', updateKnowledgeBaseArticle);
router.post('/knowledge-base/upload', postUploadKnowledgeDocument);
router.get('/knowledge-base/diagnostics', getKnowledgeDiagnostics);

router.get('/approvals', getPendingApprovals);
router.post('/approvals/:id/resolve', postResolveApproval);
router.get('/insights/proactive', getProactiveInsights);
router.post('/insights/ask', postAskBusinessInsights);
router.get('/channels/status', getChannelsStatus);
router.post('/channels/format', postFormatForChannel);
router.post('/channels/dispatch', postDispatchChannel);

router.get('/admin/overview', getAdminOverview);
router.post('/admin/settings', postUpdateSettings);
router.get('/admin/export', getExportBackup);
router.post('/admin/restore', postRestoreBackup);

router.get('/analytics', getAnalytics);
router.get('/activity', getActivityLogs);

export default router;
