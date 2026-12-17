import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  GitBranch,
  KeyRound,
  MessageSquare,
  Mic,
  MicOff,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Upload,
  Users,
  Volume2,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { formatTimestamp } from '../components/StatusBadge';

const TYPES = ['all', 'recall', 'retain', 'llm', 'preference_update', 'session'];

export default function ActivityPage({
  customers = [],
  activityLogs,
  recentTraces = [],
  health,
  onRefresh,
}) {
  const [subTab, setSubTab] = useState('logs');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedTraceIdx, setSelectedTraceIdx] = useState(0);

  const [role, setRole] = useState('Support Admin');
  const [adminData, setAdminData] = useState(null);
  const [adminNotice, setAdminNotice] = useState('');

  // Dedicated Channels & Voice AI state
  const [channelStatuses, setChannelStatuses] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState(customers[0]?.id || 'CUST001');
  const [draftChannel, setDraftChannel] = useState('whatsapp');
  const [draftMessage, setDraftMessage] = useState('My order is delayed again. Please send an update.');
  const [draftResult, setDraftResult] = useState(null);
  const [draftLoading, setDraftLoading] = useState(false);
  const [copiedDraft, setCopiedDraft] = useState(false);

  const [voiceInputText, setVoiceInputText] = useState('');
  const [voiceStatus, setVoiceStatus] = useState('');
  const [listeningVoice, setListeningVoice] = useState(false);
  const [transcribingVoice, setTranscribingVoice] = useState(false);
  const [voiceReplyResult, setVoiceReplyResult] = useState(null);
  const [voiceSending, setVoiceSending] = useState(false);
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);

  useEffect(() => {
    if (subTab === 'admin') {
      api.getAdminOverview().then(setAdminData).catch(() => {});
    }
    if (subTab === 'channels') {
      api.getChannelsStatus().then((r) => setChannelStatuses(r.channels || [])).catch(() => {});
    }
  }, [subTab, activityLogs.length]);

  const handleGenerateChannelDraft = async (e) => {
    e.preventDefault();
    if (!draftMessage.trim() || draftLoading) return;
    setDraftLoading(true);
    setCopiedDraft(false);
    try {
      const res = await api.sendChatMessage({
        customerId: selectedCustomerId,
        message: draftMessage.trim(),
        channel: draftChannel,
        useMemory: true,
      });
      setDraftResult(res);
      await onRefresh();
    } finally {
      setDraftLoading(false);
    }
  };

  const transcribeAudioBlob = async (blob, filename = 'voice-clip.webm') => {
    setTranscribingVoice(true);
    setVoiceStatus('Transcribing audio using Groq Whisper...');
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
      setVoiceInputText(res.text || '');
      setVoiceStatus(`Transcribed (${res.durationMs}ms) via ${res.model}.`);
    } catch (err) {
      setVoiceStatus(`Audio transcription failed: ${err.message}`);
    } finally {
      setTranscribingVoice(false);
    }
  };

  const handleMicToggle = async () => {
    if (listeningVoice) {
      recognitionRef.current?.stop();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setListeningVoice(false);
      return;
    }
    setVoiceStatus('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceStatus(
        'Live microphone capture is blocked or unsupported in this window. Use Upload Audio below.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      setListeningVoice(true);
      setVoiceStatus('Recording... click Stop Recording when finished.');
      recorder.ondataavailable = (ev) => {
        if (ev.data?.size) chunks.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setListeningVoice(false);
        mediaRecorderRef.current = null;
        if (chunks.length) {
          await transcribeAudioBlob(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
        }
      };
      recorder.start();
    } catch (err) {
      setListeningVoice(false);
      setVoiceStatus(
        `Microphone unavailable (${err?.name || err?.message}). Allow mic access in Chrome/Edge or upload an audio clip below.`
      );
    }
  };

  const handleSendVoiceTurn = async () => {
    if (!voiceInputText.trim() || voiceSending) return;
    setVoiceSending(true);
    try {
      const res = await api.sendChatMessage({
        customerId: selectedCustomerId,
        message: voiceInputText.trim(),
        channel: 'voice',
        useMemory: true,
      });
      setVoiceReplyResult(res);
      await onRefresh();
    } finally {
      setVoiceSending(false);
    }
  };

  const handleSpeakText = (text) => {
    if (!window.speechSynthesis || !text) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  const handleExportBackup = async () => {
    const data = await api.exportBackup();
    const blob = new Blob([JSON.stringify(data.snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `recalldesk-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setAdminNotice('Downloaded JSON platform snapshot.');
  };

  const handleRestoreFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const res = await api.restoreBackup(parsed);
      setAdminNotice(
        `Restored ${res.customersCount} customers and ${res.conversationsCount} conversations.`
      );
      await onRefresh();
      api.getAdminOverview().then(setAdminData).catch(() => {});
    } catch (err) {
      setAdminNotice(`Restore failed: ${err.message}`);
    } finally {
      e.target.value = '';
    }
  };

  const handleToggleSetting = async (key, value) => {
    if (role !== 'Support Admin') {
      setAdminNotice(`RBAC Notice: "${role}" cannot modify system settings (Support Admin required).`);
      return;
    }
    const res = await api.updateSettings({ [key]: value });
    setAdminData((prev) => (prev ? { ...prev, systemSettings: res.systemSettings } : prev));
    setAdminNotice(`Saved setting ${key} = ${value}`);
  };

  const activeTrace = recentTraces[selectedTraceIdx] || recentTraces[0] || null;

  const filtered = useMemo(() => {
    return activityLogs.filter((l) => {
      if (typeFilter !== 'all' && l.type !== typeFilter) return false;
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          (l.detail || '').toLowerCase().includes(q) ||
          (l.operation || '').toLowerCase().includes(q) ||
          (l.customerName || '').toLowerCase().includes(q) ||
          (l.customerId || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activityLogs, typeFilter, statusFilter, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">System Logs &amp; Administration</h2>
          <p className="text-xs text-slate-500">
            Agent execution traces, Hindsight/Groq operation logs, RBAC roles, channels, token tracking, and backup/restore.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold shadow-sm">
            <button
              onClick={() => setSubTab('logs')}
              className={`rounded-lg px-3 py-1.5 transition ${
                subTab === 'logs' ? 'bg-[#635BFF] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              Execution Trace &amp; Logs
            </button>
            <button
              onClick={() => setSubTab('channels')}
              className={`rounded-lg px-3 py-1.5 transition ${
                subTab === 'channels' ? 'bg-[#635BFF] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              Channels &amp; Voice AI
            </button>
            <button
              onClick={() => setSubTab('admin')}
              className={`rounded-lg px-3 py-1.5 transition ${
                subTab === 'admin' ? 'bg-[#635BFF] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              Admin &amp; Security
            </button>
          </div>
          <button
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {subTab === 'channels' && (
        <div className="grid gap-5 lg:grid-cols-2 text-xs">
          {/* Omnichannel Status & Draft Formatter */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <MessageSquare className="h-4 w-4 text-[#635BFF]" />
              Omnichannel Integrations &amp; Draft Formatter
            </div>

            <div className="space-y-2">
              {channelStatuses.map((ch) => (
                <div
                  key={ch.id}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{ch.name}</div>
                    <div className="text-[11px] text-slate-500">{ch.requirements}</div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      ch.connected
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {ch.mode}
                  </span>
                </div>
              ))}
            </div>

            <form onSubmit={handleGenerateChannelDraft} className="border-t border-slate-100 pt-4 space-y-2.5">
              <div className="font-bold text-slate-800">Test Channel-Formatted AI Draft</div>
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.id})
                    </option>
                  ))}
                </select>
                <select
                  value={draftChannel}
                  onChange={(e) => setDraftChannel(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <option value="whatsapp">WhatsApp Format</option>
                  <option value="email">Email Format</option>
                  <option value="instagram">Instagram DM Format</option>
                  <option value="messenger">Facebook Messenger Format</option>
                  <option value="web_chat">Website Live Chat</option>
                </select>
              </div>
              <textarea
                rows={2}
                value={draftMessage}
                onChange={(e) => setDraftMessage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                placeholder="Enter simulated customer inquiry..."
              />
              <button
                type="submit"
                disabled={draftLoading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#635BFF] px-4 py-2 font-semibold text-white hover:bg-[#5249F5] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {draftLoading ? 'Generating Draft...' : 'Generate Channel Draft'}
              </button>
            </form>

            {draftResult?.assistantMessage?.content && (
              <div className="rounded-xl border border-indigo-100 bg-[#F5F6FF] p-3.5 space-y-2">
                <div className="flex items-center justify-between font-bold text-[#4F46E5]">
                  <span>Formatted {draftChannel.toUpperCase()} Draft</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard?.writeText(draftResult.assistantMessage.content);
                      setCopiedDraft(true);
                      setTimeout(() => setCopiedDraft(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[10px] border border-indigo-200"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedDraft ? 'Copied!' : 'Copy Draft'}
                  </button>
                </div>
                <p className="whitespace-pre-wrap text-slate-800">{draftResult.assistantMessage.content}</p>
              </div>
            )}
          </div>

          {/* Voice AI Studio */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Mic className="h-4 w-4 text-[#635BFF]" />
              Voice AI Console (Speech-to-Text &amp; Text-to-Speech)
            </div>
            <p className="text-[11px] text-slate-500">
              Record via microphone or upload an audio clip (.mp3, .wav, .webm, .m4a) to transcribe via Groq Whisper, generate a memory-aware voice reply, and play audio readback.
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleMicToggle}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 font-semibold ${
                  listeningVoice
                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {listeningVoice ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {listeningVoice ? 'Stop Recording' : 'Record Microphone'}
              </button>

              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-[#EEF0FF] px-3.5 py-2 font-semibold text-[#4F46E5] hover:bg-indigo-100">
                <Upload className="h-3.5 w-3.5" />
                {transcribingVoice ? 'Transcribing...' : 'Upload Audio File'}
                <input
                  type="file"
                  accept="audio/*,.mp3,.wav,.webm,.m4a"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) await transcribeAudioBlob(file, file.name);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>

            {voiceStatus && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
                {voiceStatus}
              </div>
            )}

            <div className="space-y-2">
              <label className="block font-semibold text-slate-700">Voice Transcript / Inquiry</label>
              <textarea
                rows={3}
                value={voiceInputText}
                onChange={(e) => setVoiceInputText(e.target.value)}
                placeholder="Transcribed speech appears here, or type a voice test prompt..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5"
              />
              <button
                type="button"
                onClick={handleSendVoiceTurn}
                disabled={voiceSending || !voiceInputText.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#635BFF] px-4 py-2 font-semibold text-white hover:bg-[#5249F5] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {voiceSending ? 'Generating Voice Reply...' : 'Run Voice AI Turn'}
              </button>
            </div>

            {voiceReplyResult?.assistantMessage?.content && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-2">
                <div className="flex items-center justify-between font-bold text-emerald-900">
                  <span>Voice AI Reply ({voiceReplyResult.recall?.results?.length ?? 0} memories recalled)</span>
                  <button
                    type="button"
                    onClick={() => handleSpeakText(voiceReplyResult.assistantMessage.content)}
                    className="inline-flex items-center gap-1 rounded bg-white px-2.5 py-1 text-[11px] border border-emerald-300 text-emerald-800"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> Play Readback
                  </button>
                </div>
                <p className="text-slate-800 whitespace-pre-wrap">{voiceReplyResult.assistantMessage.content}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'admin' && adminData && (
        <div className="space-y-5">
          {adminNotice && (
            <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-[#EEF0FF] px-4 py-2.5 text-xs text-[#4F46E5]">
              <span>{adminNotice}</span>
              <button onClick={() => setAdminNotice('')} className="font-bold">
                Dismiss
              </button>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-3 text-xs">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                <KeyRound className="h-4 w-4 text-[#635BFF]" />
                Active RBAC View
              </div>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
              >
                <option value="Support Admin">Support Admin (Full Permissions)</option>
                <option value="Human Agent">Human Agent (Inbox &amp; Takeover)</option>
                <option value="Read-Only Auditor">Read-Only Auditor</option>
              </select>
              <div className="text-[11px] text-slate-500">
                API keys remain isolated in backend environment variables; zero secrets exposed to frontend.
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                <Settings className="h-4 w-4 text-[#635BFF]" />
                Memory &amp; Approval Controls
              </div>
              <label className="flex items-center justify-between">
                <span>Require Approval for Refunds/Escalation</span>
                <input
                  type="checkbox"
                  checked={adminData.systemSettings?.requireApprovalForSensitiveActions !== false}
                  onChange={(e) =>
                    handleToggleSetting('requireApprovalForSensitiveActions', e.target.checked)
                  }
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Conflict Auto-Resolution</span>
                <input
                  type="checkbox"
                  checked={adminData.systemSettings?.conflictAutoResolve !== false}
                  onChange={(e) => handleToggleSetting('conflictAutoResolve', e.target.checked)}
                />
              </label>
              <div className="text-[11px] text-slate-500">
                Memory Retention Window: {adminData.systemSettings?.memoryExpirationDays ?? 180} days
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Backup &amp; Restore
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleExportBackup}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" /> Export JSON
                </button>
                <label
                  className={`flex-1 cursor-pointer inline-flex items-center justify-center gap-1 rounded-xl bg-[#635BFF] px-3 py-2 font-semibold text-white hover:bg-[#5249F5] ${
                    role !== 'Support Admin' ? 'opacity-50 pointer-events-none' : ''
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" /> Restore
                  <input type="file" accept=".json" onChange={handleRestoreFile} className="hidden" />
                </label>
              </div>
              <div className="text-[11px] text-slate-500">
                DB Mode: {health?.database?.mode || (adminData.modelConfig?.postgresConfigured ? 'postgres' : 'local_json_store')}
              </div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2 text-xs">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Users className="h-4 w-4 text-[#635BFF]" />
                Team &amp; Permissions ({adminData.teamMembers?.length ?? 0})
              </div>
              <div className="divide-y divide-slate-100">
                {(adminData.teamMembers || []).map((m) => (
                  <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900">{m.name}</div>
                      <div className="text-[11px] text-slate-500">{m.role}</div>
                    </div>
                    <div className="flex flex-wrap gap-1 justify-end">
                      {(m.permissions || []).map((p) => (
                        <span key={p} className="rounded bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="text-sm font-bold text-slate-900">Omnichannel Integrations Status</div>
              <div className="space-y-2">
                {(adminData.channels || []).map((ch) => (
                  <div key={ch.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{ch.name}</div>
                      <div className="text-[11px] text-slate-500">{ch.requirements}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        ch.connected
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {ch.mode}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2 text-xs">
            <div className="text-sm font-bold text-slate-900">
              Security &amp; Compliance Audit Trail ({adminData.auditLogs?.length ?? 0})
            </div>
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {(adminData.auditLogs || []).map((a) => (
                <div key={a.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="rounded bg-[#EEF0FF] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#4F46E5] mr-2">
                      {a.action}
                    </span>
                    <span className="text-slate-700">{a.detail}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">{formatTimestamp(a.timestamp)}</span>
                </div>
              ))}
              {(!adminData.auditLogs || adminData.auditLogs.length === 0) && (
                <p className="text-slate-500 py-2">No audit events recorded yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'logs' && (
      <div className="space-y-5">

      {/* 8-Step Agent Execution Trace */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-indigo-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Agent Execution Trace</h3>
              <p className="text-xs text-slate-500">
                Full 8-stage workflow per support turn (message → identification → recall → Groq → retain)
              </p>
            </div>
          </div>

          {recentTraces.length > 0 && (
            <select
              value={selectedTraceIdx}
              onChange={(e) => setSelectedTraceIdx(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium"
            >
              {recentTraces.map((tr, idx) => (
                <option key={tr.id} value={idx}>
                  {tr.customerName} ({tr.customerId}) · {tr.totalDurationMs}ms ·{' '}
                  {formatTimestamp(tr.timestamp)}
                </option>
              ))}
            </select>
          )}
        </div>

        {activeTrace ? (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {activeTrace.steps.map((st, idx) => (
              <div
                key={`${st.step}-${idx}`}
                className={`rounded-xl border p-3 text-xs ${
                  st.status === 'failed'
                    ? 'border-rose-200 bg-rose-50/70'
                    : st.status === 'completed'
                    ? 'border-slate-200 bg-slate-50/80'
                    : 'border-slate-100 bg-slate-50/40'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                    {st.status === 'completed' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : st.status === 'failed' ? (
                      <XCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    )}
                    <span className="truncate">{st.step}</span>
                  </span>
                  {st.durationMs !== undefined && (
                    <span className="shrink-0 text-[10px] font-semibold text-indigo-700">
                      {st.durationMs}ms
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-600 line-clamp-2">{st.detail}</div>
                <div className="mt-1 text-[10px] text-slate-400">
                  {formatTimestamp(st.timestamp)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
            No execution traces recorded yet. Send a message in Support Inbox to inspect the full 8-step agent trace.
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {TYPES.map((t) => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wide transition ${
                typeFilter === t
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium shadow-sm"
          >
            <option value="all">All Statuses</option>
            <option value="success">Success</option>
            <option value="warning">Warning</option>
            <option value="info">Info</option>
            <option value="error">Error</option>
          </select>

          <div className="relative">
            <Search className="absolute left-3 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search logs..."
              className="rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs shadow-sm"
            />
          </div>
        </div>
      </div>

      {/* Log Stream */}
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-sm divide-y divide-slate-100 overflow-hidden">
        {filtered.map((log) => (
          <div
            key={log.id}
            className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70 transition"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                  <Activity className="h-3 w-3 text-indigo-600" />
                  {log.operation || log.type.replace('_', ' ')}
                </span>
                <span className="text-xs font-bold text-slate-900">
                  {log.customerName}{' '}
                  <span className="font-normal text-slate-400">({log.customerId})</span>
                </span>
                {log.conversationId && (
                  <span className="rounded-md bg-[#EEF0FF] px-2 py-0.5 text-[10px] font-medium text-[#4F46E5]">
                    {log.conversationId}
                  </span>
                )}
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    log.status === 'error'
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : log.status === 'warning'
                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                      : log.status === 'success'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-sky-50 text-sky-700 border border-sky-200'
                  }`}
                >
                  {log.status}
                </span>
              </div>
              <p className="text-xs text-slate-600">{log.detail}</p>
            </div>

            <div className="shrink-0 text-right text-[11px] text-slate-400">
              <div>{formatTimestamp(log.timestamp)}</div>
              {log.durationMs !== undefined && <div>{log.durationMs}ms</div>}
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="p-12 text-center text-xs text-slate-500">
            No log entries matching this filter.
          </div>
        )}
      </div>
      </div>
      )}
    </div>
  );
}
