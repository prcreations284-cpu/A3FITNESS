import type { BlogPost, MembershipPlan, WebsiteContent } from './types.ts';

export interface FaqItem {
  question: string;
  answer: string;
}

export function slugifyTitle(input: string): string {
  const cleaned = input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return cleaned || `article-${Date.now()}`;
}

export function estimateReadTime(content: string): number {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Serializes JSON-LD safely so user-controlled strings can never close the
 * surrounding <script type="application/ld+json"> element.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function toAbsoluteUrl(baseUrl: string, maybeRelative: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  if (!maybeRelative) return cleanBase;
  if (/^https?:\/\//i.test(maybeRelative)) return maybeRelative;
  const rel = maybeRelative.startsWith('/') ? maybeRelative : `/${maybeRelative}`;
  return `${cleanBase}${rel}`;
}

export function buildFaqItems(website: WebsiteContent, plans: MembershipPlan[]): FaqItem[] {
  const activePlans = plans.filter((p) => p.active);
  const lowestPrice = activePlans.length > 0 ? Math.min(...activePlans.map((p) => p.price)) : 2000;
  const planSummary = activePlans
    .map((p) => `${p.name} (₹${p.price.toLocaleString('en-IN')} for ${p.durationDays} days)`)
    .join(', ');

  return [
    {
      question: 'Which is the best gym in Purnea (Purnia) for strength training and fat loss?',
      answer: `A3FITNESS is built for serious strength training, cardio conditioning, and measurable fat loss right at ${website.address}, ${website.city}. Every membership includes full gym access, strength & cardio equipment, complete turf access, trainer guidance, and initial body composition assessment.`,
    },
    {
      question: 'Where is A3FITNESS located in Purnea?',
      answer: `A3FITNESS is located at ${website.address}, ${website.city} — easily reachable from Bhatta Bajar, Chitrwani Chowk, Line Bazar, Khuskibagh, and Madhubani.`,
    },
    {
      question: 'What are the gym membership fees in Purnea at A3FITNESS?',
      answer:
        activePlans.length > 0
          ? `Plans start at ₹${lowestPrice.toLocaleString('en-IN')}. Current memberships: ${planSummary}. Our grand opening discount offers 50% OFF on 6-month (₹8,000, was ₹16,000) and 12-month (₹15,000, was ₹30,000) plans for the first 100 members.`
          : `Memberships start at ₹${lowestPrice.toLocaleString('en-IN')} per month. Contact us on WhatsApp at ${website.whatsappNumber} for current offers.`,
    },
    {
      question: 'What are A3FITNESS gym timings in Purnea?',
      answer: `A3FITNESS is open ${website.openingHours}. Call or WhatsApp ${website.whatsappNumber || website.contactPhone} to book a club tour or start your membership.`,
    },
    {
      question: 'Does A3FITNESS provide personal training guidance, turf access, and diet planning?',
      answer:
        'Yes. Every membership includes unlimited strength training, full cardio equipment, complete turf access, professional trainer guidance, 1-week structured training and personalised diet guidance, exercise form correction, and body composition assessment.',
    },
    {
      question: 'Is A3FITNESS suitable for beginners searching for a gym near me in Purnia?',
      answer:
        'Yes. Beginners receive onboarding guidance, posture and exercise form correction, personalised workout recommendations, and continuous supervision from coaches so you train safely from day one.',
    },
  ];
}

export function buildGymJsonLd(
  baseUrl: string,
  website: WebsiteContent,
  plans: MembershipPlan[],
  publishedBlogs: BlogPost[] = [],
) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const activePlans = plans.filter((p) => p.active);
  const priceValues = activePlans.map((p) => p.price);
  const minPrice = priceValues.length ? Math.min(...priceValues) : 2000;
  const maxPrice = priceValues.length ? Math.max(...priceValues) : 15000;
  const faqs = buildFaqItems(website, activePlans);
  const lat = Number(website.mapLatitude) || 25.7771;
  const lng = Number(website.mapLongitude) || 87.4753;

  const sameAs = [
    website.socialLinks?.instagram,
    website.socialLinks?.youtube,
    website.socialLinks?.facebook,
  ].filter((u) => Boolean(u && /^https?:\/\//i.test(u)));

  const graph: Record<string, unknown>[] = [
    {
      '@type': ['ExerciseGym', 'HealthClub', 'LocalBusiness'],
      '@id': `${cleanBase}/#gym`,
      name: 'A3FITNESS',
      alternateName: [
        'A3FITNESS Purnea',
        'A3FITNESS Purnia',
        'A3FITNESS Strength Club',
        'A3FITNESS Gym Bhatta Bajar',
        'A3FITNESS Chitrwani Chowk',
      ],
      description:
        'Top strength, cardio, and turf gym in Purnea (Purnia), Bihar at Chitrwani Chowk, Bhatta Bajar, HDFC Bank 4th Floor. Offers trainer guidance, diet planning, and transparent memberships.',
      url: cleanBase,
      image: [toAbsoluteUrl(cleanBase, website.heroImageUrl)],
      telephone: website.whatsappNumber || website.contactPhone,
      email: website.contactEmail,
      priceRange: `₹${minPrice.toLocaleString('en-IN')} – ₹${maxPrice.toLocaleString('en-IN')}`,
      currenciesAccepted: 'INR',
      paymentAccepted: 'Cash, UPI, Bank Transfer, Card',
      address: {
        '@type': 'PostalAddress',
        streetAddress: website.address,
        addressLocality: 'Purnea',
        addressRegion: 'Bihar',
        postalCode: '854301',
        addressCountry: 'IN',
      },
      geo: {
        '@type': 'GeoCoordinates',
        latitude: lat,
        longitude: lng,
      },
      areaServed: [
        { '@type': 'City', name: 'Purnea' },
        { '@type': 'City', name: 'Purnia' },
        { '@type': 'Place', name: 'Bhatta Bajar, Purnea' },
        { '@type': 'Place', name: 'Chitrwani Chowk, Purnea' },
        { '@type': 'Place', name: 'Line Bazar, Purnea' },
        { '@type': 'Place', name: 'Khuskibagh, Purnea' },
        { '@type': 'Place', name: 'Madhubani, Purnea' },
      ],
      hasMap: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        website.mapEmbedQuery || `${website.address} ${website.city}`,
      )}`,
      openingHoursSpecification: [
        {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
          opens: '06:00',
          closes: '21:00',
        },
      ],
      amenityFeature: [
        { '@type': 'LocationFeatureSpecification', name: 'Olympic Strength Training Floor', value: true },
        { '@type': 'LocationFeatureSpecification', name: 'Cardio Conditioning Zone', value: true },
        { '@type': 'LocationFeatureSpecification', name: 'Indoor Turf Lane', value: true },
        { '@type': 'LocationFeatureSpecification', name: 'Professional Trainer Guidance', value: true },
        { '@type': 'LocationFeatureSpecification', name: 'Personalised Diet Guidance', value: true },
        { '@type': 'LocationFeatureSpecification', name: 'Body Composition Assessment', value: true },
      ],
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'A3FITNESS Purnea Membership Plans',
        itemListElement: activePlans.map((plan) => ({
          '@type': 'Offer',
          name: plan.name,
          description: plan.specialOffer || `${plan.durationDays} days full gym, strength, cardio, and turf access in Purnea.`,
          price: String(plan.price),
          priceCurrency: 'INR',
          availability: 'https://schema.org/InStock',
          url: `${cleanBase}/#memberships`,
        })),
      },
      ...(sameAs.length ? { sameAs } : {}),
    },
    {
      '@type': 'WebSite',
      '@id': `${cleanBase}/#website`,
      name: 'A3FITNESS — Best Gym in Purnea & Purnia',
      alternateName: 'A3FITNESS Purnea',
      url: cleanBase,
      inLanguage: 'en-IN',
      publisher: { '@id': `${cleanBase}/#gym` },
    },
    {
      '@type': 'FAQPage',
      '@id': `${cleanBase}/#faq`,
      mainEntity: faqs.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    },
  ];

  if (publishedBlogs.length > 0) {
    graph.push({
      '@type': 'Blog',
      '@id': `${cleanBase}/#blog`,
      name: 'A3FITNESS Purnea Fitness Blog',
      description: 'Training guides, nutrition advice, fat-loss tips, and gym updates for Purnea and Purnia.',
      url: `${cleanBase}/#blog`,
      publisher: { '@id': `${cleanBase}/#gym` },
      blogPost: publishedBlogs.slice(0, 12).map((b) => ({
        '@type': 'BlogPosting',
        headline: b.title,
        url: `${cleanBase}/blog/${encodeURIComponent(b.slug)}`,
        datePublished: b.publishedAt,
        dateModified: b.updatedAt,
        description: b.seoDescription || b.excerpt,
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function buildBlogPostingJsonLd(baseUrl: string, post: BlogPost, website: WebsiteContent) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const articleUrl = `${cleanBase}/blog/${encodeURIComponent(post.slug)}`;
  const imageUrl = toAbsoluteUrl(cleanBase, post.coverImageUrl || website.heroImageUrl);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        '@id': `${articleUrl}#article`,
        mainEntityOfPage: articleUrl,
        headline: post.seoTitle || post.title,
        description: post.seoDescription || post.excerpt,
        image: [imageUrl],
        datePublished: post.publishedAt,
        dateModified: post.updatedAt || post.publishedAt,
        keywords: post.tags.join(', '),
        articleSection: post.category,
        inLanguage: 'en-IN',
        author: {
          '@type': 'Organization',
          name: post.authorName || 'A3FITNESS Purnea',
          url: cleanBase,
        },
        publisher: {
          '@type': 'Organization',
          name: 'A3FITNESS',
          url: cleanBase,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'A3FITNESS Home', item: cleanBase },
          { '@type': 'ListItem', position: 2, name: 'Fitness Blog', item: `${cleanBase}/#blog` },
          { '@type': 'ListItem', position: 3, name: post.title, item: articleUrl },
        ],
      },
    ],
  };
}

export function buildRobotsTxt(baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    `Sitemap: ${cleanBase}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(baseUrl: string, publishedBlogs: BlogPost[], lastModifiedIso: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const homeDate = (lastModifiedIso || new Date().toISOString()).slice(0, 10);

  const entries: { loc: string; lastmod: string; changefreq: string; priority: string }[] = [
    { loc: `${cleanBase}/`, lastmod: homeDate, changefreq: 'weekly', priority: '1.0' },
    { loc: `${cleanBase}/#memberships`, lastmod: homeDate, changefreq: 'weekly', priority: '0.9' },
    { loc: `${cleanBase}/#blog`, lastmod: homeDate, changefreq: 'weekly', priority: '0.9' },
    { loc: `${cleanBase}/#faq`, lastmod: homeDate, changefreq: 'monthly', priority: '0.8' },
    { loc: `${cleanBase}/#location`, lastmod: homeDate, changefreq: 'monthly', priority: '0.8' },
    ...publishedBlogs.map((b) => ({
      loc: `${cleanBase}/blog/${encodeURIComponent(b.slug)}`,
      lastmod: (b.updatedAt || b.publishedAt || homeDate).slice(0, 10),
      changefreq: 'monthly',
      priority: '0.85',
    })),
  ];

  const urlsXml = entries
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;
}
