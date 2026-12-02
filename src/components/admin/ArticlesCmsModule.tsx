'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Eye,
  ArrowLeft,
  Save,
  Loader2,
  Bold,
  Italic,
  Heading2,
  Heading3,
  List,
  Quote,
  Link as LinkIcon,
  ExternalLink,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import type { ArticleCategory, ArticleStatus, CmsArticle } from '@/lib/cms-types';
import { deleteArticleAction, saveArticleAction } from '@/app/admin/actions';
import MarkdownRenderer from '@/components/MarkdownRenderer';

interface ArticlesCmsModuleProps {
  articles: CmsArticle[];
  onArticlesUpdated: (articles: CmsArticle[]) => void;
  onToast: (type: 'success' | 'error' | 'info', title: string, detail?: string) => void;
}

const CATEGORIES: ArticleCategory[] = [
  'Savings Guide',
  'Rate Strategy',
  'Safety & FDIC',
  'Fed News',
];

function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

const EMPTY_ARTICLE: Partial<CmsArticle> = {
  title: '',
  slug: '',
  category: 'Savings Guide',
  excerpt: '',
  content: '## Key Overview\n\nWrite your authoritative USAYield financial guide here.\n\n> **Tip — Always Check APY:** Compare daily compounding rates across FDIC-insured institutions.\n',
  read_time: 5,
  meta_title: '',
  meta_description: '',
  author: 'USAYield Research Desk',
  status: 'draft',
};

export default function ArticlesCmsModule({
  articles,
  onArticlesUpdated,
  onToast,
}: ArticlesCmsModuleProps) {
  const [viewMode, setViewMode] = useState<'list' | 'editor'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');

  const [form, setForm] = useState<Partial<CmsArticle>>(EMPTY_ARTICLE);
  const [slugTouched, setSlugTouched] = useState(false);
  const [editorTab, setEditorTab] = useState<'write' | 'split' | 'preview'>('split');
  const [saving, setSaving] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const filteredArticles = useMemo(() => {
    return articles.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });
  }, [articles, search, statusFilter]);

  const openNewEditor = () => {
    setForm(EMPTY_ARTICLE);
    setSlugTouched(false);
    setEditorTab('split');
    setViewMode('editor');
  };

  const openEditEditor = (article: CmsArticle) => {
    setForm({ ...article });
    setSlugTouched(true);
    setEditorTab('split');
    setViewMode('editor');
  };

  const handleTitleChange = (val: string) => {
    setForm((prev) => ({
      ...prev,
      title: val,
      ...(slugTouched ? {} : { slug: slugifyTitle(val) }),
      ...(prev.meta_title ? {} : {}),
    }));
  };

  const insertMarkdownSnippet = (before: string, after = '', placeholder = '') => {
    const el = textareaRef.current;
    const current = form.content || '';
    if (!el) {
      setForm((prev) => ({ ...prev, content: `${current}\n${before}${placeholder}${after}` }));
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = current.slice(start, end) || placeholder;
    const updated = current.slice(0, start) + before + selected + after + current.slice(end);
    setForm((prev) => ({ ...prev, content: updated }));
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    }, 0);
  };

  const handleSaveArticle = async (overrideStatus?: ArticleStatus) => {
    if (!form.title?.trim()) {
      onToast('error', 'Title Required', 'Please enter a post title before saving.');
      return;
    }
    setSaving(true);
    try {
      const payload: Partial<CmsArticle> = {
        ...form,
        status: overrideStatus || (form.status as ArticleStatus) || 'published',
        slug: form.slug?.trim() || slugifyTitle(form.title),
        meta_title: form.meta_title?.trim() || `${form.title.trim()} | USAYield Guide`,
        meta_description: form.meta_description?.trim() || form.excerpt?.trim() || '',
      };

      const res = await saveArticleAction(payload);
      if (res.success && res.articles) {
        onArticlesUpdated(res.articles);
        setForm(res.article);
        onToast(
          'success',
          res.article.status === 'published' ? 'Guide Published' : 'Draft Saved',
          `"${res.article.title}" saved (${res.source}).`
        );
        setViewMode('list');
      }
    } catch (err: any) {
      onToast('error', 'Failed to save guide', err?.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (article: CmsArticle) => {
    const nextStatus: ArticleStatus = article.status === 'published' ? 'draft' : 'published';
    try {
      const res = await saveArticleAction({ ...article, status: nextStatus });
      if (res.success && res.articles) {
        onArticlesUpdated(res.articles);
        onToast(
          'info',
          nextStatus === 'published' ? 'Post Published' : 'Moved to Draft',
          article.title
        );
      }
    } catch (err: any) {
      onToast('error', 'Status update failed', err?.message);
    }
  };

  const handleDelete = async (article: CmsArticle) => {
    if (!confirm(`Delete "${article.title}" permanently?`)) return;
    try {
      const res = await deleteArticleAction(article.id || article.slug);
      if (res.success && res.articles) {
        onArticlesUpdated(res.articles);
        onToast('info', 'Article Deleted', article.title);
      }
    } catch (err: any) {
      onToast('error', 'Delete failed', err?.message);
    }
  };

  if (viewMode === 'editor') {
    return (
      <div className="space-y-5">
        {/* Editor Top Action Bar */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Posts</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200 text-xs font-semibold">
              {(['write', 'split', 'preview'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setEditorTab(mode)}
                  className={`px-2.5 py-1 rounded-md capitalize ${
                    editorTab === mode
                      ? 'bg-[#0F172A] text-white'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleSaveArticle('draft')}
              disabled={saving}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A]"
            >
              Save Draft
            </button>

            <button
              type="button"
              onClick={() => handleSaveArticle('published')}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold shadow-xs"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{form.status === 'published' ? 'Update Published' : 'Publish Guide'}</span>
            </button>
          </div>
        </div>

        {/* WordPress-Style Two-Column Editor Layout */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Main Content Editor (Col 1-8) */}
          <div className="xl:col-span-8 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">Post Title *</label>
                <input
                  type="text"
                  value={form.title || ''}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="e.g., How High-Yield Savings Accounts Work in 2026"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-base font-bold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-semibold text-slate-700">URL Slug</label>
                  <span className="text-slate-400 font-mono">/learn/{form.slug || 'your-slug'}</span>
                </div>
                <input
                  type="text"
                  value={form.slug || ''}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setForm({ ...form, slug: slugifyTitle(e.target.value) });
                  }}
                  placeholder="auto-generated-from-title"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono text-[#0F172A]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">Excerpt / Summary</label>
                <textarea
                  rows={2}
                  value={form.excerpt || ''}
                  onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                  placeholder="Short editorial summary displayed on /learn cards and search snippets..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                />
              </div>
            </div>

            {/* Markdown / WYSIWYG Content Editor + Live Preview */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              {/* Formatting Toolbar */}
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => insertMarkdownSnippet('\n## ', '\n', 'Section Heading')}
                  className="p-1.5 rounded hover:bg-white border border-transparent hover:border-slate-200 text-slate-700"
                  title="Heading 2"
                >
                  <Heading2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => insertMarkdownSnippet('\n### ', '\n', 'Subheading')}
                  className="p-1.5 rounded hover:bg-white border border-transparent hover:border-slate-200 text-slate-700"
                  title="Heading 3"
                >
                  <Heading3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => insertMarkdownSnippet('**', '**', 'bold text')}
                  className="p-1.5 rounded hover:bg-white border border-transparent hover:border-slate-200 text-slate-700"
                  title="Bold"
                >
                  <Bold className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => insertMarkdownSnippet('*', '*', 'italic text')}
                  className="p-1.5 rounded hover:bg-white border border-transparent hover:border-slate-200 text-slate-700"
                  title="Italic"
                >
                  <Italic className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => insertMarkdownSnippet('\n- ', '\n', 'Key takeaway point')}
                  className="p-1.5 rounded hover:bg-white border border-transparent hover:border-slate-200 text-slate-700"
                  title="Bullet List"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    insertMarkdownSnippet('\n> **Pro Tip:** ', '\n', 'Important insight for savers.')
                  }
                  className="p-1.5 rounded hover:bg-white border border-transparent hover:border-slate-200 text-slate-700"
                  title="Callout Blockquote"
                >
                  <Quote className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    insertMarkdownSnippet('[', '](/calculator)', 'Try APY Calculator')
                  }
                  className="p-1.5 rounded hover:bg-white border border-transparent hover:border-slate-200 text-slate-700"
                  title="Insert Link"
                >
                  <LinkIcon className="w-4 h-4" />
                </button>
              </div>

              <div
                className={`grid ${
                  editorTab === 'split' ? 'grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200' : 'grid-cols-1'
                }`}
              >
                {(editorTab === 'write' || editorTab === 'split') && (
                  <textarea
                    ref={textareaRef}
                    rows={18}
                    value={form.content || ''}
                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                    placeholder="Write Markdown content here..."
                    className="w-full p-4 text-xs sm:text-sm font-mono text-[#0F172A] focus:outline-none resize-y min-h-[420px]"
                  />
                )}

                {(editorTab === 'preview' || editorTab === 'split') && (
                  <div className="p-5 bg-[#FAF8F5] min-h-[420px] max-h-[600px] overflow-y-auto">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                      Live Editorial Preview
                    </div>
                    <MarkdownRenderer content={form.content || ''} />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Sidebar Metadata & SEO (Col 9-12) */}
          <div className="xl:col-span-4 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4 text-xs">
              <h3 className="text-sm font-bold text-[#0F172A] border-b border-slate-100 pb-2">
                Publishing Settings
              </h3>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Status</label>
                <select
                  value={form.status || 'draft'}
                  onChange={(e) => setForm({ ...form, status: e.target.value as ArticleStatus })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-[#0F172A]"
                >
                  <option value="published">Published (Live on /learn)</option>
                  <option value="draft">Draft (Hidden from public)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Category</label>
                <select
                  value={form.category || 'Savings Guide'}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#0F172A]"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Read Time (min)</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={form.read_time ?? 5}
                    onChange={(e) =>
                      setForm({ ...form, read_time: parseInt(e.target.value, 10) || 5 })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0F172A]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Author</label>
                  <input
                    type="text"
                    value={form.author || 'USAYield Research Desk'}
                    onChange={(e) => setForm({ ...form, author: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0F172A]"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4 text-xs">
              <h3 className="text-sm font-bold text-[#0F172A] border-b border-slate-100 pb-2">
                SEO Meta Tags
              </h3>

              <div className="space-y-1">
                <div className="flex justify-between">
                  <label className="font-semibold text-slate-700">SEO Meta Title</label>
                  <span className="text-slate-400">{(form.meta_title || '').length}/60</span>
                </div>
                <input
                  type="text"
                  value={form.meta_title || ''}
                  onChange={(e) => setForm({ ...form, meta_title: e.target.value })}
                  placeholder="Defaults to Post Title | USAYield Guide"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#0F172A]"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between">
                  <label className="font-semibold text-slate-700">SEO Meta Description</label>
                  <span className="text-slate-400">
                    {(form.meta_description || '').length}/160
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={form.meta_description || ''}
                  onChange={(e) => setForm({ ...form, meta_description: e.target.value })}
                  placeholder="Search engine snippet description..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#0F172A]"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search posts by title, slug, or category..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#10B981]"
            />
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200 text-xs font-semibold">
            {(['all', 'published', 'draft'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-md capitalize ${
                  statusFilter === st
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openNewEditor}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold shadow-xs shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Guide / Post</span>
        </button>
      </div>

      {/* Articles Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-4 py-3">Title &amp; Slug</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Author &amp; Read Time</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredArticles.map((art) => (
                <tr key={art.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 max-w-md">
                    <div className="font-bold text-[#0F172A] text-sm">{art.title}</div>
                    <div className="text-[11px] text-slate-400 font-mono">/learn/{art.slug}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[#0F172A] font-semibold">
                      {art.category}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <div className="font-medium text-[#0F172A]">{art.author}</div>
                    <div className="text-[11px] text-slate-400">{art.read_time} min read</div>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(art)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                        art.status === 'published'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      {art.status === 'published' ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Published</span>
                        </>
                      ) : (
                        <>
                          <FileText className="w-3 h-3" />
                          <span>Draft</span>
                        </>
                      )}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <a
                        href={`/learn/${art.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100"
                        title="View Live Guide"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => openEditEditor(art)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F172A] hover:bg-slate-100"
                        title="Edit Guide"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(art)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Delete Guide"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredArticles.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                    No articles match your filter. Click &ldquo;New Guide / Post&rdquo; to publish one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
