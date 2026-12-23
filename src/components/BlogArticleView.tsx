import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Link2,
  MapPin,
  MessageCircle,
  Tag,
  User,
} from 'lucide-react';
import type { BlogPost, WebsiteContent } from '../shared/types';
import { buildWhatsAppJoinUrl } from '../shared/calculations';
import { btnPrimaryClass, btnSecondaryClass, btnWhiteClass, SafeImage } from './ui';

interface ContentBlock {
  type: 'h2' | 'h3' | 'ul' | 'p';
  text?: string;
  items?: string[];
}

function parseArticleBlocks(raw: string): ContentBlock[] {
  const lines = (raw || '').split(/\r?\n/);
  const blocks: ContentBlock[] = [];
  let listBuffer: string[] = [];
  let paraBuffer: string[] = [];

  const flushList = () => {
    if (listBuffer.length > 0) {
      blocks.push({ type: 'ul', items: [...listBuffer] });
      listBuffer = [];
    }
  };

  const flushPara = () => {
    if (paraBuffer.length > 0) {
      blocks.push({ type: 'p', text: paraBuffer.join(' ') });
      paraBuffer = [];
    }
  };

  for (const originalLine of lines) {
    const line = originalLine.trim();
    if (!line) {
      flushList();
      flushPara();
      continue;
    }
    if (line.startsWith('### ')) {
      flushList();
      flushPara();
      blocks.push({ type: 'h3', text: line.slice(4).trim() });
      continue;
    }
    if (line.startsWith('## ')) {
      flushList();
      flushPara();
      blocks.push({ type: 'h2', text: line.slice(3).trim() });
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      flushPara();
      listBuffer.push(line.replace(/^[-*]\s+/, '').trim());
      continue;
    }
    flushList();
    paraBuffer.push(line);
  }

  flushList();
  flushPara();
  return blocks;
}

function formatReadableDate(iso: string): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 10);
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function BlogArticleView({
  post,
  relatedPosts,
  website,
  onBackHome,
  onOpenPost,
  onExplorePlans,
}: {
  post: BlogPost;
  relatedPosts: BlogPost[];
  website: WebsiteContent;
  onBackHome: () => void;
  onOpenPost: (nextPost: BlogPost) => void;
  onExplorePlans: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const blocks = useMemo(() => parseArticleBlocks(post.content), [post.content]);
  const whatsappNumber = website.whatsappNumber || '+918210758776';
  const waUrl = buildWhatsAppJoinUrl(
    whatsappNumber,
    `Hi A3FITNESS Purnea! I just read "${post.title}" and want to know about membership plans and timings.`,
  );

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}/blog/${encodeURIComponent(post.slug)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const input = document.createElement('input');
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      input.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#05070B] text-white">
      <header className="sticky top-0 z-40 border-b border-[#1A2434] bg-[#05070B]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-5 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="font-display text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              A3<span className="text-[#7DD3FC]">FITNESS</span>
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#9BA9BC] hover:text-[#7DD3FC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Website</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#243247] bg-[#0E131B] px-3 py-2 text-xs font-medium text-[#D6E2F0] hover:border-[#7DD3FC]/50 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#7DD3FC]" /> : <Link2 className="h-3.5 w-3.5" />}
              <span>{copied ? 'Link Copied' : 'Share'}</span>
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#7DD3FC] px-3.5 py-2 text-xs font-semibold text-[#05070B] hover:bg-[#38BDF8] transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Join A3FITNESS</span>
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-10 sm:py-14">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[#9BA9BC] mb-6">
          <button type="button" onClick={onBackHome} className="hover:text-[#7DD3FC] cursor-pointer">
            Home
          </button>
          <span className="text-[#334155]">/</span>
          <button type="button" onClick={onBackHome} className="hover:text-[#7DD3FC] cursor-pointer">
            Blog
          </button>
          <span className="text-[#334155]">/</span>
          <span className="text-[#D6E2F0] truncate max-w-[260px] sm:max-w-md">{post.title}</span>
        </nav>

        <article>
          <p className="text-xs font-medium text-[#7DD3FC] mb-2">{post.category}</p>
          <h1
            className="font-display text-3xl sm:text-5xl font-bold leading-[1.08] tracking-tight text-white"
            style={{ textWrap: 'balance' }}
          >
            {post.title}
          </h1>
          <p className="mt-4 text-base sm:text-lg text-[#B8C6D8] leading-relaxed">{post.excerpt}</p>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-[#1A2434] py-4 text-xs text-[#9BA9BC]">
            <span className="inline-flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-[#7DD3FC]" />
              <span>{post.authorName || 'A3FITNESS Coaching Team'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#7DD3FC]" />
              <span>{formatReadableDate(post.publishedAt || post.updatedAt)}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#7DD3FC]" />
              <span>{post.readTimeMinutes || 1} min read</span>
            </span>
          </div>

          {post.coverImageUrl && (
            <div className="mt-8 overflow-hidden rounded-xl border border-[#1F2A3A] bg-[#0B0F16] aspect-[16/9]">
              <SafeImage
                src={post.coverImageUrl}
                alt={`${post.title} — A3FITNESS Gym in Purnea`}
                className="h-full w-full object-cover"
                fallbackLabel={post.title}
              />
            </div>
          )}

          <div className="mt-10 space-y-6">
            {blocks.map((block, index) => {
              if (block.type === 'h2') {
                return (
                  <h2
                    key={index}
                    className="pt-4 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white"
                  >
                    {block.text}
                  </h2>
                );
              }
              if (block.type === 'h3') {
                return (
                  <h3 key={index} className="pt-2 text-lg sm:text-xl font-semibold text-[#E2E8F0]">
                    {block.text}
                  </h3>
                );
              }
              if (block.type === 'ul') {
                return (
                  <ul key={index} className="space-y-2.5 pl-1">
                    {block.items?.map((item, itemIdx) => (
                      <li key={itemIdx} className="flex items-start gap-3 text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#7DD3FC]" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                );
              }
              return (
                <p key={index} className="text-sm sm:text-base text-[#CBD5E1] leading-7">
                  {block.text}
                </p>
              );
            })}
          </div>

          {post.tags && post.tags.length > 0 && (
            <div className="mt-10 pt-6 border-t border-[#1A2434] flex flex-wrap items-center gap-2">
              <Tag className="h-3.5 w-3.5 text-[#7DD3FC] mr-1" />
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border border-[#1F2A3A] bg-[#0E131B] px-2.5 py-1 text-xs text-[#9BA9BC]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </article>

        {/* Local Club Callout */}
        <section className="mt-12 rounded-xl border border-[#7DD3FC]/35 bg-[#0C1420] p-6 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <p className="text-xs font-medium text-[#7DD3FC] mb-1">Train at A3FITNESS Purnea (Purnia)</p>
              <h2 className="font-display text-2xl font-bold text-white">
                Ready to Put This Guide Into Action?
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-[#B8C6D8] flex items-start gap-2 max-w-xl">
                <MapPin className="h-4 w-4 text-[#7DD3FC] shrink-0 mt-0.5" />
                <span>
                  {website.address}, {website.city} · {website.openingHours}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <button type="button" onClick={onExplorePlans} className={btnPrimaryClass}>
                <span>Explore Plans</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <a href={waUrl} target="_blank" rel="noopener noreferrer" className={btnWhiteClass}>
                <MessageCircle className="h-4 w-4" />
                <span>WhatsApp Us</span>
              </a>
            </div>
          </div>
        </section>

        {/* Related Articles */}
        {relatedPosts.length > 0 && (
          <section className="mt-16 pt-10 border-t border-[#1A2434]">
            <div className="flex items-center justify-between gap-4 mb-6">
              <h2 className="font-display text-2xl font-bold text-white">More Guides from A3FITNESS Purnea</h2>
              <button type="button" onClick={onBackHome} className="text-xs font-medium text-[#7DD3FC] hover:underline cursor-pointer">
                All Articles
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {relatedPosts.slice(0, 2).map((item) => (
                <article
                  key={item.id}
                  onClick={() => onOpenPost(item)}
                  className="group cursor-pointer overflow-hidden rounded-xl border border-[#1F2A3A] bg-[#0E131B] hover:border-[#7DD3FC]/50 transition-colors flex flex-col"
                >
                  <div className="aspect-[16/9] overflow-hidden bg-[#080C12]">
                    <SafeImage
                      src={item.coverImageUrl}
                      alt={item.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      fallbackLabel={item.title}
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <p className="text-xs text-[#7DD3FC]">{item.category}</p>
                    <h3 className="mt-1.5 text-lg font-semibold text-white group-hover:text-[#7DD3FC] transition-colors">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs text-[#9BA9BC] line-clamp-2 flex-1">{item.excerpt}</p>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-white group-hover:text-[#7DD3FC]">
                      <span>Read Guide</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        <div className="mt-12 flex justify-center">
          <button type="button" onClick={onBackHome} className={btnSecondaryClass}>
            <ArrowLeft className="h-4 w-4" />
            <span>Back to A3FITNESS Home</span>
          </button>
        </div>
      </main>
    </div>
  );
}
