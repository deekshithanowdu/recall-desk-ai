export function createInitialSeedData() {
  const now = new Date().toISOString();

  return {
    customers: [
      {
        id: 'CUST001',
        bankId: 'recalldesk_cust001',
        name: 'Sarah Johnson',
        email: 'sarah.johnson@example.com',
        phone: '+1 (555) 234-8910',
        tier: 'Priority Member',
        orderReference: 'ORD1024',
        simulatedOrders: [
          {
            orderId: 'ORD1024',
            item: 'ErgoDesk Pro Standing Desk Converter',
            simulatedStatus: 'Delayed in Regional Transit Hub',
            simulatedEta: '3-5 business days (Simulated)',
            lastUpdated: now,
            isSimulated: true,
            disclaimer: 'Simulated demo order status — not connected to live carrier systems.',
          },
        ],
        preferences: {
          channel: 'Not set yet',
          notificationFrequency: 'Not set yet',
          responseStyle: 'Balanced',
          language: 'English',
        },
        previousComplaints: [],
        notes: [
          'Priority support customer profile with isolated Hindsight memory bank.',
        ],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'CUST002',
        bankId: 'recalldesk_cust002',
        name: 'Marcus Vance',
        email: 'marcus.vance@northstar-ops.io',
        phone: '+1 (555) 482-1190',
        tier: 'Business Pro',
        orderReference: 'ORD2048',
        simulatedOrders: [
          {
            orderId: 'ORD2048',
            item: 'CloudDock 12-Port USB-C Hub (x3)',
            simulatedStatus: 'Replacement Dispatched',
            simulatedEta: '2 business days (Simulated)',
            lastUpdated: '2026-12-14T14:20:00.000Z',
            isSimulated: true,
            disclaimer: 'Simulated demo order status — not connected to live carrier systems.',
          },
        ],
        preferences: {
          channel: 'Email',
          notificationFrequency: 'Normal',
          responseStyle: 'Concise / Short responses',
          language: 'English',
        },
        previousComplaints: [
          {
            id: 'CMP-201',
            issue: 'Defective HDMI port on CloudDock unit #2',
            category: 'Product Quality',
            status: 'resolved',
            reportedAt: '2026-12-12T10:15:00.000Z',
            troubleshootingTried: ['Firmware reset', 'Tested alternate 4K cable'],
            resolution: 'Issued replacement unit under ORD2048; customer asked for concise updates only.',
          },
        ],
        notes: [
          'Prefers concise, bulleted replies without long apologies.',
          'Firmware reset did not fix hardware HDMI port fault.',
        ],
        createdAt: '2026-12-10T09:00:00.000Z',
        updatedAt: '2026-12-14T14:20:00.000Z',
      },
      {
        id: 'CUST003',
        bankId: 'recalldesk_cust003',
        name: 'Elena Rostova',
        email: 'elena.r@atelierstudio.co',
        phone: '+1 (555) 790-3342',
        tier: 'Enterprise',
        orderReference: 'ORD3091',
        simulatedOrders: [
          {
            orderId: 'ORD3091',
            item: 'StudioMonitor Calibration Kit',
            simulatedStatus: 'Awaiting Billing Verification',
            simulatedEta: 'Pending hold release (Simulated)',
            lastUpdated: '2026-12-15T16:45:00.000Z',
            isSimulated: true,
            disclaimer: 'Simulated demo order status — not connected to live carrier systems.',
          },
        ],
        preferences: {
          channel: 'Email',
          notificationFrequency: 'Fewer notifications',
          responseStyle: 'Detailed technical steps',
          language: 'English',
        },
        previousComplaints: [
          {
            id: 'CMP-301',
            issue: 'Recurring invoice mismatch on tax-exempt PO',
            category: 'Payment',
            status: 'open',
            reportedAt: '2026-12-15T11:30:00.000Z',
            troubleshootingTried: ['Re-uploaded VAT certificate', 'Cleared browser billing cache'],
            resolution: 'Escalated to simulated billing queue; avoid suggesting cache clear again.',
          },
        ],
        notes: [
          'Repeatedly experienced tax-exempt invoice hold.',
          'Do NOT suggest clearing browser cache again — already tried unsuccessfully.',
        ],
        createdAt: '2026-12-08T11:00:00.000Z',
        updatedAt: '2026-12-15T16:45:00.000Z',
      },
    ],
    conversations: [
      {
        id: 'CONV-2001',
        customerId: 'CUST002',
        title: 'CloudDock HDMI port malfunction',
        status: 'resolved',
        priority: 'Medium',
        issueCategory: 'Product Quality',
        sentiment: 'Neutral',
        reportedIssues: ['Defective HDMI port on CloudDock unit #2'],
        createdAt: '2026-12-12T10:15:00.000Z',
        updatedAt: '2026-12-12T10:22:00.000Z',
        messages: [
          {
            id: 'MSG-1',
            role: 'user',
            content:
              'One of my CloudDock hubs from ORD2048 has a dead HDMI port. Already tried a 4K cable swap and firmware reset. Keep replies short.',
            timestamp: '2026-12-12T10:15:00.000Z',
            sentiment: 'Negative',
          },
          {
            id: 'MSG-2',
            role: 'assistant',
            content:
              'Got it, Marcus. Since you already tested an alternate 4K cable and firmware reset on ORD2048, we will skip repeat troubleshooting and ship a replacement hub. I have noted your preference for short replies.',
            timestamp: '2026-12-12T10:15:30.000Z',
            model: 'openai/gpt-oss-120b',
            durationMs: 640,
            recalledMemories: [],
            retainedMemory:
              'Customer Marcus Vance (ORD2048) reported dead HDMI port, already tried 4K cable swap and firmware reset; prefers concise short replies.',
          },
        ],
      },
      {
        id: 'CONV-3001',
        customerId: 'CUST003',
        title: 'Tax-exempt invoice hold on ORD3091',
        status: 'pending',
        priority: 'High',
        issueCategory: 'Payment',
        sentiment: 'Negative',
        reportedIssues: ['Recurring invoice mismatch on tax-exempt PO'],
        createdAt: '2026-12-15T11:30:00.000Z',
        updatedAt: '2026-12-15T11:35:00.000Z',
        messages: [
          {
            id: 'MSG-3',
            role: 'user',
            content:
              'ORD3091 is stuck on billing verification again. I already re-uploaded our VAT certificate and cleared my browser cache.',
            timestamp: '2026-12-15T11:30:00.000Z',
            sentiment: 'Negative',
          },
          {
            id: 'MSG-4',
            role: 'assistant',
            content:
              'Thank you for letting us know, Elena. I have noted that ORD3091 is held for tax-exempt billing verification and that you already re-uploaded the VAT certificate and cleared browser cache. I will keep notifications minimal via email while this is reviewed.',
            timestamp: '2026-12-15T11:30:40.000Z',
            model: 'openai/gpt-oss-120b',
            durationMs: 710,
            recalledMemories: [],
            retainedMemory:
              'Elena Rostova (ORD3091) reported recurring tax-exempt billing hold; already tried VAT re-upload and cache clear; prefers minimal email notifications.',
          },
        ],
      },
    ],
    memoryEvents: [],
    activityLogs: [],
    executionTraces: [],
    benchmarkHistory: [],
  };
}
