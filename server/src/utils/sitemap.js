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

async function buildSitemapXml() {
  const blogs = await Blog.find({}, 'slug updatedAt createdAt').sort({ updatedAt: -1 }).lean();

  const seenLocs = new Set();
  const entries = [];

  for (const item of STATIC_SITEMAP_URLS) {
    seenLocs.add(item.loc);
    entries.push(item);
  }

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

async function syncSitemapFiles() {
  const xml = await buildSitemapXml();
  const repoRoot = path.resolve(__dirname, '../../..');
  const candidateTargets = [
    process.env.SITEMAP_OUTPUT_PATH,
    path.join(repoRoot, 'public', 'sitemap.xml'),
    path.join(repoRoot, 'dist', 'sitemap.xml'),
  ].filter(Boolean);

  for (const filePath of candidateTargets) {
    try {
      const dir = path.dirname(filePath);
      if (fs.existsSync(dir)) {
        fs.writeFileSync(filePath, xml, 'utf8');
      }
    } catch (err) {
      console.warn(`[Sitemap] Could not write ${filePath}:`, err?.message || err);
    }
  }

  return xml;
}

module.exports = {
  buildSitemapXml,
  syncSitemapFiles,
};
