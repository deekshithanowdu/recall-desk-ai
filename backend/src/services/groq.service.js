import Groq from 'groq-sdk';
import { env } from '../config/env.js';

export function redactSecrets(text) {
  if (!text) return '';
  return String(text)
    .replace(/gsk_[A-Za-z0-9_-]+/g, 'gsk_[REDACTED]')
    .replace(/hsk_[A-Za-z0-9_-]+/g, 'hsk_[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]');
}

function getGroqClient() {
  if (!env.groqApiKey || env.groqApiKey === 'your_groq_api_key_here') {
    throw new Error('GROQ_API_KEY is not configured in backend/.env');
  }
  return new Groq({ apiKey: env.groqApiKey });
}

function cleanModelOutput(text) {
  if (!text) return '';
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

let cachedGroqHealth = null;
let lastGroqCheckAt = 0;

export async function checkGroqHealth(force = false) {
  if (!env.groqApiKey || env.groqApiKey === 'your_groq_api_key_here') {
    return {
      connected: false,
      model: env.groqModel,
      error: 'GROQ_API_KEY is not configured in backend/.env',
      latencyMs: 0,
    };
  }

  const now = Date.now();
  if (!force && cachedGroqHealth && now - lastGroqCheckAt < 30000) {
    return cachedGroqHealth;
  }

  const startedAt = Date.now();
  try {
    const client = getGroqClient();
    await client.models.list({ signal: AbortSignal.timeout(4000) });
    cachedGroqHealth = {
      connected: true,
      model: env.groqModel,
      error: null,
      latencyMs: Date.now() - startedAt,
    };
    lastGroqCheckAt = now;
    return cachedGroqHealth;
  } catch (error) {
    cachedGroqHealth = {
      connected: false,
      model: env.groqModel,
      error: redactSecrets(error?.message || 'Groq API connectivity check failed'),
      latencyMs: Date.now() - startedAt,
    };
    lastGroqCheckAt = now;
    return cachedGroqHealth;
  }
}

export async function generateSupportReply({ messages, model = env.groqModel, maxTokens = 700 }) {
  const startedAt = Date.now();
  const client = getGroqClient();

  try {
    const completion = await client.chat.completions.create({
      model,
      messages,
      temperature: 0.35,
      max_completion_tokens: maxTokens,
    });

    const rawContent = completion.choices?.[0]?.message?.content || '';
    const content = cleanModelOutput(rawContent);

    cachedGroqHealth = {
      connected: true,
      model: completion.model || model,
      error: null,
      latencyMs: Date.now() - startedAt,
    };
    lastGroqCheckAt = Date.now();

    return {
      content,
      model: completion.model || model,
      usage: completion.usage || null,
      durationMs: Date.now() - startedAt,
    };
  } catch (error) {
    throw new Error(redactSecrets(error?.message || 'Groq generation failed'));
  }
}

/**
 * Extracts structured customer support signals (preferences, issue category,
 * sentiment, priority, retention gate, and suggested replies) from a turn.
 */
export async function extractCustomerInsights({ customer, userMessage, assistantReply }) {
  const fallback = extractInsightsHeuristic(userMessage);

  if (!env.groqApiKey || env.groqApiKey === 'your_groq_api_key_here') {
    return fallback;
  }

  try {
    const client = getGroqClient();
    const prompt = `Analyze this customer support interaction and return ONLY valid JSON matching this schema:
{
  "shouldRetain": boolean,
  "memoryCategory": "Preference" | "Complaint" | "Order" | "Resolution" | "General",
  "issueCategory": "Delivery" | "Payment" | "Refund" | "Product Quality" | "General Support",
  "sentiment": "Positive" | "Neutral" | "Negative",
  "frustrationDetected": boolean,
  "frustrationLevel": "Low" | "Moderate" | "High",
  "priority": "Low" | "Medium" | "High" | "Urgent",
  "channel": "Email" | "SMS" | "Phone" | "Chat" | null,
  "notificationFrequency": "Fewer notifications" | "Normal" | "Frequent updates" | null,
  "responseStyle": "Concise / Short responses" | "Detailed" | null,
  "language": string | null,
  "orderReference": string | null,
  "newComplaint": string | null,
  "resolvedComplaint": boolean,
  "troubleshootingStep": string | null,
  "suggestedReplies": string[],
  "followUpRecommendation": string | null,
  "memorySummary": string
}

Rules:
- Set "shouldRetain" to false ONLY for pure small-talk/greetings with zero useful customer facts (e.g. "hi", "thanks", "ok").
- Set "shouldRetain" to true whenever the customer mentions an order, issue, complaint, preference, preference change, or resolution.
- Set "newComplaint" to null if the customer is only asking a question about past records (e.g. "Can you remember my previous issue?", "What is my preferred communication method?"). Only populate "newComplaint" when a concrete product/order/billing problem is reported.

Customer Name: ${customer.name}
Known Order Reference: ${customer.orderReference || 'None'}
Customer Message: ${userMessage}
Agent Reply: ${assistantReply}`;

    const res = await client.chat.completions.create({
      model: env.groqModel,
      messages: [
        { role: 'system', content: 'You extract structured CRM/memory telemetry as strict JSON.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.1,
      max_completion_tokens: 420,
    });

    const cleaned = cleanModelOutput(res.choices?.[0]?.message?.content || '');
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return fallback;

    const parsed = JSON.parse(jsonMatch[0]);
    return {
      shouldRetain: parsed.shouldRetain !== undefined ? Boolean(parsed.shouldRetain) : fallback.shouldRetain,
      memoryCategory: parsed.memoryCategory || fallback.memoryCategory,
      issueCategory: parsed.issueCategory || fallback.issueCategory,
      sentiment: parsed.sentiment || fallback.sentiment,
      frustrationDetected:
        parsed.frustrationDetected !== undefined
          ? Boolean(parsed.frustrationDetected)
          : fallback.frustrationDetected,
      frustrationLevel: parsed.frustrationLevel || fallback.frustrationLevel,
      priority: parsed.priority || fallback.priority,
      channel: parsed.channel || fallback.channel,
      notificationFrequency: parsed.notificationFrequency || fallback.notificationFrequency,
      responseStyle: parsed.responseStyle || fallback.responseStyle,
      language: parsed.language || fallback.language,
      orderReference: parsed.orderReference || fallback.orderReference,
      newComplaint: parsed.newComplaint || fallback.newComplaint,
      resolvedComplaint: Boolean(parsed.resolvedComplaint),
      troubleshootingStep: parsed.troubleshootingStep || fallback.troubleshootingStep,
      suggestedReplies: Array.isArray(parsed.suggestedReplies)
        ? parsed.suggestedReplies.slice(0, 3)
        : fallback.suggestedReplies,
      followUpRecommendation: parsed.followUpRecommendation || fallback.followUpRecommendation,
      memorySummary: parsed.memorySummary || fallback.memorySummary,
    };
  } catch {
    return fallback;
  }
}

function extractInsightsHeuristic(message) {
  const trimmed = (message || '').trim();
  const lower = trimmed.toLowerCase();
  const orderMatch = trimmed.match(/\b(ORD\d{3,8})\b/i);

  const isTrivialGreeting =
    /^(hi|hello|hey|thanks|thank you|ok|okay|bye|good morning|good afternoon)[.!?\s]*$/i.test(
      trimmed
    );

  let channel = null;
  if (lower.includes('email')) channel = 'Email';
  else if (lower.includes('sms') || lower.includes('text message')) channel = 'SMS';
  else if (lower.includes('phone') || lower.includes('call me')) channel = 'Phone';

  let notificationFrequency = null;
  if (
    lower.includes('fewer updates') ||
    lower.includes('fewer notifications') ||
    lower.includes('less updates') ||
    lower.includes('minimal notifications')
  ) {
    notificationFrequency = 'Fewer notifications';
  }

  let responseStyle = null;
  if (lower.includes('short response') || lower.includes('keep it short') || lower.includes('brief')) {
    responseStyle = 'Concise / Short responses';
  }

  let issueCategory = 'General Support';
  if (lower.includes('delay') || lower.includes('shipping') || lower.includes('order') || lower.includes('deliver')) {
    issueCategory = 'Delivery';
  } else if (lower.includes('refund') || lower.includes('return')) {
    issueCategory = 'Refund';
  } else if (lower.includes('pay') || lower.includes('invoice') || lower.includes('billing')) {
    issueCategory = 'Payment';
  } else if (lower.includes('broken') || lower.includes('defect') || lower.includes('hdmi')) {
    issueCategory = 'Product Quality';
  }

  let sentiment = 'Neutral';
  if (lower.includes('thank') || lower.includes('great') || lower.includes('appreciate')) {
    sentiment = 'Positive';
  } else if (
    lower.includes('delay') ||
    lower.includes('frustrat') ||
    lower.includes('broken') ||
    lower.includes('again') ||
    lower.includes('not received') ||
    lower.includes('issue')
  ) {
    sentiment = 'Negative';
  }

  const isRecallQuestion =
    /^(can you |do you )?(remember|check|confirm|tell me|what is)/i.test(trimmed) &&
    !lower.includes('delay') &&
    !lower.includes('broken') &&
    !lower.includes('stuck');

  const hasComplaintSignal =
    !isRecallQuestion &&
    (lower.includes('delay') ||
      lower.includes('late') ||
      lower.includes('stuck') ||
      lower.includes('broken') ||
      lower.includes('not received') ||
      lower.includes('not receive'));

  let memoryCategory = 'General';
  if (channel || notificationFrequency || responseStyle) memoryCategory = 'Preference';
  else if (hasComplaintSignal) memoryCategory = 'Complaint';
  else if (orderMatch) memoryCategory = 'Order';

  const frustrationDetected =
    lower.includes('again') ||
    lower.includes('frustrat') ||
    lower.includes('still') ||
    lower.includes('not received') ||
    lower.includes('broken') ||
    lower.includes('unacceptable') ||
    lower.includes('stuck');

  const frustrationLevel =
    lower.includes('unacceptable') || lower.includes('frustrat') || (lower.includes('still') && lower.includes('again'))
      ? 'High'
      : frustrationDetected
      ? 'Moderate'
      : 'Low';

  return {
    shouldRetain: !isTrivialGreeting,
    memoryCategory,
    issueCategory,
    sentiment,
    frustrationDetected,
    frustrationLevel,
    priority: frustrationLevel === 'High' ? 'Urgent' : sentiment === 'Negative' ? 'High' : 'Medium',
    channel,
    notificationFrequency,
    responseStyle,
    language: lower.includes('english') ? 'English' : null,
    orderReference: orderMatch ? orderMatch[1].toUpperCase() : null,
    newComplaint: hasComplaintSignal ? trimmed : null,
    resolvedComplaint:
      lower.includes('resolved') || lower.includes('that fixed it') || lower.includes('sorted'),
    troubleshootingStep: null,
    suggestedReplies: [
      'Can you share an update on my order?',
      'Please keep updates to email only.',
      'Thanks, you can mark this resolved.',
    ],
    followUpRecommendation: hasComplaintSignal
      ? 'Monitor order milestone and notify customer via their preferred channel.'
      : null,
    memorySummary: `Customer stated: "${trimmed}"`,
  };
}
