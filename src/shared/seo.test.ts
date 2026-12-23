import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBlogPostingJsonLd,
  buildGymJsonLd,
  buildRobotsTxt,
  buildSitemapXml,
  estimateReadTime,
  safeJsonLd,
  slugifyTitle,
} from './seo.ts';
import { createInitialSeedState } from '../server/seed.ts';

test('slugifyTitle builds clean lowercase URL slugs', () => {
  assert.equal(
    slugifyTitle('Best Gym in Purnea (Purnia): 2027 Guide!'),
    'best-gym-in-purnea-purnia-2027-guide',
  );
  assert.ok(slugifyTitle('   ').startsWith('article-'));
});

test('estimateReadTime computes realistic minutes with floor of 1', () => {
  assert.equal(estimateReadTime('short note'), 1);
  assert.equal(estimateReadTime(Array(420).fill('strength').join(' ')), 2);
});

test('safeJsonLd prevents </script> breakout sequences', () => {
  const encoded = safeJsonLd({ title: 'Hello </script><script>alert(1)</script>' });
  assert.equal(encoded.includes('</script>'), false);
  assert.equal(encoded.includes('\\u003c/script\\u003e'), true);
});

test('buildGymJsonLd includes Purnea/Purnia local SEO schema, plans, FAQ, and blogs', () => {
  const seed = createInitialSeedState();
  const ld = buildGymJsonLd('https://a3fitness.onrender.com/', seed.website, seed.plans, seed.blogs);
  const gym = ld['@graph'].find((n) => Array.isArray(n['@type']) && n['@type'].includes('ExerciseGym')) as any;
  assert.ok(gym);
  assert.equal(gym.address.addressLocality, 'Purnea');
  assert.ok(gym.alternateName.includes('A3FITNESS Purnia'));
  assert.equal(gym.hasOfferCatalog.itemListElement.length, 4);
  const faq = ld['@graph'].find((n) => n['@type'] === 'FAQPage') as any;
  assert.ok(faq && faq.mainEntity.length >= 5);
  const blog = ld['@graph'].find((n) => n['@type'] === 'Blog') as any;
  assert.ok(blog && blog.blogPost.length === 3);
});

test('buildBlogPostingJsonLd includes BreadcrumbList and canonical slug URL', () => {
  const seed = createInitialSeedState();
  const post = seed.blogs[0];
  const ld = buildBlogPostingJsonLd('https://a3fitness.onrender.com', post, seed.website);
  const article = ld['@graph'].find((n) => n['@type'] === 'BlogPosting') as any;
  assert.equal(article.mainEntityOfPage, `https://a3fitness.onrender.com/blog/${post.slug}`);
  const crumbs = ld['@graph'].find((n) => n['@type'] === 'BreadcrumbList') as any;
  assert.equal(crumbs.itemListElement.length, 3);
});

test('buildSitemapXml and buildRobotsTxt emit valid crawler output', () => {
  const seed = createInitialSeedState();
  const xml = buildSitemapXml('https://a3fitness.onrender.com', seed.blogs, '2026-12-23T00:00:00Z');
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('https://a3fitness.onrender.com/blog/best-gym-in-purnea-checklist'));
  const robots = buildRobotsTxt('https://a3fitness.onrender.com');
  assert.ok(robots.includes('Disallow: /api/'));
  assert.ok(robots.includes('Sitemap: https://a3fitness.onrender.com/sitemap.xml'));
});
