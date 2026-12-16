import React, { useEffect, useState } from 'react';
import { BookOpen, Edit3, Plus, Search, X } from 'lucide-react';
import { api } from '../services/api';

const CATEGORIES = ['Delivery', 'Product Quality', 'Payment', 'Refund', 'General Support'];

export default function KnowledgeBaseModal({ open, onClose }) {
  const [query, setQuery] = useState('');
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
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
    api
      .getKnowledgeBase(query)
      .then((res) => setArticles(res.articles || []))
      .finally(() => setLoading(false));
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
