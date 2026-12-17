import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  BrainCircuit,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Database,
  Download,
  ExternalLink,
  Hash,
  Lightbulb,
  Mail,
  MessageSquarePlus,
  Mic,
  MicOff,
  Package,
  Phone,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Upload,
  UserCheck,
  Users,
  Volume2,
} from 'lucide-react';
import { api } from '../services/api';
import { CustomerAvatar, formatTimestamp } from '../components/StatusBadge';
import { downloadConversationTranscript } from '../utils/exportTranscript';

const QUICK_SCENARIOS = [
  {
    label: 'Session 1: Order Delay + Email',
    newSession: false,
    text: 'My order ORD1024 is delayed. I prefer email updates.',
  },
  {
    label: 'Session 2: Recall Issue',
    newSession: true,
    text: 'Can you remember my previous issue?',
  },
  {
    label: 'Session 3: Fewer Updates',
    newSession: true,
    text: 'Please send fewer updates.',
  },
  {
    label: 'Session 4: Verify Preference',
    newSession: true,
    text: 'What is my preferred communication method?',
  },
];

const STATUS_BADGE = {
  open: 'bg-[#EEF0FF] text-[#4F46E5] border-indigo-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const PRIORITY_BADGE = {
  Urgent: 'bg-rose-50 text-rose-700 border-rose-200',
  High: 'bg-amber-50 text-amber-800 border-amber-200',
  Medium: 'bg-slate-100 text-slate-700 border-slate-200',
  Low: 'bg-slate-50 text-slate-500 border-slate-200',
};

function renderFormattedText(text) {
  if (!text) return null;
  return text.split('\n').map((line, lineIdx) => {
    const cleanedLine = line.replace(/^\s*[\*\-]\s+/, '• ');
    const parts = cleanedLine.split(/(\*\*[^*]+\*\*)/g);
    return (
      <div key={lineIdx} className={line.trim() === '' ? 'h-2' : ''}>
        {parts.map((part, partIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={partIdx} className="font-semibold text-slate-900">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <React.Fragment key={partIdx}>{part}</React.Fragment>;
        })}
      </div>
    );
  });
}

export default function ChatPage({
  customers,
  selectedCustomerId,
  onSelectCustomerId,
  activeConversationId,
  onSelectConversationId,
  onDataUpdated,
}) {
  const [allConversations, setAllConversations] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusTab, setStatusTab] = useState('all');
  const [queueFilter, setQueueFilter] = useState('all');
  const [composerTab, setComposerTab] = useState('reply'); // 'reply' | 'notes'
  const [rightTab, setRightTab] = useState('details'); // 'details' | 'activity'
  const [openSections, setOpenSections] = useState({
    contact: true,
    summary: true,
    orders: true,
    memories: true,
  });
  const [customerMemoryEvents, setCustomerMemoryEvents] = useState([]);

  const [input, setInput] = useState('');
  const [pendingUserMessage, setPendingUserMessage] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [useMemory, setUseMemory] = useState(true);
  const [model, setModel] = useState('openai/gpt-oss-120b');
  const [channel, setChannel] = useState('web_chat');
  const [channelStatuses, setChannelStatuses] = useState([]);
  const [formattedDraft, setFormattedDraft] = useState(null);
  const [formattingChannel, setFormattingChannel] = useState(false);
  const [channelActionNote, setChannelActionNote] = useState('');
  const [copiedReply, setCopiedReply] = useState(false);
  const [listeningVoice, setListeningVoice] = useState(false);
  const [transcribingVoice, setTranscribingVoice] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');
  const [expandedMemoryMsgId, setExpandedMemoryMsgId] = useState(null);
  const [expandedEvalMsgId, setExpandedEvalMsgId] = useState(null);
  const [showScenarios, setShowScenarios] = useState(false);
  const bottomRef = useRef(null);
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);

  const customerMap = useMemo(
    () => Object.fromEntries(customers.map((c) => [c.id, c])),
    [customers]
  );

  const loadAllConversations = async () => {
    const data = await api.getConversations();
    const list = data.conversations || [];
    setAllConversations(list);
    return list;
  };

  useEffect(() => {
    loadAllConversations().then((list) => {
      if (!activeConversationId && list.length > 0) {
        const matchForCustomer = list.find((c) => c.customerId === selectedCustomerId);
        if (matchForCustomer) {
          onSelectCustomerId(matchForCustomer.customerId);
          onSelectConversationId(matchForCustomer.id);
        } else if (!selectedCustomerId) {
          onSelectCustomerId(list[0].customerId);
          onSelectConversationId(list[0].id);
        }
      }
    });
  }, []);

  const activeConversation = useMemo(
    () => allConversations.find((c) => c.id === activeConversationId) || null,
    [allConversations, activeConversationId]
  );

  const selectedCustomer = useMemo(() => {
    const targetId = activeConversation?.customerId || selectedCustomerId;
    return customers.find((c) => c.id === targetId) || customers[0];
  }, [customers, activeConversation, selectedCustomerId]);

  useEffect(() => {
    if (!selectedCustomer?.id) return;
    api
      .getCustomer(selectedCustomer.id)
      .then((res) => setCustomerMemoryEvents(res.memoryEvents || []))
      .catch(() => setCustomerMemoryEvents([]));
  }, [selectedCustomer?.id, allConversations.length, activeConversation?.messages?.length]);

  useEffect(() => {
    api
      .getChannelsStatus()
      .then((res) => setChannelStatuses(res.channels || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setChannel(activeConversation?.channel || 'web_chat');
    setFormattedDraft(activeConversation?.formattedChannelDraft || null);
    setChannelActionNote('');
  }, [activeConversation?.id, activeConversation?.channel]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages?.length, sending, pendingUserMessage]);

  // Queue counts
  const counts = useMemo(() => {
    const unassigned = allConversations.filter(
      (c) => !c.assignedTo || c.assignedTo === 'Unassigned'
    ).length;
    const assignedAi = allConversations.filter(
      (c) => (c.assignedTo || 'AI Agent') === 'AI Agent'
    ).length;
    const open = allConversations.filter(
      (c) => c.status === 'open' || c.status === 'pending'
    ).length;
    const resolved = allConversations.filter((c) => c.status === 'resolved').length;
    return {
      all: allConversations.length,
      unassigned,
      assignedAi,
      open,
      resolved,
    };
  }, [allConversations]);

  const filteredConversations = useMemo(() => {
    return allConversations.filter((conv) => {
      if (statusTab === 'open' && conv.status !== 'open' && conv.status !== 'pending') {
        return false;
      }
      if (statusTab === 'resolved' && conv.status !== 'resolved') {
        return false;
      }
      if (
        queueFilter === 'unassigned' &&
        conv.assignedTo &&
        conv.assignedTo !== 'Unassigned'
      ) {
        return false;
      }
      if (queueFilter === 'assigned_ai' && (conv.assignedTo || 'AI Agent') !== 'AI Agent') {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const cust = customerMap[conv.customerId];
        const msgMatch = (conv.messages || []).some((m) =>
          m.content.toLowerCase().includes(q)
        );
        return (
          conv.title.toLowerCase().includes(q) ||
          (cust?.name || '').toLowerCase().includes(q) ||
          (cust?.orderReference || '').toLowerCase().includes(q) ||
          msgMatch
        );
      }
      return true;
    });
  }, [allConversations, statusTab, queueFilter, searchQuery, customerMap]);

  const handleSelectThread = (conv) => {
    onSelectCustomerId(conv.customerId);
    onSelectConversationId(conv.id);
    setError('');
  };

  const handleStartNewSession = async (targetCustId = selectedCustomer?.id) => {
    if (!targetCustId) return null;
    setError('');
    const cust = customerMap[targetCustId];
    const { conversation } = await api.createConversation({
      customerId: targetCustId,
      title: `New Thread · ${cust?.name || targetCustId}`,
    });
    await loadAllConversations();
    onSelectCustomerId(targetCustId);
    onSelectConversationId(conversation.id);
    await onDataUpdated();
    return conversation.id;
  };

  const handleUpdateConversation = async (patch) => {
    if (!activeConversation) return;
    const { conversation } = await api.updateConversation(activeConversation.id, patch);
    setAllConversations((prev) =>
      prev.map((c) => (c.id === conversation.id ? conversation : c))
    );
    await onDataUpdated();
  };

  const sendMessage = async ({
    textOverride,
    forceNewSession = false,
    resolveAfter = false,
  } = {}) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || !selectedCustomer || sending) return;

    setSending(true);
    setError('');
    const previousInput = input;
    if (!textOverride) {
      setInput('');
    }
    if (composerTab === 'reply' || textOverride) {
      setPendingUserMessage({
        id: `pending-${Date.now()}`,
        content: trimmed,
        timestamp: new Date().toISOString(),
      });
    }
    try {
      if (composerTab === 'notes' && !textOverride) {
        if (activeConversation?.id) {
          await api.addConversationNote(activeConversation.id, {
            author: 'Support Agent',
            content: trimmed,
          });
        }
        await api.retainNote(
          selectedCustomer.id,
          trimmed,
          `Internal agent note from Inbox (${activeConversation?.id || 'general'})`,
          'General'
        );
        await loadAllConversations();
        const res = await api.getCustomer(selectedCustomer.id);
        setCustomerMemoryEvents(res.memoryEvents || []);
        await onDataUpdated();
        return;
      }

      let targetConversationId = activeConversationId;
      if (forceNewSession) {
        targetConversationId = await handleStartNewSession(selectedCustomer.id);
      }

      const result = await api.sendChatMessage({
        customerId: selectedCustomer.id,
        conversationId: targetConversationId,
        message: trimmed,
        model,
        useMemory,
        channel,
      });

      if (resolveAfter && result.conversation?.id) {
        await api.updateConversation(result.conversation.id, { status: 'resolved' });
      }

      await loadAllConversations();
      onSelectCustomerId(selectedCustomer.id);
      onSelectConversationId(result.conversation.id);
      await onDataUpdated();
    } catch (err) {
      if (!textOverride) setInput(previousInput);
      setError(err.message || 'Failed to send message.');
    } finally {
      setPendingUserMessage(null);
      setSending(false);
    }
  };

  const latestAssistantMessage = useMemo(() => {
    const msgs = activeConversation?.messages || [];
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      if (msgs[i].role === 'assistant') return msgs[i];
    }
    return null;
  }, [activeConversation]);

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleHandoffToggle = async () => {
    if (!activeConversation) return;
    const isHuman = Boolean(activeConversation.humanTakeover);
    const { conversation } = await api.handoffConversation(activeConversation.id, {
      assignedTo: isHuman ? 'AI Agent' : 'Tier 2 Specialist',
      reason: isHuman
        ? 'Resumed automated AI assistance with full Hindsight context'
        : 'Human agent takeover preserving Hindsight memory context',
    });
    setAllConversations((prev) => prev.map((c) => (c.id === conversation.id ? conversation : c)));
    await onDataUpdated();
  };

  const handleReopen = async () => {
    if (!activeConversation) return;
    const { conversation } = await api.reopenConversation(activeConversation.id);
    setAllConversations((prev) => prev.map((c) => (c.id === conversation.id ? conversation : c)));
    await onDataUpdated();
  };

  const handleMessageFeedback = async (msgId, rating) => {
    if (!activeConversation) return;
    await api.submitMessageFeedback(activeConversation.id, { messageId: msgId, rating });
    await loadAllConversations();
  };

  const handleResolveApproval = async (approvalId, decision) => {
    await api.resolveApproval(approvalId, { decision, actor: 'Support Admin' });
    await loadAllConversations();
    await onDataUpdated();
  };

  const handleChannelChange = async (nextChannel) => {
    setChannel(nextChannel);
    setCopiedReply(false);
    setChannelActionNote('');
    setFormattedDraft(null);
    if (activeConversation) {
      await handleUpdateConversation({ channel: nextChannel });
    }
  };

  const handleFormatLatestForChannel = async (targetChannel = channel) => {
    const sourceText = latestAssistantMessage?.content || input.trim();
    if (!sourceText || !selectedCustomer) {
      setChannelActionNote('Send or draft an AI reply first to format it for this channel.');
      return;
    }
    setFormattingChannel(true);
    setChannelActionNote('');
    try {
      const res = await api.formatChannelReply({
        customerId: selectedCustomer.id,
        conversationId: activeConversation?.id || null,
        channel: targetChannel,
        content: sourceText,
        model,
      });
      setFormattedDraft({ channel: targetChannel, content: res.formattedContent, durationMs: res.durationMs });
      await onDataUpdated();
    } catch (err) {
      setChannelActionNote(`Format failed: ${err.message}`);
    } finally {
      setFormattingChannel(false);
    }
  };

  const handleDispatchChannel = async () => {
    const textToSend = formattedDraft?.content || latestAssistantMessage?.content || input.trim();
    if (!textToSend || !selectedCustomer) return;
    const res = await api.dispatchChannelMessage({
      customerId: selectedCustomer.id,
      conversationId: activeConversation?.id || null,
      channel,
      recipient: selectedCustomer.email || selectedCustomer.phone || selectedCustomer.name,
      content: textToSend,
    });
    setChannelActionNote(
      res.liveIntegration
        ? `Sent live via ${channel} integration.`
        : `Logged ${channel} handoff & copied draft ready to send.`
    );
    await onDataUpdated();
  };

  const handleCopyDraft = async () => {
    const content = formattedDraft?.content || latestAssistantMessage?.content || input.trim();
    if (!content || !navigator.clipboard) return;
    await navigator.clipboard.writeText(content);
    setCopiedReply(true);
    setTimeout(() => setCopiedReply(false), 2000);
  };

  const openWhatsAppClient = () => {
    const text = encodeURIComponent(
      formattedDraft?.content || latestAssistantMessage?.content || input.trim() || ''
    );
    const digits = (selectedCustomer?.phone || '').replace(/[^0-9]/g, '');
    const url = digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    handleDispatchChannel();
  };

  const openEmailClient = () => {
    const text = formattedDraft?.content || latestAssistantMessage?.content || input.trim() || '';
    const subject = encodeURIComponent(
      `RecallDesk Support Update · ${selectedCustomer?.orderReference || selectedCustomer?.id || ''}`
    );
    const body = encodeURIComponent(text);
    const to = encodeURIComponent(selectedCustomer?.email || '');
    window.open(`mailto:${to}?subject=${subject}&body=${body}`, '_blank');
    handleDispatchChannel();
  };

  const transcribeAudioBlob = async (blob, filename = 'recording.webm') => {
    setTranscribingVoice(true);
    setVoiceNote('Transcribing voice audio with Groq Whisper...');
    try {
      const reader = new FileReader();
      const base64 = await new Promise((resolve, reject) => {
        reader.onloadend = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      const res = await api.transcribeVoice({
        audioBase64: base64,
        filename,
        mimeType: blob.type || 'audio/webm',
      });
      if (res.text) {
        setInput((prev) => (prev ? `${prev} ${res.text}` : res.text));
        setVoiceNote(`Transcribed via ${res.model} (${res.durationMs}ms).`);
      } else {
        setVoiceNote('No speech was detected in the audio recording.');
      }
    } catch (err) {
      setVoiceNote(`Audio transcription failed: ${err.message}`);
    } finally {
      setTranscribingVoice(false);
    }
  };

  const startMediaRecorderFallback = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceNote('Microphone blocked or unsupported in this window — use Upload Audio.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      setListeningVoice(true);
      setVoiceNote('Recording audio... click Stop Recording when finished.');

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setListeningVoice(false);
        mediaRecorderRef.current = null;
        if (chunks.length > 0) {
          await transcribeAudioBlob(
            new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }),
            'mic-recording.webm'
          );
        }
      };
      recorder.start();
    } catch (err) {
      setListeningVoice(false);
      const name = err?.name || '';
      setVoiceNote(
        name === 'NotAllowedError' || name === 'PermissionDeniedError'
          ? 'Microphone permission denied in browser — allow Microphone for localhost:5173 or click Upload Audio.'
          : name === 'NotFoundError' || name === 'DevicesNotFoundError'
          ? 'No microphone device found — click Upload Audio (.mp3/.wav/.webm) to transcribe.'
          : `Microphone error (${name || err?.message}). Use Upload Audio.`
      );
    }
  };

  const handleVoiceInput = async () => {
    if (listeningVoice) {
      recognitionRef.current?.stop();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setListeningVoice(false);
      return;
    }
    setVoiceNote('');
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      await startMediaRecorderFallback();
      return;
    }
    await startMediaRecorderFallback();
  };

  const handleAudioFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await transcribeAudioBlob(file, file.name);
    e.target.value = '';
  };

  const handleSpeakReply = (text) => {
    if (!window.speechSynthesis || !text) {
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_4px_rgba(15,23,42,0.04)] lg:grid-cols-12 min-h-[680px] lg:h-[calc(100vh-140px)]">
      {/* LEFT PANE: Inbox Conversations List (SAAS First / Relay Model) */}
      <div className="flex flex-col border-b border-slate-200/80 bg-white lg:col-span-3 lg:border-b-0 lg:border-r min-h-0 overflow-hidden">
        {/* Top Inbox Header */}
        <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">Inbox</h2>
          <div className="flex items-center gap-1.5">
            <select
              value={selectedCustomer?.id || ''}
              onChange={(e) => {
                const nextId = e.target.value;
                onSelectCustomerId(nextId);
                const match = allConversations.find((c) => c.customerId === nextId);
                if (match) {
                  setStatusTab('all');
                  setQueueFilter('all');
                  onSelectConversationId(match.id);
                } else {
                  onSelectConversationId(null);
                }
              }}
              className="max-w-[110px] truncate rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700"
              title="Switch active customer"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => handleStartNewSession(selectedCustomer?.id)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 transition"
              title="Start new conversation thread"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              New
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="px-4 pb-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search all conversations"
              className="w-full rounded-xl border border-slate-200/90 bg-slate-50/70 pl-8 pr-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#635BFF] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Status Tabs (Open | Resolved | All) */}
        <div className="flex items-center gap-5 border-b border-slate-200/80 px-4 text-xs font-semibold">
          {[
            ['open', `Open (${counts.open})`],
            ['resolved', `Resolved (${counts.resolved})`],
            ['all', `All (${counts.all})`],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setStatusTab(key)}
              className={`pb-2.5 border-b-2 transition ${
                statusTab === key
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Conversations Queue Filters */}
        <div className="border-b border-slate-100 px-3 py-2.5 space-y-0.5 text-xs">
          <div className="px-2 pb-1 text-[11px] font-bold text-slate-800 flex items-center justify-between">
            <span>Conversations</span>
            <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
          </div>
          {[
            ['unassigned', 'Unassigned', counts.unassigned, Users],
            ['assigned_ai', 'Assigned to AI', counts.assignedAi, UserCheck],
            ['all', 'All', counts.all, Hash],
          ].map(([id, label, count, Icon]) => {
            const active = queueFilter === id;
            return (
              <button
                key={id}
                onClick={() => setQueueFilter(id)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 transition ${
                  active
                    ? 'bg-[#EEF0FF] text-[#4F46E5] font-semibold'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </span>
                <span className="text-[11px] font-semibold">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Thread List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {filteredConversations.map((conv) => {
            const cust = customerMap[conv.customerId];
            const active = conv.id === activeConversation?.id;
            const lastMsg = conv.messages?.[conv.messages.length - 1];
            const preview = lastMsg?.content || conv.title;
            return (
              <button
                key={conv.id}
                onClick={() => handleSelectThread(conv)}
                className={`flex w-full items-start gap-2.5 px-4 py-3 text-left transition ${
                  active ? 'bg-[#F5F6FF]' : 'hover:bg-slate-50/80'
                }`}
              >
                <CustomerAvatar
                  name={cust?.name || conv.customerId}
                  id={conv.customerId}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-slate-900">
                      {cust?.name || conv.customerId}
                    </span>
                    <span className="shrink-0 text-[10px] text-slate-400">
                      {formatTimestamp(conv.updatedAt)}
                    </span>
                  </div>
                  <div className="truncate text-[11px] font-medium text-slate-700 mt-0.5">
                    {conv.title}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <span className="truncate text-[11px] text-slate-400">{preview}</span>
                    {conv.status !== 'resolved' && (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#635BFF]" />
                    )}
                  </div>
                </div>
              </button>
            );
          })}
          {filteredConversations.length === 0 && (
            <div className="p-8 text-center text-xs text-slate-400">
              No conversations match this filter.
            </div>
          )}
        </div>
      </div>

      {/* CENTER PANE: Message Stream & Rich Composer */}
      <div className="flex flex-col bg-[#FAFAFC] lg:col-span-6 min-h-0 overflow-hidden">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-5 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedCustomer && (
              <CustomerAvatar name={selectedCustomer.name} id={selectedCustomer.id} size="sm" />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-bold text-slate-900 truncate">
                  {selectedCustomer?.name}
                </span>
                {activeConversation?.issueCategory && (
                  <span className="rounded-md bg-[#EEF0FF] px-2 py-0.5 text-[10px] font-semibold text-[#4F46E5]">
                    {activeConversation.issueCategory}
                  </span>
                )}
                {activeConversation?.intent && (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    Intent: {activeConversation.intent}
                  </span>
                )}
                {activeConversation?.escalationRecommended && (
                  <span className="rounded-md bg-rose-100 border border-rose-300 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                    Escalation Recommended
                  </span>
                )}
                {activeConversation?.frustrationDetected && (
                  <span className="rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                    Frustration: {activeConversation.frustrationLevel}
                  </span>
                )}
                {activeConversation?.recurringComplaint && (
                  <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                    Recurring
                  </span>
                )}
                {activeConversation?.previousResolutionsRecognized?.length > 0 && (
                  <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                    Prior Resolution
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {activeConversation ? activeConversation.title : 'New Conversation'} ·{' '}
                {selectedCustomer?.orderReference || selectedCustomer?.id}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {activeConversation && (
              <>
                <select
                  value={activeConversation.assignedTo || 'AI Agent'}
                  onChange={(e) => handleUpdateConversation({ assignedTo: e.target.value })}
                  className="rounded-lg border border-indigo-200/80 bg-[#EEF0FF] px-2.5 py-1 text-[11px] font-semibold text-[#4F46E5] focus:outline-none"
                  title="Assign conversation"
                >
                  <option value="AI Agent">Assigned: AI Agent</option>
                  <option value="Tier 2 Specialist">Tier 2 Specialist</option>
                  <option value="Billing Team">Billing Team</option>
                  <option value="Unassigned">Unassigned</option>
                </select>

                <select
                  value={activeConversation.priority || 'Medium'}
                  onChange={(e) => handleUpdateConversation({ priority: e.target.value })}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-semibold focus:outline-none ${
                    PRIORITY_BADGE[activeConversation.priority] || PRIORITY_BADGE.Medium
                  }`}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>

                <button
                  onClick={handleHandoffToggle}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                    activeConversation.humanTakeover
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                  title="Hand off between AI and human agent without losing Hindsight memory"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  {activeConversation.humanTakeover ? 'Resume AI' : 'Human Takeover'}
                </button>

                {activeConversation.status === 'resolved' ? (
                  <button
                    onClick={handleReopen}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-[#EEF0FF] px-2 py-1 text-[11px] font-semibold text-[#4F46E5] hover:bg-indigo-100"
                    title="Reopen resolved ticket"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reopen
                  </button>
                ) : (
                  <button
                    onClick={() => handleUpdateConversation({ status: 'resolved' })}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                      STATUS_BADGE[activeConversation.status] || STATUS_BADGE.open
                    }`}
                    title="Mark resolved"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Resolve
                  </button>
                )}

                <button
                  onClick={() =>
                    downloadConversationTranscript(activeConversation, selectedCustomer)
                  }
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                  title="Export transcript"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Sub-bar: Model + Hindsight Toggle + Quick Scenarios */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 bg-white/80 px-5 py-2 text-[11px]">
          <div className="flex items-center gap-2">
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-medium text-slate-700 focus:outline-none"
            >
              <option value="openai/gpt-oss-120b">Standard AI Mode</option>
              <option value="qwen/qwen3.8-27b">Deep Reasoning Mode</option>
            </select>
            <button
              onClick={() => setUseMemory((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-semibold transition ${
                useMemory
                  ? 'border-indigo-200 bg-[#EEF0FF] text-[#4F46E5]'
                  : 'border-slate-200 bg-slate-100 text-slate-500'
              }`}
            >
              <BrainCircuit className="h-3 w-3" />
              Hindsight {useMemory ? 'ON' : 'OFF'}
            </button>
            <select
              value={channel}
              onChange={(e) => handleChannelChange(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-medium text-slate-700 focus:outline-none"
              title="Select active channel & formatting actions"
            >
              <option value="web_chat">Live Web Chat</option>
              <option value="voice">Voice AI (Mic & Audio)</option>
              <option value="email">Email</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="instagram">Instagram DM</option>
              <option value="messenger">Messenger</option>
            </select>
          </div>

          {selectedCustomer?.id === 'CUST001' && (
            <button
              onClick={() => setShowScenarios((v) => !v)}
              className="inline-flex items-center gap-1 font-semibold text-[#635BFF] hover:underline"
            >
              <Sparkles className="h-3 w-3" />
              {showScenarios ? 'Hide Demo Prompts' : 'Deekshitha Demo Prompts'}
            </button>
          )}
        </div>

        {channel !== 'web_chat' && (
          <div className="border-b border-indigo-100 bg-[#F8F9FF] px-5 py-2.5 text-[11px] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-slate-700">
                <span className="rounded-full bg-[#EEF0FF] px-2.5 py-0.5 font-bold uppercase text-[#4F46E5]">
                  {channel.replace('_', ' ')}
                </span>
                <span>
                  {channel === 'voice'
                    ? 'Record voice or upload an audio file to transcribe via Groq Whisper.'
                    : channelStatuses.find((c) => c.id === channel)?.connected
                    ? 'Live channel connected.'
                    : 'Format AI replies for this channel, copy, or launch client handoff.'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {channel === 'voice' ? (
                  <>
                    <button
                      type="button"
                      onClick={handleVoiceInput}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold ${
                        listeningVoice
                          ? 'border-rose-300 bg-rose-50 text-rose-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {listeningVoice ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                      {listeningVoice ? 'Stop Mic' : 'Record Mic'}
                    </button>
                    <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 font-semibold text-[#4F46E5] hover:bg-indigo-50">
                      <Upload className="h-3 w-3" />
                      {transcribingVoice ? 'Transcribing...' : 'Upload Audio'}
                      <input
                        type="file"
                        accept="audio/*,.mp3,.wav,.webm,.m4a"
                        onChange={handleAudioFileUpload}
                        className="hidden"
                      />
                    </label>
                    {latestAssistantMessage?.content && (
                      <button
                        type="button"
                        onClick={() => handleSpeakReply(latestAssistantMessage.content)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Volume2 className="h-3 w-3" />
                        Speak Reply
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={formattingChannel}
                      onClick={() => handleFormatLatestForChannel(channel)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#635BFF] px-2.5 py-1 font-semibold text-white hover:bg-[#5249F5] disabled:opacity-50"
                    >
                      <Sparkles className="h-3 w-3" />
                      {formattingChannel ? 'Formatting...' : `Format Reply`}
                    </button>
                    {channel === 'whatsapp' && (
                      <button
                        type="button"
                        onClick={openWhatsAppClient}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Open WhatsApp
                      </button>
                    )}
                    {channel === 'email' && (
                      <button
                        type="button"
                        onClick={openEmailClient}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 font-semibold text-[#4F46E5] hover:bg-indigo-50"
                      >
                        <Mail className="h-3 w-3" />
                        Open Email App
                      </button>
                    )}
                    {(channel === 'instagram' || channel === 'messenger') && (
                      <button
                        type="button"
                        onClick={handleDispatchChannel}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 font-semibold text-[#4F46E5] hover:bg-indigo-50"
                      >
                        <Send className="h-3 w-3" />
                        Log DM Dispatch
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCopyDraft}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Copy className="h-3 w-3" />
                      {copiedReply ? 'Copied!' : 'Copy'}
                    </button>
                  </>
                )}
              </div>
            </div>

            {voiceNote && channel === 'voice' && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-amber-900">
                <span>{voiceNote}</span>
                <button onClick={() => setVoiceNote('')} className="font-bold hover:underline">
                  Dismiss
                </button>
              </div>
            )}

            {channelActionNote && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-emerald-800">
                {channelActionNote}
              </div>
            )}

            {formattedDraft?.channel === channel && formattedDraft?.content && (
              <div className="rounded-xl border border-indigo-200 bg-white p-3 text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                <div className="text-[10px] font-bold uppercase text-[#4F46E5] mb-1">
                  Formatted {channel.toUpperCase()} Draft Ready
                </div>
                {formattedDraft.content}
              </div>
            )}
          </div>
        )}

        {showScenarios && selectedCustomer?.id === 'CUST001' && (
          <div className="border-b border-indigo-100 bg-[#F5F6FF] px-5 py-2 flex flex-wrap gap-1.5">
            {QUICK_SCENARIOS.map((step) => (
              <button
                key={step.label}
                disabled={sending}
                onClick={() =>
                  sendMessage({
                    textOverride: step.text,
                    forceNewSession:
                      step.newSession && Boolean(activeConversation?.messages?.length),
                  })
                }
                className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-medium text-[#4F46E5] hover:bg-indigo-50 disabled:opacity-50"
              >
                {step.label}
              </button>
            ))}
          </div>
        )}

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Date Divider (Relay / SAAS First Style) */}
          <div className="relative flex items-center justify-center py-1">
            <div className="absolute inset-x-0 top-1/2 h-px bg-indigo-200/70" />
            <span className="relative rounded-full border border-indigo-200 bg-white px-3 py-0.5 text-[10px] font-semibold text-[#4F46E5]">
              Today
            </span>
          </div>

          {(!activeConversation || activeConversation.messages.length === 0) && (
            <div className="flex flex-col items-center justify-center py-14 text-center text-slate-500">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF0FF] text-[#635BFF] mb-3">
                <BrainCircuit className="h-6 w-6" />
              </div>
              <div className="text-sm font-semibold text-slate-800">
                Start conversation with {selectedCustomer?.name}
              </div>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Type a customer message below (or switch to <strong>Notes</strong> to save a
                persistent Hindsight memory note).
              </p>
            </div>
          )}

          {(activeConversation?.messages || []).map((msg) => {
            const isUser = msg.role === 'user';
            const recalledCount = msg.recalledMemories?.length || 0;
            const expanded = expandedMemoryMsgId === msg.id;

            if (isUser) {
              return (
                <div key={msg.id} className="flex items-end gap-2.5">
                  <CustomerAvatar
                    name={selectedCustomer?.name || 'Customer'}
                    id={selectedCustomer?.id || ''}
                    size="sm"
                  />
                  <div className="max-w-[78%] space-y-1">
                    <div className="rounded-2xl rounded-bl-sm border border-slate-200/80 bg-[#FEF9E7] px-4 py-3 text-sm text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                      <div className="text-[10px] font-bold text-amber-900 mb-1">
                        {selectedCustomer?.name}
                      </div>
                      <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>
                    </div>
                    <div className="text-[10px] text-slate-400 pl-1">
                      {formatTimestamp(msg.timestamp)}
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex flex-col items-end space-y-1.5">
                <div className="flex items-end gap-2.5 max-w-[84%]">
                  <div className="rounded-2xl rounded-br-sm border border-slate-200/80 bg-white px-4 py-3.5 text-sm text-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                    <div className="leading-relaxed space-y-0.5">
                      {renderFormattedText(msg.content)}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-4 border-t border-slate-100 pt-2 text-[10px] text-slate-400">
                      <span>AI Support · {msg.durationMs}ms</span>
                      <span>{formatTimestamp(msg.timestamp)}</span>
                    </div>
                  </div>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#635BFF] to-violet-600 text-white shadow-sm">
                    <Bot className="h-4 w-4" />
                  </div>
                </div>

                {/* Memory & Policy Pills */}
                <div className="flex flex-wrap items-center justify-end gap-1.5 pr-10">
                  {msg.mode === 'without_memory' ? (
                    <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                      Memory Disabled
                    </span>
                  ) : (
                    <>
                      <button
                        onClick={() => setExpandedMemoryMsgId(expanded ? null : msg.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-[#EEF0FF] px-2.5 py-0.5 text-[10px] font-semibold text-[#4F46E5] hover:bg-indigo-100 transition"
                      >
                        <BrainCircuit className="h-3 w-3" />
                        Recalled {recalledCount} memor{recalledCount === 1 ? 'y' : 'ies'}
                        {recalledCount > 0 &&
                          (expanded ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          ))}
                      </button>

                      {msg.hindsightRetainConnected ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <Database className="h-3 w-3" />
                          Retained
                        </span>
                      ) : msg.hindsightRetainSkipped ? (
                        <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-medium text-slate-600">
                          Retain Skipped
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-semibold text-rose-700"
                          title={msg.hindsightRetainError || msg.hindsightRecallError || ''}
                        >
                          <AlertTriangle className="h-3 w-3" />
                          Hindsight Error
                        </span>
                      )}

                      {msg.kbUsed?.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-medium text-slate-600">
                          <BookOpen className="h-3 w-3 text-[#635BFF]" />
                          {msg.kbUsed[0].id}
                        </span>
                      )}

                      {msg.qualityEvaluation && (
                        <button
                          onClick={() =>
                            setExpandedEvalMsgId(expandedEvalMsgId === msg.id ? null : msg.id)
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-50"
                          title={msg.qualityEvaluation.disclaimer}
                        >
                          <ShieldCheck className="h-3 w-3" />
                          Eval {msg.qualityEvaluation.overallScore}/100
                        </button>
                      )}

                      <button
                        onClick={() => handleSpeakReply(msg.content)}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] text-slate-600 hover:bg-slate-50"
                        title="Read AI reply aloud (Text-to-Speech)"
                      >
                        <Volume2 className="h-3 w-3" />
                      </button>

                      <button
                        onClick={() => handleMessageFeedback(msg.id, 'helpful')}
                        className={`rounded-full border px-1.5 py-0.5 text-[10px] ${
                          msg.humanFeedback?.rating === 'helpful'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-white text-slate-400 hover:text-emerald-600'
                        }`}
                        title="Mark AI reply helpful"
                      >
                        <ThumbsUp className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => handleMessageFeedback(msg.id, 'needs_review')}
                        className={`rounded-full border px-1.5 py-0.5 text-[10px] ${
                          msg.humanFeedback?.rating === 'needs_review'
                            ? 'border-rose-300 bg-rose-50 text-rose-700'
                            : 'border-slate-200 bg-white text-slate-400 hover:text-rose-600'
                        }`}
                        title="Flag AI reply for human review"
                      >
                        <ThumbsDown className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>

                {expandedEvalMsgId === msg.id && msg.qualityEvaluation && (
                  <div className="mr-10 w-full max-w-[82%] rounded-xl border border-indigo-200 bg-[#FAFBFF] p-3 text-xs text-slate-700 shadow-sm space-y-1.5">
                    <div className="flex items-center justify-between font-semibold text-[#4F46E5]">
                      <span>AI Quality Evaluator ({msg.qualityEvaluation.overallScore}/100)</span>
                      <span className="text-[10px] font-normal text-slate-500">
                        {msg.qualityEvaluation.disclaimer}
                      </span>
                    </div>
                    <p>{msg.qualityEvaluation.explanation}</p>
                    <div className="text-[11px] text-slate-500">
                      Memory Use: {msg.qualityEvaluation.memoryUtilizationScore}/100 · Risk:{' '}
                      {msg.qualityEvaluation.hallucinationRisk} · Preferences:{' '}
                      {msg.qualityEvaluation.preferenceConsistency}
                    </div>
                  </div>
                )}

                {msg.pendingApproval && msg.pendingApproval.status === 'pending' && (
                  <div className="mr-10 w-full max-w-[82%] rounded-xl border border-amber-300 bg-amber-50/80 p-3 text-xs space-y-2">
                    <div className="flex items-center gap-1.5 font-bold text-amber-950">
                      <ShieldAlert className="h-4 w-4 text-amber-700" />
                      Human Approval Required: {msg.pendingApproval.title}
                    </div>
                    <p className="text-amber-900">{msg.pendingApproval.description}</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleResolveApproval(msg.pendingApproval.id, 'approved')}
                        className="rounded-lg bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-700"
                      >
                        Approve Action
                      </button>
                      <button
                        onClick={() => handleResolveApproval(msg.pendingApproval.id, 'rejected')}
                        className="rounded-lg border border-rose-300 bg-white px-3 py-1 font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                )}

                {expanded && recalledCount > 0 && (
                  <div className="mr-10 w-full max-w-[82%] rounded-xl border border-indigo-200 bg-white p-3 text-xs text-slate-700 shadow-sm space-y-1.5">
                    <div className="font-semibold text-[#4F46E5]">
                      Hindsight Context ({msg.hindsightRecallDurationMs || 0}ms):
                    </div>
                    {msg.recalledMemories.map((mem, idx) => (
                      <div key={mem.id || idx} className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                        <span className="mr-1.5 rounded bg-[#EEF0FF] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#4F46E5]">
                          {mem.type || 'fact'}
                        </span>
                        {mem.text}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {pendingUserMessage && (
            <div className="flex items-end gap-2.5">
              <CustomerAvatar
                name={selectedCustomer?.name || 'Customer'}
                id={selectedCustomer?.id || ''}
                size="sm"
              />
              <div className="max-w-[78%] space-y-1">
                <div className="rounded-2xl rounded-bl-sm border border-slate-200/80 bg-[#FEF9E7] px-4 py-3 text-sm text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <div className="text-[10px] font-bold text-amber-900 mb-1">
                    {selectedCustomer?.name}
                  </div>
                  <div className="leading-relaxed whitespace-pre-wrap">{pendingUserMessage.content}</div>
                </div>
                <div className="px-1 text-[10px] text-slate-400">Sending...</div>
              </div>
            </div>
          )}

          {sending && (
            <div className="flex items-end justify-end gap-2.5">
              <div className="rounded-2xl rounded-br-sm border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 shadow-sm flex items-center gap-2">
                <span className="flex gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#635BFF] animate-bounce" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#635BFF] animate-bounce [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#635BFF] animate-bounce [animation-delay:300ms]" />
                </span>
                <span>
                  {composerTab === 'notes'
                    ? 'Retaining memory note in Hindsight...'
                    : 'Recalling Hindsight memories & composing reply...'}
                </span>
              </div>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#635BFF] text-white">
                <Bot className="h-4 w-4" />
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Suggested Follow-Ups */}
        {latestAssistantMessage?.suggestedReplies?.length > 0 && !sending && (
          <div className="border-t border-slate-200/60 bg-white/80 px-4 py-1.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold text-slate-400">Suggestions:</span>
            {latestAssistantMessage.suggestedReplies.map((s) => (
              <button
                key={s}
                onClick={() => {
                  setComposerTab('reply');
                  setInput(s);
                }}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] text-slate-600 hover:border-[#635BFF] hover:text-[#4F46E5]"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="border-t border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700">
            <strong>Error:</strong> {error}
          </div>
        )}

        {/* Composer Card (Matching Screenshot: Reply | Notes, Start writing..., Send & Resolve) */}
        <div className="p-3.5 bg-[#FAFAFC]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className={`rounded-2xl border bg-white p-3 shadow-sm transition ${
              composerTab === 'notes'
                ? 'border-amber-300 bg-[#FFFCF0]'
                : 'border-slate-200/90'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setComposerTab('reply')}
                  className={`rounded-md px-3 py-1 transition ${
                    composerTab === 'reply'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Reply
                </button>
                <button
                  type="button"
                  onClick={() => setComposerTab('notes')}
                  className={`rounded-md px-3 py-1 transition ${
                    composerTab === 'notes'
                      ? 'bg-[#FEF3C7] text-amber-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Notes
                </button>
              </div>
              <span className="text-[10px] text-slate-400">
                {composerTab === 'notes'
                  ? 'Internal note saved directly to Hindsight memory'
                  : `Messaging as ${selectedCustomer?.name}`}
              </span>
            </div>

            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder={
                composerTab === 'notes'
                  ? 'Write an internal memory note for Hindsight...'
                  : 'Start writing...'
              }
              disabled={sending}
              className="w-full resize-none bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />

            {voiceNote && channel !== 'voice' && (
              <div className="mb-1.5 flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] text-amber-900">
                <span>{voiceNote}</span>
                <button
                  type="button"
                  onClick={() => setVoiceNote('')}
                  className="font-bold hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="mt-2 flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                {selectedCustomer?.id === 'CUST001' && (
                  <button
                    type="button"
                    onClick={() => setShowScenarios((v) => !v)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#635BFF] hover:bg-indigo-50"
                    title="Quick customer prompts"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleVoiceInput}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                    listeningVoice
                      ? 'border-rose-300 bg-rose-50 text-rose-600 animate-pulse'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                  title="Record Voice Input (Groq Whisper)"
                >
                  {listeningVoice ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                </button>
                <label
                  className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  title="Upload Audio File (.mp3, .wav, .webm, .m4a)"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <input
                    type="file"
                    accept="audio/*,.mp3,.wav,.webm,.m4a"
                    onChange={handleAudioFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition"
                >
                  <Send className="h-3.5 w-3.5" />
                  {composerTab === 'notes' ? 'Save Note' : 'Send'}
                </button>
                {composerTab === 'reply' && (
                  <button
                    type="button"
                    disabled={sending || !input.trim()}
                    onClick={() => sendMessage({ resolveAfter: true })}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B52F0] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#4F46E5] disabled:opacity-50 transition"
                  >
                    Send &amp; Resolve
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* RIGHT PANE: Details | Activity Accordion Inspector (Matching Screenshot) */}
      <div className="flex flex-col border-t border-slate-200/80 bg-white lg:col-span-3 lg:border-t-0 lg:border-l min-h-0">
        {/* Tabs: Details | Activity */}
        <div className="grid grid-cols-2 border-b border-slate-200/80 text-xs font-semibold">
          <button
            onClick={() => setRightTab('details')}
            className={`py-3.5 border-b-2 transition ${
              rightTab === 'details'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            Details
          </button>
          <button
            onClick={() => setRightTab('activity')}
            className={`py-3.5 border-b-2 transition ${
              rightTab === 'activity'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            Activity
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 text-xs">
          {rightTab === 'details' && selectedCustomer && (
            <>
              {/* Contact details */}
              <div className="p-4">
                <button
                  onClick={() => toggleSection('contact')}
                  className="flex w-full items-center justify-between font-bold text-slate-900"
                >
                  <span>Contact details</span>
                  {openSections.contact ? (
                    <ChevronUp className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  )}
                </button>
                {openSections.contact && (
                  <div className="mt-3 space-y-2 text-slate-600">
                    <div className="flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{selectedCustomer.email}</span>
                    </div>
                    {selectedCustomer.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>{selectedCustomer.phone}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Package className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span>Order: {selectedCustomer.orderReference || 'None'}</span>
                    </div>
                    <div className="pt-2 border-t border-slate-100 space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Channel</span>
                        <span className="font-semibold text-slate-800">
                          {selectedCustomer.preferences?.channel}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Frequency</span>
                        <span className="font-semibold text-slate-800">
                          {selectedCustomer.preferences?.notificationFrequency}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Tone</span>
                        <span className="font-semibold text-slate-800">
                          {selectedCustomer.preferences?.responseStyle}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* AI Summary & Recommendations */}
              <div className="p-4">
                <button
                  onClick={() => toggleSection('summary')}
                  className="flex w-full items-center justify-between font-bold text-slate-900"
                >
                  <span>AI Summary &amp; Next Step</span>
                  {openSections.summary ? (
                    <ChevronUp className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  )}
                </button>
                {openSections.summary && (
                  <div className="mt-3 space-y-2.5">
                    <p className="text-slate-600 leading-relaxed">
                      {activeConversation?.summary || 'No summary generated yet for this thread.'}
                    </p>
                    {activeConversation?.duplicateTicketId && (
                      <button
                        type="button"
                        onClick={() => onSelectConversationId(activeConversation.duplicateTicketId)}
                        className="w-full rounded-xl border border-amber-200 bg-amber-50/70 p-2 text-left text-[11px] font-semibold text-amber-900 hover:bg-amber-100 transition"
                      >
                        Related Duplicate Thread: {activeConversation.duplicateTicketId} →
                      </button>
                    )}
                    {(activeConversation?.escalationRecommended ||
                      latestAssistantMessage?.escalationRecommended) && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-2.5 text-rose-900">
                        <div className="font-semibold text-rose-800 mb-0.5">
                          Escalation Recommended
                        </div>
                        {activeConversation?.escalationReason ||
                          latestAssistantMessage?.escalationReason ||
                          'Customer frustration or recurring unresolved issue detected — consider Tier 2 handoff.'}
                      </div>
                    )}
                    {activeConversation?.actionPlan?.length > 0 && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1">
                        <div className="flex items-center justify-between font-semibold text-slate-800">
                          <span>Agent Action Plan</span>
                          {activeConversation.confidenceScore && (
                            <span className="text-[10px] text-[#4F46E5]">
                              Confidence {activeConversation.confidenceScore}%
                            </span>
                          )}
                        </div>
                        <ul className="list-disc list-inside text-[11px] text-slate-600 space-y-0.5">
                          {activeConversation.actionPlan.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {activeConversation?.internalNotes?.length > 0 && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 space-y-1">
                        <div className="font-semibold text-amber-900">
                          Internal Agent Notes ({activeConversation.internalNotes.length})
                        </div>
                        {activeConversation.internalNotes.slice(0, 3).map((n) => (
                          <div key={n.id} className="text-[11px] text-amber-950">
                            • {n.content}
                          </div>
                        ))}
                      </div>
                    )}
                    {latestAssistantMessage?.followUpRecommendation && (
                      <div className="rounded-xl border border-indigo-100 bg-[#F5F6FF] p-2.5 text-indigo-950">
                        <div className="flex items-center gap-1 font-semibold text-[#4F46E5] mb-0.5">
                          <Lightbulb className="h-3.5 w-3.5" />
                          Recommendation
                        </div>
                        {latestAssistantMessage.followUpRecommendation}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Simulated Order Records */}
              {selectedCustomer.simulatedOrders?.length > 0 && (
                <div className="p-4">
                  <button
                    onClick={() => toggleSection('orders')}
                    className="flex w-full items-center justify-between font-bold text-slate-900"
                  >
                    <span>Order Status</span>
                    {openSections.orders ? (
                      <ChevronUp className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    )}
                  </button>
                  {openSections.orders && (
                    <div className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-amber-950">
                          {selectedCustomer.simulatedOrders[0].orderId}
                        </span>
                        <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-900">
                          Simulated
                        </span>
                      </div>
                      <div className="mt-1 font-medium text-amber-900">
                        {selectedCustomer.simulatedOrders[0].simulatedStatus}
                      </div>
                      <div className="mt-0.5 text-[10px] text-amber-700">
                        ETA: {selectedCustomer.simulatedOrders[0].simulatedEta}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Recalled Hindsight Memories (styled like Related ToDos cards) */}
              <div className="p-4">
                <button
                  onClick={() => toggleSection('memories')}
                  className="flex w-full items-center justify-between font-bold text-slate-900"
                >
                  <span>Recalled Memories</span>
                  {openSections.memories ? (
                    <ChevronUp className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  )}
                </button>
                {openSections.memories && (
                  <div className="mt-3 space-y-2.5">
                    {latestAssistantMessage?.recalledMemories?.length > 0 ? (
                      latestAssistantMessage.recalledMemories.slice(0, 5).map((m, i) => (
                        <div
                          key={m.id || i}
                          className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                        >
                          <span className="inline-block rounded bg-[#EEF0FF] px-2 py-0.5 text-[10px] font-bold uppercase text-[#4F46E5] mb-1.5">
                            {m.type || 'memory'}
                          </span>
                          <p className="text-slate-700 leading-relaxed">{m.text}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-slate-400">
                        No Hindsight memories recalled for the latest reply yet.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {rightTab === 'activity' && (
            <div className="p-4 space-y-2.5">
              <div className="font-bold text-slate-900 mb-2">
                {selectedCustomer?.name} Memory Timeline ({customerMemoryEvents.length})
              </div>
              {customerMemoryEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-[#EEF0FF] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#4F46E5]">
                      {evt.action} · {evt.category || 'General'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {formatTimestamp(evt.timestamp)}
                    </span>
                  </div>
                  <p className="text-slate-600 line-clamp-3">{evt.summary}</p>
                </div>
              ))}
              {customerMemoryEvents.length === 0 && (
                <p className="text-slate-400">No memory activity recorded yet.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
