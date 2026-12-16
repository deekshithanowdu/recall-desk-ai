export function downloadConversationTranscript(conversation, customer) {
  if (!conversation) return;
  const lines = [
    `RecallDesk AI — Conversation Transcript`,
    `Conversation ID: ${conversation.id}`,
    `Title: ${conversation.title}`,
    `Customer: ${customer?.name || conversation.customerId} (${conversation.customerId})`,
    `Status: ${conversation.status} | Priority: ${conversation.priority || 'Medium'} | Assigned: ${
      conversation.assignedTo || 'AI Agent'
    }`,
    `Category: ${conversation.issueCategory || 'General Support'} | Sentiment: ${
      conversation.sentiment || 'Neutral'
    }`,
    conversation.summary ? `Summary: ${conversation.summary}` : null,
    `Created: ${conversation.createdAt}`,
    `----------------------------------------`,
    '',
    ...(conversation.messages || []).map((m) => {
      const speaker =
        m.role === 'user' ? customer?.name || conversation.customerId : 'RecallDesk AI';
      const memInfo =
        m.recalledMemories?.length > 0
          ? `\n  [Memories Recalled: ${m.recalledMemories.map((r) => r.text).join(' | ')}]`
          : '';
      return `[${m.timestamp}] ${speaker}:\n${m.content}${memInfo}\n`;
    }),
  ].filter((x) => x !== null);

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${conversation.id}-transcript.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
