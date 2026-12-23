import React, { useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BlogPost } from '../../shared/types';
import { estimateReadTime, slugifyTitle } from '../../shared/seo';
import { apiRequest, uploadImageFile } from '../../client/api';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  EmptyState,
  Field,
  inputClass,
  Modal,
  SafeImage,
} from '../ui';

interface BlogFormState {
  id: string | null;
  title: string;
  slug: string;
  slugEdited: boolean;
  excerpt: string;
  content: string;
  coverImageUrl: string;
  authorName: string;
  category: string;
  tagsInput: string;
  seoTitle: string;
  seoDescription: string;
  status: 'published' | 'draft';
}

const EMPTY_FORM: BlogFormState = {
  id: null,
  title: '',
  slug: '',
  slugEdited: false,
  excerpt: '',
  content: '',
  coverImageUrl: '',
  authorName: 'A3FITNESS Coaching Team',
  category: 'Purnea Fitness Guide',
  tagsInput: 'gym in purnea, best gym in purnia, strength training',
  seoTitle: '',
  seoDescription: '',
  status: 'published',
};

function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 10);
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function BlogManagerView({
  blogs,
  onRefresh,
  onOpenPublicBlog,
  onToast,
}: {
  blogs: BlogPost[];
  onRefresh: () => Promise<void>;
  onOpenPublicBlog: (post: BlogPost) => void;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<BlogFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BlogPost | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return blogs.filter((post) => {
      if (statusFilter !== 'all' && post.status !== statusFilter) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q) ||
        post.slug.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [blogs, search, statusFilter]);

  const publishedCount = blogs.filter((b) => b.status === 'published').length;
  const draftCount = blogs.filter((b) => b.status === 'draft').length;

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (post: BlogPost) => {
    setForm({
      id: post.id,
      title: post.title,
      slug: post.slug,
      slugEdited: true,
      excerpt: post.excerpt,
      content: post.content,
      coverImageUrl: post.coverImageUrl,
      authorName: post.authorName || 'A3FITNESS Coaching Team',
      category: post.category || 'Fitness Guide',
      tagsInput: (post.tags || []).join(', '),
      seoTitle: post.seoTitle || '',
      seoDescription: post.seoDescription || '',
      status: post.status,
    });
    setModalOpen(true);
  };

  const handleUploadCover = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageFile(file);
      setForm((prev) => ({ ...prev, coverImageUrl: url }));
      onToast('Cover photo uploaded.');
    } catch (err: any) {
      onToast(err?.message || 'Unable to upload image.', 'err');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      onToast('Please enter a blog title.', 'err');
      return;
    }
    if (!form.excerpt.trim() || !form.content.trim()) {
      onToast('Please fill in both the excerpt and article content.', 'err');
      return;
    }

    setSaving(true);
    try {
      const tags = form.tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const payload = {
        title: form.title.trim(),
        slug: form.slug.trim() || slugifyTitle(form.title),
        excerpt: form.excerpt.trim(),
        content: form.content.trim(),
        coverImageUrl: form.coverImageUrl.trim(),
        authorName: form.authorName.trim() || 'A3FITNESS Coaching Team',
        category: form.category.trim() || 'Fitness Guide',
        tags,
        seoTitle: form.seoTitle.trim() || form.title.trim().slice(0, 60),
        seoDescription: form.seoDescription.trim() || form.excerpt.trim().slice(0, 160),
        status: form.status,
      };

      if (form.id) {
        await apiRequest(`/api/blogs/${form.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onToast('Blog post updated.');
      } else {
        await apiRequest('/api/blogs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onToast(form.status === 'published' ? 'Blog post published live.' : 'Draft saved.');
      }

      setModalOpen(false);
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || 'Unable to save blog post.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (post: BlogPost) => {
    const nextStatus = post.status === 'published' ? 'draft' : 'published';
    try {
      await apiRequest(`/api/blogs/${post.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: post.title,
          slug: post.slug,
          excerpt: post.excerpt,
          content: post.content,
          coverImageUrl: post.coverImageUrl,
          authorName: post.authorName,
          category: post.category,
          tags: post.tags,
          seoTitle: post.seoTitle,
          seoDescription: post.seoDescription,
          status: nextStatus,
        }),
      });
      onToast(nextStatus === 'published' ? 'Post published live.' : 'Post moved to draft.');
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || 'Unable to update post status.', 'err');
    }
  };

  const handleCopyUrl = async (post: BlogPost) => {
    const url = `${window.location.origin}/blog/${encodeURIComponent(post.slug)}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      input.remove();
    }
    setCopiedId(post.id);
    onToast('Article link copied.');
    setTimeout(() => setCopiedId((prev) => (prev === post.id ? null : prev)), 1800);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/blogs/${deleteTarget.id}`, { method: 'DELETE' });
      onToast('Blog post deleted.');
      setDeleteTarget(null);
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || 'Unable to delete blog post.', 'err');
    } finally {
      setDeleting(false);
    }
  };

  const previewTitle = (form.seoTitle || form.title || 'Article Title — A3FITNESS Purnea').slice(0, 68);
  const previewDesc = (form.seoDescription || form.excerpt || 'Write a concise summary with Purnea / Purnia local fitness keywords so visitors click from Google Search.').slice(0, 165);
  const previewSlug = form.slug || slugifyTitle(form.title || 'your-article-slug');
  const readTimePreview = estimateReadTime(form.content);
  const originLabel = typeof window !== 'undefined' ? window.location.origin : 'https://a3fitness.onrender.com';

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Blog & Local SEO Manager</h1>
          <p className="text-xs text-[#9BA9BC] mt-0.5">
            Publish Purnea & Purnia fitness guides, gym updates, and SEO-optimised articles directly to the public website.
          </p>
        </div>
        <button type="button" onClick={openCreate} className={btnPrimaryClass}>
          <Plus className="h-4 w-4" />
          <span>New Blog Post</span>
        </button>
      </div>

      {/* Compact Local SEO Setup Card */}
      <div className="rounded-xl border border-[#1F2A3A] bg-[#0B0F16] p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Globe className="h-4 w-4 text-[#7DD3FC]" />
              <span>Local SEO & Google Indexing Ready</span>
            </div>
            <ul className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-1.5 text-xs text-[#9BA9BC]">
              <li className="flex items-start gap-2">
                <Check className="h-3.5 w-3.5 text-[#7DD3FC] shrink-0 mt-0.5" />
                <span>Claim Google Business Profile at Chitrwani Chowk, Bhatta Bajar, HDFC Bank 4th Floor</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="h-3.5 w-3.5 text-[#7DD3FC] shrink-0 mt-0.5" />
                <span>Upload real club photos & request member reviews mentioning Purnea / Purnia</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="h-3.5 w-3.5 text-[#7DD3FC] shrink-0 mt-0.5" />
                <span>Submit your live sitemap URL in Google Search Console</span>
              </li>
            </ul>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noopener noreferrer"
              className={`${btnSecondaryClass} py-2 text-xs`}
            >
              <span>/sitemap.xml</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href="/robots.txt"
              target="_blank"
              rel="noopener noreferrer"
              className={`${btnSecondaryClass} py-2 text-xs`}
            >
              <span>/robots.txt</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            className={`${inputClass} pl-9 py-2 text-xs`}
            placeholder="Search posts by title, category, or slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="inline-flex items-center gap-1 rounded-lg border border-[#1F2A3A] bg-[#0E131B] p-1 self-start">
          {([
            { id: 'all', label: `All (${blogs.length})` },
            { id: 'published', label: `Published (${publishedCount})` },
            { id: 'draft', label: `Drafts (${draftCount})` },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#7DD3FC] text-[#05070B] font-semibold'
                  : 'text-[#9BA9BC] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Blog List */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No blog posts match your filter"
          description="Create a new fitness guide or club update to attract local search traffic in Purnea and Purnia."
          action={
            <button type="button" onClick={openCreate} className={`${btnPrimaryClass} text-xs`}>
              <Plus className="h-3.5 w-3.5" />
              <span>Write First Post</span>
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((post) => (
            <article
              key={post.id}
              className="rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-4 flex flex-col md:flex-row gap-4 hover:border-[#7DD3FC]/35 transition-colors"
            >
              <div className="md:w-44 aspect-[16/10] shrink-0 overflow-hidden rounded-lg border border-[#1F2A3A] bg-[#080C12]">
                <SafeImage
                  src={post.coverImageUrl}
                  alt={post.title}
                  className="h-full w-full object-cover"
                  fallbackLabel={post.category}
                />
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span
                      className={`font-medium ${
                        post.status === 'published' ? 'text-[#4ade80]' : 'text-[#fb923c]'
                      }`}
                    >
                      {post.status === 'published' ? 'Published' : 'Draft'}
                    </span>
                    <span className="text-[#334155]">·</span>
                    <span className="text-[#7DD3FC]">{post.category}</span>
                    <span className="text-[#334155]">·</span>
                    <span className="text-[#9BA9BC]">{post.readTimeMinutes || 1} min read</span>
                    <span className="text-[#334155]">·</span>
                    <span className="text-[#9BA9BC]">{formatShortDate(post.publishedAt || post.updatedAt)}</span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-semibold text-white">{post.title}</h2>
                  <p className="mt-1 text-xs text-[#9BA9BC] font-mono truncate">/blog/{post.slug}</p>
                  <p className="mt-1.5 text-xs text-[#B8C6D8] line-clamp-2">{post.excerpt}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1A2434]">
                  <button
                    type="button"
                    onClick={() => openEdit(post)}
                    className={`${btnSecondaryClass} py-1.5 px-3 text-xs`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(post)}
                    className={`${btnSecondaryClass} py-1.5 px-3 text-xs`}
                  >
                    {post.status === 'published' ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Move to Draft</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5 text-[#7DD3FC]" />
                        <span>Publish</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(post)}
                    className={`${btnSecondaryClass} py-1.5 px-3 text-xs`}
                  >
                    {copiedId === post.id ? (
                      <Check className="h-3.5 w-3.5 text-[#7DD3FC]" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedId === post.id ? 'Copied' : 'Copy Link'}</span>
                  </button>
                  {post.status === 'published' && (
                    <button
                      type="button"
                      onClick={() => onOpenPublicBlog(post)}
                      className={`${btnSecondaryClass} py-1.5 px-3 text-xs`}
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#7DD3FC]" />
                      <span>View Live</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(post)}
                    aria-label={`Delete ${post.title}`}
                    className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/20 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={form.id ? 'Edit Blog Post' : 'Create Blog Post'}
        subtitle="Write useful local fitness guides for Purnea & Purnia. Changes automatically update your sitemap."
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Article Title" required>
              <input
                type="text"
                required
                className={inputClass}
                placeholder="e.g. Best Gym in Purnea: Complete Training Guide"
                value={form.title}
                onChange={(e) => {
                  const nextTitle = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    title: nextTitle,
                    slug: prev.slugEdited ? prev.slug : slugifyTitle(nextTitle),
                  }));
                }}
              />
            </Field>
            <Field label="URL Slug" required>
              <input
                type="text"
                required
                className={`${inputClass} font-mono text-xs`}
                placeholder="best-gym-in-purnea-guide"
                value={form.slug}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    slug: slugifyTitle(e.target.value),
                    slugEdited: true,
                  }))
                }
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Category">
              <input
                type="text"
                className={inputClass}
                placeholder="Training Guide"
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
              />
            </Field>
            <Field label="Author Name">
              <input
                type="text"
                className={inputClass}
                value={form.authorName}
                onChange={(e) => setForm((prev) => ({ ...prev, authorName: e.target.value }))}
              />
            </Field>
            <Field label="Publish Status">
              <select
                className={inputClass}
                value={form.status}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, status: e.target.value as 'published' | 'draft' }))
                }
              >
                <option value="published">Published (Live)</option>
                <option value="draft">Draft (Hidden)</option>
              </select>
            </Field>
          </div>

          <div className="rounded-lg border border-[#1F2A3A] bg-[#080C12] p-3.5 space-y-3">
            <p className="text-xs font-medium text-[#9BA9BC]">Cover Image</p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="h-16 w-28 shrink-0 overflow-hidden rounded-lg border border-[#243247] bg-[#0E131B]">
                <SafeImage
                  src={form.coverImageUrl}
                  alt="Cover preview"
                  className="h-full w-full object-cover"
                />
              </div>
              <input
                type="text"
                className={`${inputClass} py-2 text-xs`}
                placeholder="Paste image URL or upload from device..."
                value={form.coverImageUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, coverImageUrl: e.target.value }))}
              />
              <label className={`${btnSecondaryClass} py-2 text-xs cursor-pointer`}>
                <Upload className="h-3.5 w-3.5" />
                <span>{uploading ? 'Uploading...' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUploadCover(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>

          <Field label="Short Excerpt" required>
            <textarea
              rows={2}
              required
              className={inputClass}
              placeholder="A crisp 1–2 sentence summary shown on the homepage blog card."
              value={form.excerpt}
              onChange={(e) => setForm((prev) => ({ ...prev, excerpt: e.target.value }))}
            />
          </Field>

          <Field label={`Article Content (~${readTimePreview} min read · use ## for headings and - for bullets)`} required>
            <textarea
              rows={8}
              required
              className={`${inputClass} leading-relaxed`}
              placeholder={'## Why Strength Training Matters in Purnea\nWrite clear paragraphs here...\n\n- Tip one\n- Tip two'}
              value={form.content}
              onChange={(e) => setForm((prev) => ({ ...prev, content: e.target.value }))}
            />
          </Field>

          <Field label="Tags (comma-separated)">
            <input
              type="text"
              className={inputClass}
              placeholder="gym in purnea, best gym in purnia, fat loss, bhatta bajar"
              value={form.tagsInput}
              onChange={(e) => setForm((prev) => ({ ...prev, tagsInput: e.target.value }))}
            />
          </Field>

          {/* SEO Metadata & Google Preview */}
          <div className="rounded-xl border border-[#1F2A3A] bg-[#080C12] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-white">Search Engine (SEO) Settings</p>
              <span className="text-[11px] text-[#7DD3FC]">Targets Google Search</span>
            </div>

            <Field label={`SEO Title (${form.seoTitle.length}/60 recommended)`}>
              <input
                type="text"
                className={inputClass}
                placeholder={form.title || 'Best Gym in Purnea – A3FITNESS Guide'}
                value={form.seoTitle}
                onChange={(e) => setForm((prev) => ({ ...prev, seoTitle: e.target.value }))}
              />
            </Field>

            <Field label={`SEO Meta Description (${form.seoDescription.length}/160 recommended)`}>
              <textarea
                rows={2}
                className={inputClass}
                placeholder={form.excerpt || 'Include Purnea/Purnia, Bhatta Bajar, Chitrwani Chowk, and what readers learn.'}
                value={form.seoDescription}
                onChange={(e) => setForm((prev) => ({ ...prev, seoDescription: e.target.value }))}
              />
            </Field>

            {/* Google Search Snippet Preview */}
            <div className="rounded-lg border border-[#1F2A3A] bg-[#0E131B] p-4">
              <p className="text-[10px] uppercase tracking-wider text-[#64748B] mb-2">
                Google Search Snippet Preview
              </p>
              <p className="text-xs text-[#9BA9BC] truncate">
                {originLabel}/blog/{previewSlug}
              </p>
              <p className="mt-1 text-base font-medium text-[#7DD3FC] leading-snug line-clamp-1">
                {previewTitle}
              </p>
              <p className="mt-1 text-xs text-[#B8C6D8] leading-relaxed line-clamp-2">
                {previewDesc}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#1F2A3A]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className={btnSecondaryClass}
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className={btnPrimaryClass}>
              <span>{saving ? 'Saving...' : form.id ? 'Save Changes' : form.status === 'published' ? 'Publish Post' : 'Save Draft'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        title="Delete Blog Post"
        subtitle="This removes the article from the website and sitemap permanently."
        onClose={() => setDeleteTarget(null)}
        maxWidth="max-w-md"
      >
        <p className="text-sm text-[#D6E2F0]">
          Are you sure you want to delete <span className="font-semibold text-white">“{deleteTarget?.title}”</span>?
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            className={btnSecondaryClass}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={confirmDelete}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-400 transition-colors cursor-pointer disabled:opacity-50"
          >
            <span>{deleting ? 'Deleting...' : 'Delete Post'}</span>
          </button>
        </div>
      </Modal>
    </div>
  );
}
