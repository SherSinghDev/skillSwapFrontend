const fs = require('fs');
const path = require('path');
const Blog = require('../models/Blog');

const SITE_ORIGIN = 'https://leteski.com';

const STATIC_SITEMAP_URLS = [
  { loc: `${SITE_ORIGIN}/`, lastmod: '2026-11-20', changefreq: 'daily', priority: '1.0' },
  { loc: `${SITE_ORIGIN}/about`, lastmod: '2026-11-20', changefreq: 'monthly', priority: '0.8' },
  { loc: `${SITE_ORIGIN}/contact`, lastmod: '2026-11-20', changefreq: 'monthly', priority: '0.8' },
  { loc: `${SITE_ORIGIN}/privacy`, lastmod: '2026-11-20', changefreq: 'monthly', priority: '0.7' },
  { loc: `${SITE_ORIGIN}/terms`, lastmod: '2026-11-20', changefreq: 'monthly', priority: '0.7' },
  { loc: `${SITE_ORIGIN}/blogs`, lastmod: '2026-12-30', changefreq: 'weekly', priority: '0.9' },
  { loc: `${SITE_ORIGIN}/help`, lastmod: '2026-11-20', changefreq: 'monthly', priority: '0.8' },
  { loc: `${SITE_ORIGIN}/login`, lastmod: '2026-11-20', changefreq: 'monthly', priority: '0.6' },
];

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatDate(value) {
  try {
    const d = value ? new Date(value) : new Date();
    if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
    return d.toISOString().slice(0, 10);
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

const PUBLISHED_BLOG_FILTER = {
  $and: [
    { status: { $nin: ['draft', 'unpublished', 'archived'] } },
    { isPublished: { $ne: false } },
  ],
};

function renderUrlEntriesXml(entries) {
  const urlsXml = entries
    .map(
      (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${escapeXml(u.changefreq)}</changefreq>
    <priority>${escapeXml(u.priority)}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>`;
}

async function getPublishedBlogEntries() {
  const blogs = await Blog.find(PUBLISHED_BLOG_FILTER, 'slug updatedAt createdAt')
    .sort({ updatedAt: -1 })
    .lean();

  const seenLocs = new Set();
  const entries = [];

  for (const blog of blogs) {
    const slug = String(blog?.slug || '').trim().toLowerCase();
    if (!slug) continue;
    const loc = `${SITE_ORIGIN}/blogs/${encodeURIComponent(slug)}`;
    if (seenLocs.has(loc)) continue;
    seenLocs.add(loc);
    entries.push({
      loc,
      lastmod: formatDate(blog.updatedAt || blog.createdAt),
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  return entries;
}

async function buildSitemapXml() {
  const blogEntries = await getPublishedBlogEntries();
  const seenLocs = new Set();
  const entries = [];

  for (const item of [...STATIC_SITEMAP_URLS, ...blogEntries]) {
    if (seenLocs.has(item.loc)) continue;
    seenLocs.add(item.loc);
    entries.push(item);
  }

  return renderUrlEntriesXml(entries);
}

async function buildBlogsSitemapXml() {
  const blogEntries = await getPublishedBlogEntries();
  return renderUrlEntriesXml(blogEntries);
}

async function syncSitemapFiles() {
  const [xml, blogsXml] = await Promise.all([buildSitemapXml(), buildBlogsSitemapXml()]);
  const repoRoot = path.resolve(__dirname, '../../..');
  const writePairs = [
    [process.env.SITEMAP_OUTPUT_PATH, xml],
    [path.join(repoRoot, 'public', 'sitemap.xml'), xml],
    [path.join(repoRoot, 'dist', 'sitemap.xml'), xml],
    [process.env.BLOGS_SITEMAP_OUTPUT_PATH, blogsXml],
    [path.join(repoRoot, 'public', 'blogs-sitemap.xml'), blogsXml],
    [path.join(repoRoot, 'dist', 'blogs-sitemap.xml'), blogsXml],
  ].filter(([filePath]) => Boolean(filePath));

  for (const [filePath, content] of writePairs) {
    try {
      const dir = path.dirname(filePath);
      if (fs.existsSync(dir)) {
        fs.writeFileSync(filePath, content, 'utf8');
      }
    } catch (err) {
      console.warn(`[Sitemap] Could not write ${filePath}:`, err?.message || err);
    }
  }

  return { xml, blogsXml };
}

module.exports = {
  buildSitemapXml,
  buildBlogsSitemapXml,
  syncSitemapFiles,
};
