const express = require('express');
const jwt = require('jsonwebtoken');
const Blog = require('../../models/Blog');
const { syncSitemapFiles } = require('../../utils/sitemap');

const router = express.Router();

function getAdminJwtSecret() {
  const secret = process.env.ADMIN_JWT_SECRET || process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET environment variable is required');
  return secret;
}

function requireAdminAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const headerToken = typeof req.headers['x-admin-token'] === 'string' ? req.headers['x-admin-token'].trim() : '';
  const token = bearerToken || headerToken;
  if (!token) {
    return res.status(401).json({ success: false, message: 'Admin authentication required' });
  }
  try {
    const decoded = jwt.verify(token, getAdminJwtSecret());
    if (decoded && decoded.isAdmin === true && (decoded.role === 'superadmin' || decoded.role === 'blog_manager')) {
      req.admin = decoded;
      return next();
    }
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired admin token' });
  }
  return res.status(401).json({ success: false, message: 'Admin authentication required' });
}

function normalizeSlug(rawSlug, title) {
  const base = String(rawSlug || title || 'blog-post')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return base || `blog-${Date.now()}`;
}

function sanitizeContent(content) {
  if (!Array.isArray(content)) return [];
  return content
    .map((sec) => ({
      heading: typeof sec?.heading === 'string' && sec.heading.trim() ? sec.heading.trim() : undefined,
      subheading: typeof sec?.subheading === 'string' && sec.subheading.trim() ? sec.subheading.trim() : undefined,
      image: typeof sec?.image === 'string' && sec.image.trim() ? sec.image.trim() : undefined,
      imageCaption:
        typeof sec?.image === 'string' && sec.image.trim() && typeof sec?.imageCaption === 'string' && sec.imageCaption.trim()
          ? sec.imageCaption.trim()
          : undefined,
      paragraphs: Array.isArray(sec?.paragraphs)
        ? sec.paragraphs.map((p) => String(p || '').trim()).filter(Boolean)
        : [],
      quote: typeof sec?.quote === 'string' && sec.quote.trim() ? sec.quote.trim() : undefined,
      keyPointsTitle:
        typeof sec?.keyPointsTitle === 'string' && sec.keyPointsTitle.trim()
          ? sec.keyPointsTitle.trim()
          : undefined,
      keyTakeaways: Array.isArray(sec?.keyTakeaways)
        ? sec.keyTakeaways.map((k) => String(k || '').trim()).filter(Boolean)
        : undefined,
    }))
    .filter(
      (sec) =>
        sec.heading ||
        sec.subheading ||
        sec.image ||
        sec.paragraphs.length > 0 ||
        sec.quote ||
        (sec.keyTakeaways && sec.keyTakeaways.length > 0)
    );
}

/**
 * GET /api/blogs
 * Public endpoint returning all published blogs from MongoDB.
 */
router.get('/', async (req, res) => {
  try {
    const blogs = await Blog.find().sort({ createdAt: -1 }).lean();
    return res.json({ success: true, blogs });
  } catch (err) {
    console.error('[Blogs GET / Error]', err?.message || err);
    return res.status(500).json({ success: false, message: 'Failed to load blogs' });
  }
});

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * GET /api/blogs/seo/:slug
 * Returns full SEO HTML (title, meta description, OG tags, JSON-LD, article body)
 * for search engine & social crawlers on dynamic /blogs/:slug URLs.
 */
router.get('/seo/:slug', async (req, res) => {
  try {
    const key = String(req.params.slug || '').trim().toLowerCase();
    const blog = await Blog.findOne({
      $or: [{ slug: key }, { id: req.params.slug }],
    }).lean();

    if (!blog) {
      return res
        .status(404)
        .type('text/html; charset=utf-8')
        .send('<!DOCTYPE html><html lang="en"><head><title>Article Not Found — Leteski</title><meta name="robots" content="noindex" /></head><body><h1>Article Not Found</h1></body></html>');
    }

    const pageUrl = `https://leteski.com/blogs/${encodeURIComponent(blog.slug)}`;
    const metaTitle = (blog.seoTitle && blog.seoTitle.trim()) || `${blog.title} — Leteski Blog & Guides`;
    const metaDesc = (blog.seoDescription && blog.seoDescription.trim()) || blog.excerpt || '';
    const metaKeywords =
      (blog.seoKeywords && blog.seoKeywords.trim()) ||
      (Array.isArray(blog.tags) ? blog.tags.join(', ') : '');
    const coverImage = blog.coverImage || 'https://leteski.com/logo-web.png';

    let schemaJson = '';
    if (blog.seoSchema && blog.seoSchema.trim()) {
      try {
        schemaJson = JSON.stringify(JSON.parse(blog.seoSchema.trim()));
      } catch {
        schemaJson = '';
      }
    }
    if (!schemaJson) {
      schemaJson = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
        headline: blog.title,
        description: metaDesc,
        image: coverImage,
        datePublished: blog.createdAt ? new Date(blog.createdAt).toISOString().slice(0, 10) : undefined,
        dateModified: blog.updatedAt ? new Date(blog.updatedAt).toISOString().slice(0, 10) : undefined,
        author: { '@type': 'Person', name: blog.author?.name || 'Leteski Editorial' },
        publisher: {
          '@type': 'Organization',
          name: 'Leteski',
          url: 'https://leteski.com',
          logo: { '@type': 'ImageObject', url: 'https://leteski.com/logo-web.webp' },
        },
      });
    }

    const sectionsHtml = (Array.isArray(blog.content) ? blog.content : [])
      .map((sec) => {
        const parts = [];
        if (sec.heading) parts.push(`<h2>${escapeHtml(sec.heading)}</h2>`);
        if (sec.subheading) parts.push(`<h3>${escapeHtml(sec.subheading)}</h3>`);
        if (Array.isArray(sec.paragraphs)) {
          sec.paragraphs.forEach((p) => parts.push(`<p>${escapeHtml(p)}</p>`));
        }
        if (sec.quote) parts.push(`<blockquote>${escapeHtml(sec.quote)}</blockquote>`);
        if (Array.isArray(sec.keyTakeaways) && sec.keyTakeaways.length > 0) {
          parts.push(`<ul>${sec.keyTakeaways.map((k) => `<li>${escapeHtml(k)}</li>`).join('')}</ul>`);
        }
        return `<section>${parts.join('\n')}</section>`;
      })
      .join('\n');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(metaTitle)}</title>
  <meta name="description" content="${escapeHtml(metaDesc)}" />
  ${metaKeywords ? `<meta name="keywords" content="${escapeHtml(metaKeywords)}" />` : ''}
  <link rel="canonical" href="${escapeHtml(pageUrl)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="Leteski" />
  <meta property="og:title" content="${escapeHtml(metaTitle)}" />
  <meta property="og:description" content="${escapeHtml(metaDesc)}" />
  <meta property="og:image" content="${escapeHtml(coverImage)}" />
  <meta property="og:url" content="${escapeHtml(pageUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(metaTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(metaDesc)}" />
  <meta name="twitter:image" content="${escapeHtml(coverImage)}" />
  <script type="application/ld+json">${schemaJson}</script>
</head>
<body>
  <main>
    <article>
      <h1>${escapeHtml(blog.title)}</h1>
      <p>${escapeHtml(blog.excerpt)}</p>
      ${sectionsHtml}
    </article>
  </main>
</body>
</html>`;

    res.set('Cache-Control', 'public, max-age=300');
    return res.type('text/html; charset=utf-8').send(html);
  } catch (err) {
    console.error('[Blogs GET /seo/:slug Error]', err?.message || err);
    return res.status(500).type('text/plain').send('Failed to render blog SEO');
  }
});

/**
 * GET /api/blogs/:slug
 * Public endpoint returning a single blog by slug or id.
 */
router.get('/:slug', async (req, res) => {
  try {
    const key = String(req.params.slug || '').trim().toLowerCase();
    const blog = await Blog.findOne({
      $or: [{ slug: key }, { id: req.params.slug }],
    }).lean();
    if (!blog) {
      return res.status(404).json({ success: false, message: 'Blog not found' });
    }
    return res.json({ success: true, blog });
  } catch (err) {
    console.error('[Blogs GET /:slug Error]', err?.message || err);
    return res.status(500).json({ success: false, message: 'Failed to load blog' });
  }
});

/**
 * POST /api/blogs
 * Admin-only endpoint to create & publish a new blog post in MongoDB.
 */
router.post('/', requireAdminAuth, async (req, res) => {
  try {
    const body = req.body || {};
    if (!body.title || !String(body.title).trim()) {
      return res.status(400).json({ success: false, message: 'Title is required' });
    }
    if (!body.excerpt || !String(body.excerpt).trim()) {
      return res.status(400).json({ success: false, message: 'Excerpt is required' });
    }

    let slug = normalizeSlug(body.slug, body.title);
    const existingSlug = await Blog.findOne({ slug }).lean();
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const id = body.id ? String(body.id) : `blog-${Date.now()}`;
    const blogDoc = await Blog.create({
      id,
      slug,
      title: String(body.title).trim(),
      excerpt: String(body.excerpt).trim(),
      category: body.category || 'Skill Exchange',
      categoryColor: body.categoryColor || '#4F46E5',
      coverImage: body.coverImage || '',
      author: {
        name: body.author?.name || 'Leteski Team',
        role: body.author?.role || 'Community Guide',
        avatar: body.author?.avatar || '',
      },
      publishedAt:
        body.publishedAt ||
        new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
      readTime: body.readTime || '5 min read',
      tags: Array.isArray(body.tags) ? body.tags.filter(Boolean) : ['Skill Swap', 'Guides'],
      featured: Boolean(body.featured),
      seoTitle: typeof body.seoTitle === 'string' && body.seoTitle.trim() ? body.seoTitle.trim() : undefined,
      seoDescription: typeof body.seoDescription === 'string' && body.seoDescription.trim() ? body.seoDescription.trim() : undefined,
      seoKeywords: typeof body.seoKeywords === 'string' && body.seoKeywords.trim() ? body.seoKeywords.trim() : undefined,
      seoSchema: typeof body.seoSchema === 'string' && body.seoSchema.trim() ? body.seoSchema.trim() : undefined,
      content: sanitizeContent(body.content),
    });

    syncSitemapFiles().catch((err) => console.warn('[Blogs POST / Sitemap Sync Error]', err?.message || err));
    return res.status(201).json({ success: true, blog: blogDoc });
  } catch (err) {
    console.error('[Blogs POST / Error]', err?.message || err);
    return res.status(500).json({ success: false, message: err?.message || 'Failed to publish blog' });
  }
});

/**
 * PUT /api/blogs/:id
 * Admin-only endpoint to update (or upsert) a blog post in MongoDB.
 */
router.put('/:id', requireAdminAuth, async (req, res) => {
  try {
    const targetId = String(req.params.id || '').trim();
    const body = req.body || {};
    if (!body.title || !String(body.title).trim()) {
      return res.status(400).json({ success: false, message: 'Title is required' });
    }
    if (!body.excerpt || !String(body.excerpt).trim()) {
      return res.status(400).json({ success: false, message: 'Excerpt is required' });
    }

    const slug = normalizeSlug(body.slug, body.title);
    const updateData = {
      id: targetId,
      slug,
      title: String(body.title).trim(),
      excerpt: String(body.excerpt).trim(),
      category: body.category || 'Skill Exchange',
      categoryColor: body.categoryColor || '#4F46E5',
      coverImage: body.coverImage || '',
      author: {
        name: body.author?.name || 'Leteski Team',
        role: body.author?.role || 'Community Guide',
        avatar: body.author?.avatar || '',
      },
      publishedAt:
        body.publishedAt ||
        new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
      readTime: body.readTime || '5 min read',
      tags: Array.isArray(body.tags) ? body.tags.filter(Boolean) : ['Skill Swap', 'Guides'],
      featured: Boolean(body.featured),
      seoTitle: typeof body.seoTitle === 'string' && body.seoTitle.trim() ? body.seoTitle.trim() : undefined,
      seoDescription: typeof body.seoDescription === 'string' && body.seoDescription.trim() ? body.seoDescription.trim() : undefined,
      seoKeywords: typeof body.seoKeywords === 'string' && body.seoKeywords.trim() ? body.seoKeywords.trim() : undefined,
      seoSchema: typeof body.seoSchema === 'string' && body.seoSchema.trim() ? body.seoSchema.trim() : undefined,
      content: sanitizeContent(body.content),
    };

    const updated = await Blog.findOneAndUpdate(
      { $or: [{ id: targetId }, { slug }] },
      { $set: updateData },
      { new: true, upsert: true }
    ).lean();

    syncSitemapFiles().catch((err) => console.warn('[Blogs PUT /:id Sitemap Sync Error]', err?.message || err));
    return res.json({ success: true, blog: updated });
  } catch (err) {
    console.error('[Blogs PUT /:id Error]', err?.message || err);
    return res.status(500).json({ success: false, message: err?.message || 'Failed to update blog' });
  }
});

/**
 * PATCH /api/blogs/:id/featured
 * Admin-only endpoint to toggle featured status.
 */
router.patch('/:id/featured', requireAdminAuth, async (req, res) => {
  try {
    const targetId = String(req.params.id || '').trim();
    const { featured, fallbackPost } = req.body || {};

    let blog = await Blog.findOne({ id: targetId });
    if (!blog && fallbackPost) {
      blog = await Blog.create({
        ...fallbackPost,
        id: targetId,
        slug: normalizeSlug(fallbackPost.slug, fallbackPost.title),
        featured: Boolean(featured),
        content: sanitizeContent(fallbackPost.content),
      });
      return res.json({ success: true, blog });
    }

    if (!blog) {
      return res.status(404).json({ success: false, message: 'Blog not found' });
    }

    blog.featured = typeof featured === 'boolean' ? featured : !blog.featured;
    await blog.save();
    syncSitemapFiles().catch((err) => console.warn('[Blogs PATCH /:id/featured Sitemap Sync Error]', err?.message || err));
    return res.json({ success: true, blog });
  } catch (err) {
    console.error('[Blogs PATCH /:id/featured Error]', err?.message || err);
    return res.status(500).json({ success: false, message: 'Failed to update featured status' });
  }
});

/**
 * DELETE /api/blogs/:id
 * Admin-only endpoint to delete a blog post from MongoDB.
 */
router.delete('/:id', requireAdminAuth, async (req, res) => {
  try {
    const targetId = String(req.params.id || '').trim();
    await Blog.deleteOne({ id: targetId });
    syncSitemapFiles().catch((err) => console.warn('[Blogs DELETE /:id Sitemap Sync Error]', err?.message || err));
    return res.json({ success: true });
  } catch (err) {
    console.error('[Blogs DELETE /:id Error]', err?.message || err);
    return res.status(500).json({ success: false, message: 'Failed to delete blog' });
  }
});

module.exports = router;
