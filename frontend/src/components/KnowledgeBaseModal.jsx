import React, { useEffect, useState } from 'react';
import { AlertTriangle, BookOpen, Edit3, Plus, Search, Upload, X } from 'lucide-react';
import { api } from '../services/api';

const CATEGORIES = ['Delivery', 'Product Quality', 'Payment', 'Refund', 'General Support'];

export default function KnowledgeBaseModal({ open, onClose }) {
  const [query, setQuery] = useState('');
  const [articles, setArticles] = useState([]);
  const [diagnostics, setDiagnostics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    title: '',
    category: 'General Support',
    summary: '',
    policy: '',
  });
  const [saving, setSaving] = useState(false);

  const loadArticles = () => {
    setLoading(true);
    Promise.all([
      api.getKnowledgeBase(query),
      api.getKnowledgeDiagnostics().catch(() => null),
    ])
      .then(([res, diag]) => {
        setArticles(res.articles || []);
        setDiagnostics(diag);
      })
      .finally(() => setLoading(false));
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadStatus('');
    try {
      let text = await file.text();
      if (file.name.toLowerCase().endsWith('.pdf')) {
        // Extract printable text spans from PDF stream fallback if plain PDF; advise text/paste if unreadable
        const printable = (text.match(/[A-Za-z0-9.,;:'"!?()\-/\s]{18,}/g) || []).join(' ').trim();
        if (printable.length < 40) {
          setUploadStatus(
            'Binary/scanned PDF detected — please copy/paste the policy text into Add Policy for accurate indexing.'
          );
          return;
        }
        text = printable.slice(0, 4000);
      }
      await api.uploadKnowledgeDocument({
        title: file.name.replace(/\.[^/.]+$/, ''),
        category: 'General Support',
        content: text.slice(0, 6000),
        filename: file.name,
      });
      setUploadStatus(`Uploaded & indexed "${file.name}" into Knowledge Base.`);
      loadArticles();
    } catch (err) {
      setUploadStatus(`Upload failed: ${err.message}`);
    } finally {
      e.target.value = '';
    }
  };

  useEffect(() => {
    if (!open) return;
    loadArticles();
  }, [open, query]);

  if (!open) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.policy.trim()) return;
    setSaving(true);
    try {
      if (editingId) {
        await api.updateKnowledgeBaseArticle(editingId, form);
      } else {
        await api.createKnowledgeBaseArticle(form);
      }
      setForm({ title: '', category: 'General Support', summary: '', policy: '' });
      setShowAdd(false);
      setEditingId(null);
      loadArticles();
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (art) => {
    setEditingId(art.id);
    setForm({
      title: art.title,
      category: art.category,
      summary: art.summary,
      policy: art.policy,
    });
    setShowAdd(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">Support Knowledge Base</h3>
              <p className="text-xs text-slate-500">
                Authoritative company FAQs & policies retrieved automatically by RecallDesk AI
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-[#EEF0FF] px-3 py-1.5 text-xs font-semibold text-[#4F46E5] hover:bg-indigo-100">
              <Upload className="h-3.5 w-3.5" />
              Upload Doc/PDF
              <input
                type="file"
                accept=".txt,.md,.csv,.json,.pdf"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            <button
              onClick={() => {
                setEditingId(null);
                setForm({ title: '', category: 'General Support', summary: '', policy: '' });
                setShowAdd((v) => !v);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Policy
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="border-b border-slate-100 px-6 py-3 bg-slate-50">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search delivery, refund, billing, or communication policies..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-6 space-y-3">
          {uploadStatus && (
            <div className="rounded-xl border border-indigo-200 bg-[#EEF0FF] p-3 text-xs text-[#4F46E5]">
              {uploadStatus}
            </div>
          )}
          {diagnostics?.gaps?.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-3.5 w-3.5" />
                Knowledge Gap Diagnostics
              </div>
              {diagnostics.gaps.map((g, idx) => (
                <div key={idx}>• {g}</div>
              ))}
            </div>
          )}
          {showAdd && (
            <form
              onSubmit={handleSave}
              className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-2.5 text-xs"
            >
              <div className="font-bold text-indigo-950">
                {editingId ? `Edit Article ${editingId}` : 'New Knowledge Base Document'}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Policy title"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5"
                />
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <input
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                placeholder="Short summary"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5"
              />
              <textarea
                required
                rows={2}
                value={form.policy}
                onChange={(e) => setForm({ ...form, policy: e.target.value })}
                placeholder="Policy guidance for AI agent..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-indigo-600 px-3.5 py-1.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingId ? 'Update Policy' : 'Save Policy'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAdd(false);
                    setEditingId(null);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <p className="text-xs text-slate-500">Loading policies...</p>
          ) : articles.length > 0 ? (
            articles.map((art) => (
              <div
                key={art.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{art.title}</span>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                      {art.category} · {art.id}
                    </span>
                    <button
                      onClick={() => startEdit(art)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                      title="Edit policy"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-slate-600">{art.summary}</p>
                <p className="text-slate-800">
                  <strong>Policy:</strong> {art.policy}
                </p>
              </div>
            ))
          ) : (
            <p className="text-xs text-slate-500">No matching knowledge base articles found.</p>
          )}
        </div>
      </div>
    </div>
  );
}
