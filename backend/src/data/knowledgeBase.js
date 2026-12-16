export const KNOWLEDGE_BASE_ARTICLES = [
  {
    id: 'KB-01',
    category: 'Delivery',
    title: 'Delayed Shipment & Transit Hub Holds',
    summary:
      'Orders delayed in a regional transit hub typically clear within 3–5 business days. Agents should confirm the customer’s preferred notification channel and avoid requesting an order ID if already on file.',
    policy:
      'Acknowledge the delay empathetically, check simulated order tracking if available, respect notification frequency preferences, and offer carrier investigation or replacement/refund options if delayed beyond the expected window.',
  },
  {
    id: 'KB-02',
    category: 'Product Quality',
    title: 'Hardware Defect & Replacement Policy',
    summary:
      'If basic troubleshooting (cable swap, firmware reset) has already failed, do not ask the customer to repeat those steps. Proceed directly to replacement dispatch.',
    policy:
      'Check prior troubleshooting history in memory before suggesting steps. Issue replacement when hardware faults persist.',
  },
  {
    id: 'KB-03',
    category: 'Payment',
    title: 'Tax-Exempt Billing & Invoice Verification Holds',
    summary:
      'Tax-exempt purchase orders may enter billing verification. Once a VAT/tax certificate is uploaded, escalate to billing verification rather than asking the customer to clear browser cache again.',
    policy:
      'Confirm uploaded documentation status and respect minimal-notification preferences during billing review.',
  },
  {
    id: 'KB-04',
    category: 'Refund',
    title: 'Refund & Return Eligibility',
    summary:
      'Defective or severely delayed orders qualify for a full refund or priority replacement once verified by support.',
    policy:
      'Never fabricate processed refunds; clearly explain eligibility and next verification steps.',
  },
  {
    id: 'KB-05',
    category: 'General Support',
    title: 'Communication & Notification Preferences',
    summary:
      'RecallDesk AI honors customer preferences across sessions, including channel (Email, SMS, Phone), update frequency (Fewer notifications, Normal), and response length.',
    policy:
      'Always adapt tone, length, and channel commitments to the customer’s latest stored preference.',
  },
];

export function matchKnowledgeBase(query, category, articles = KNOWLEDGE_BASE_ARTICLES) {
  const q = (query || '').toLowerCase();
  const scored = (articles || KNOWLEDGE_BASE_ARTICLES).map((art) => {
    let score = 0;
    if (category && art.category.toLowerCase() === category.toLowerCase()) score += 3;
    const text = `${art.title} ${art.summary} ${art.policy}`.toLowerCase();
    for (const word of q.split(/\s+/).filter((w) => w.length > 3)) {
      if (text.includes(word)) score += 1;
    }
    return { ...art, score };
  });
  return scored
    .filter((a) => a.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);
}
