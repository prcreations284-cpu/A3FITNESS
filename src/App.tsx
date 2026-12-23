import { useCallback, useEffect, useState } from 'react';
import type { AuthUser, BlogPost, MembershipPlan, UserRole, WebsiteContent } from './shared/types';
import { apiRequest } from './client/api';
import { PublicWebsite } from './components/PublicWebsite';
import { BlogArticleView } from './components/BlogArticleView';
import { AuthScreen } from './components/AuthScreen';
import { PortalShell } from './components/PortalShell';

const HOME_TITLE = 'A3FITNESS – Best Gym in Purnea & Purnia | Strength Club';
const HOME_DESCRIPTION =
  'Join A3FITNESS, the best gym in Purnea (Purnia) at Chitrwani Chowk, Bhatta Bajar, HDFC Bank 4th Floor. Strength, cardio, turf, trainers & 50% off offer.';

function extractBlogSlug(pathname: string): string | null {
  const match = pathname.match(/^\/blog\/([^/]+)\/?$/i);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

function updateClientSeoMeta({
  title,
  description,
  canonicalUrl,
}: {
  title: string;
  description: string;
  canonicalUrl: string;
}) {
  document.title = title;
  const setMeta = (selector: string, content: string) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute('content', content);
  };
  setMeta('meta[name="description"]', description);
  setMeta('meta[property="og:title"]', title);
  setMeta('meta[property="og:description"]', description);
  setMeta('meta[property="og:url"]', canonicalUrl);
  setMeta('meta[name="twitter:title"]', title);
  setMeta('meta[name="twitter:description"]', description);
  let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  canonical.href = canonicalUrl;
}

interface PublicPayload {
  website: WebsiteContent;
  plans: MembershipPlan[];
  blogs: BlogPost[];
  trainers: {
    id: string;
    fullName: string;
    photoUrl: string;
    specialisation: string;
    notes: string;
  }[];
}

export default function App() {
  const [view, setView] = useState<'public' | 'blog' | 'auth' | 'portal'>(() =>
    typeof window !== 'undefined' && extractBlogSlug(window.location.pathname) ? 'blog' : 'public',
  );
  const [activeBlogSlug, setActiveBlogSlug] = useState<string | null>(() =>
    typeof window !== 'undefined' ? extractBlogSlug(window.location.pathname) : null,
  );
  const [fetchedArticle, setFetchedArticle] = useState<BlogPost | null>(null);
  const [articleNotFound, setArticleNotFound] = useState(false);

  const [preferredRole, setPreferredRole] = useState<UserRole>('agency_admin');
  const [publicData, setPublicData] = useState<PublicPayload | null>(null);
  const [setupRequired, setSetupRequired] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [bootError, setBootError] = useState('');

  const loadPublic = useCallback(async () => {
    try {
      const [site, auth] = await Promise.all([
        apiRequest<PublicPayload>('/api/public/site'),
        apiRequest<{ setupRequired: boolean; user: AuthUser | null }>('/api/auth/status'),
      ]);
      setPublicData({ ...site, blogs: site.blogs || [] });
      setSetupRequired(auth.setupRequired);
      if (auth.user) setUser(auth.user);
    } catch (err: any) {
      setBootError(err?.message || 'Unable to connect to A3FITNESS server.');
    }
  }, []);

  useEffect(() => {
    loadPublic();
  }, [loadPublic]);

  useEffect(() => {
    const onPopState = () => {
      const slug = extractBlogSlug(window.location.pathname);
      if (slug) {
        setActiveBlogSlug(slug);
        setView('blog');
      } else {
        setActiveBlogSlug(null);
        setFetchedArticle(null);
        setArticleNotFound(false);
        setView((prev) => (prev === 'blog' ? 'public' : prev));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const currentBlog =
    view === 'blog' && activeBlogSlug
      ? publicData?.blogs.find((b) => b.slug === activeBlogSlug) ||
        (fetchedArticle?.slug === activeBlogSlug ? fetchedArticle : null)
      : null;

  useEffect(() => {
    if (view !== 'blog' || !activeBlogSlug || !publicData) return;
    const match = publicData.blogs.find((b) => b.slug === activeBlogSlug);
    if (match) {
      setFetchedArticle(match);
      setArticleNotFound(false);
      return;
    }
    let cancelled = false;
    apiRequest<{ blog: BlogPost }>(`/api/public/blogs/${encodeURIComponent(activeBlogSlug)}`)
      .then((res) => {
        if (!cancelled) {
          setFetchedArticle(res.blog);
          setArticleNotFound(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFetchedArticle(null);
          setArticleNotFound(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [view, activeBlogSlug, publicData]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (view === 'blog' && currentBlog) {
      const rawTitle = currentBlog.seoTitle || currentBlog.title;
      const pageTitle = /a3fitness/i.test(rawTitle) ? rawTitle : `${rawTitle} | A3FITNESS Purnea`;
      updateClientSeoMeta({
        title: pageTitle,
        description: currentBlog.seoDescription || currentBlog.excerpt,
        canonicalUrl: `${window.location.origin}/blog/${encodeURIComponent(currentBlog.slug)}`,
      });
    } else if (view === 'public') {
      updateClientSeoMeta({
        title: HOME_TITLE,
        description: HOME_DESCRIPTION,
        canonicalUrl: `${window.location.origin}/`,
      });
    }
  }, [view, currentBlog]);

  const openBlogPost = (post: BlogPost) => {
    setActiveBlogSlug(post.slug);
    setFetchedArticle(post);
    setArticleNotFound(false);
    setView('blog');
    window.history.pushState({}, '', `/blog/${encodeURIComponent(post.slug)}`);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const goHome = (scrollTargetId?: string) => {
    setActiveBlogSlug(null);
    setFetchedArticle(null);
    setArticleNotFound(false);
    setView('public');
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    if (scrollTargetId) {
      setTimeout(() => {
        document.getElementById(scrollTargetId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenAuth = (role: UserRole = 'agency_admin') => {
    setPreferredRole(role);
    if (user && (user.role === role || user.role === 'agency_admin')) {
      setView('portal');
    } else {
      setView('auth');
    }
  };

  if (bootError) {
    return (
      <div className="min-h-screen bg-[#05070B] flex items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-red-500/30 bg-[#0E131B] p-6 text-center">
          <h1 className="font-display text-2xl font-bold text-white">A3FITNESS</h1>
          <p className="mt-2 text-sm text-red-400">{bootError}</p>
          <button
            type="button"
            onClick={() => {
              setBootError('');
              loadPublic();
            }}
            className="mt-4 rounded-lg bg-[#7DD3FC] px-4 py-2 text-xs font-semibold text-[#05070B] cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!publicData) {
    return (
      <div className="min-h-screen bg-[#05070B] flex items-center justify-center">
        <div className="text-center">
          <p className="font-display text-4xl font-bold tracking-tight text-white">
            A3<span className="text-[#7DD3FC]">FITNESS</span>
          </p>
          <p className="mt-2 text-xs text-[#888]">Loading platform...</p>
        </div>
      </div>
    );
  }

  if (view === 'auth') {
    return (
      <AuthScreen
        setupRequired={setupRequired}
        preferredRole={preferredRole}
        heroImageUrl={publicData.website.heroImageUrl}
        onSuccess={(signedInUser) => {
          setUser(signedInUser);
          setSetupRequired(false);
          setView('portal');
        }}
        onBack={() => goHome()}
      />
    );
  }

  if (view === 'portal' && user) {
    return (
      <PortalShell
        user={user}
        onLogout={() => {
          setUser(null);
          goHome();
          loadPublic();
        }}
        onViewPublicSite={() => {
          loadPublic();
          goHome();
        }}
        onOpenPublicBlog={(post) => {
          loadPublic();
          openBlogPost(post);
        }}
        onWebsiteUpdated={(w) =>
          setPublicData((prev) => (prev ? { ...prev, website: w } : prev))
        }
      />
    );
  }

  if (view === 'blog') {
    if (currentBlog) {
      return (
        <BlogArticleView
          post={currentBlog}
          relatedPosts={publicData.blogs.filter((b) => b.slug !== currentBlog.slug)}
          website={publicData.website}
          onBackHome={() => goHome()}
          onOpenPost={openBlogPost}
          onExplorePlans={() => goHome('memberships')}
        />
      );
    }

    return (
      <div className="min-h-screen bg-[#05070B] text-white flex items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-8 text-center">
          <p className="font-display text-2xl font-bold text-white">
            A3<span className="text-[#7DD3FC]">FITNESS</span>
          </p>
          <p className="mt-3 text-sm text-[#B8C6D8]">
            {articleNotFound ? 'This article could not be found or is still a draft.' : 'Loading article...'}
          </p>
          <button
            type="button"
            onClick={() => goHome()}
            className="mt-5 rounded-lg bg-[#7DD3FC] px-4 py-2 text-xs font-semibold text-[#05070B] cursor-pointer"
          >
            Back to Website
          </button>
        </div>
      </div>
    );
  }

  return (
    <PublicWebsite
      website={publicData.website}
      plans={publicData.plans}
      trainers={publicData.trainers}
      blogs={publicData.blogs}
      onOpenBlog={openBlogPost}
      onOpenAuth={handleOpenAuth}
    />
  );
}
