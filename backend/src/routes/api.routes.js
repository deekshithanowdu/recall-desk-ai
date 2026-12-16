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

const router = Router();

router.get('/health', getHealth);
router.post('/demo/reset', postResetDemo);

router.get('/customers', getCustomers);
router.post('/customers', createCustomer);
router.get('/customers/:id', getCustomerById);
router.patch('/customers/:id', updateCustomer);

router.get('/conversations', getConversations);
router.post('/conversations', createConversation);
router.get('/conversations/:id', getConversationById);
router.patch('/conversations/:id', updateConversation);

router.post('/chat/message', postChatMessage);
router.post('/chat/compare', postCompareResponses);
router.get('/chat/benchmarks', getBenchmarks);

router.get('/memories/:customerId', getCustomerMemories);
router.post('/memories/:customerId/recall', postRecallQuery);
router.post('/memories/:customerId/reflect', postReflectMemory);
router.post('/memories/:customerId/retain', postRetainNote);
router.get('/memories/:customerId/config', getCustomerBankConfig);

router.get('/knowledge-base', getKnowledgeBase);
router.post('/knowledge-base', createKnowledgeBaseArticle);
router.patch('/knowledge-base/:id', updateKnowledgeBaseArticle);

router.get('/analytics', getAnalytics);
router.get('/activity', getActivityLogs);

export default router;
