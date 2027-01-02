const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
if (!process.env.JWT_SECRET || !String(process.env.JWT_SECRET).trim()) {
    console.error('[FATAL] JWT_SECRET environment variable is missing. Refusing to start.');
    process.exit(1);
}
let express = require('express')
let app = express()
let cors = require('cors')
let db = require('./models/db')
const skillRoutes = require('./controllers/skills');
const userRoutes = require('./controllers/user');
const resourceRoutes = require('./controllers/resource');
const swapsRoutes = require('./controllers/skillswap');
const reviewsRoutes = require('./controllers/reviews');
const authRoutes = require('./controllers/auth');
const adminRoutes = require('./controllers/admin');
const verificationsRoutes = require('./controllers/verifications');
const promotionsRoutes = require('./controllers/promotions');
const paymentRoutes = require('./controllers/payment');
const earningsRoutes = require('./controllers/earnings');
const classRoutes = require('./controllers/classes');
const courseRoutes = require('./controllers/courses');
const reportsRoutes = require('./controllers/reports');
const aiRoutes = require('./controllers/ai');
const blogRoutes = require('./controllers/blogs');
const communityRoutes = require('./controllers/community');
const { s3UploadServeMiddleware } = require('./utils/s3Storage');
const { requireAuth, optionalAuth } = require('./middleware/auth');
const { buildSitemapXml, buildBlogsSitemapXml } = require('./utils/sitemap');
const Review = require('./models/Review');
// let Users = require('./models/User')



// database connection
db()

// Ensure all upload directories exist
const uploadsBaseDir = path.resolve(__dirname, '../assets/uploads');
['avatars', 'certificates', 'classes', 'courses', 'attachments', 'verifications'].forEach(sub => {
    const dir = path.join(uploadsBaseDir, sub);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

// middlewares
app.use(express.json({
    limit: '50mb',
    verify: (req, res, buf) => {
        req.rawBody = buf.toString('utf8');
    },
}))
app.use(express.urlencoded({ limit: '50mb', extended: false }))
app.use(cors({
    origin: true, credentials: true
}))
app.use('/uploads/verifications', requireAuth);
app.use('/uploads/certificates', requireAuth);
app.use('/uploads/attachments', requireAuth);
app.use(express.static('./assets'))
app.use(express.static(path.join(__dirname, '../assets')))
app.use('/uploads', express.static(path.join(__dirname, '../assets/uploads')))
app.use('/uploads', express.static(path.join(__dirname, '../uploads')))
app.use('/uploads', express.static(path.join(__dirname, './uploads')))
app.use('/uploads', s3UploadServeMiddleware)







// routes
app.get('/', (req, res) => {
    res.json({ message: "Backend Working" })
})

app.post('/debug-log', (req, res) => {
    if (process.env.NODE_ENV === 'development') {
        console.log('[CLIENT DEBUG]', req.body?.message || '');
    }
    res.json({ ok: true });
})

// Default auth middleware: protect every API endpoint unless explicitly whitelisted as public
app.use(async (req, res, next) => {
    const p = req.path || '/';
    const m = (req.method || 'GET').toUpperCase();

    const isPublic =
        p.startsWith('/auth') ||
        p.startsWith('/api/auth') ||
        p === '/admin/login' ||
        p === '/admin/verify' ||
        p === '/api/admin/login' ||
        p === '/api/admin/verify' ||
        p === '/classes/webhook/100ms' ||
        p === '/api/classes/webhook/100ms' ||
        p === '/payments/cashfree-webhook' ||
        p === '/payments/webhook' ||
        p === '/verifications/linkedin/auth' ||
        p === '/verifications/linkedin/callback' ||
        (m === 'GET' && (
            p === '/sitemap.xml' ||
            p === '/api/sitemap.xml' ||
            p === '/blogs-sitemap.xml' ||
            p === '/api/blogs-sitemap.xml' ||
            p.startsWith('/payments/checkout') ||
            p.startsWith('/payments/subscription-return') ||
            p.startsWith('/payments/cashfree-return') ||
            p.startsWith('/payments/success') ||
            p.startsWith('/payments/failed') ||
            p.startsWith('/api/blogs') ||
            p === '/skills' ||
            p === '/skills/with-users' ||
            p === '/skills/categories' ||
            p === '/skills/categories/structure' ||
            p === '/api/skills' ||
            p === '/api/skills/with-users' ||
            p === '/api/skills/categories' ||
            p === '/api/skills/categories/structure' ||
            p === '/classes' ||
            p === '/api/classes' ||
            p === '/courses' ||
            p === '/api/courses' ||
            /^\/(api\/)?courses\/teacher\/[^/]+$/.test(p) ||
            (/^\/(api\/)?courses\/[^/]+$/.test(p) && !p.includes('/my-learning')) ||
            p === '/reviews' ||
            p === '/promotions/plans' ||
            p === '/promotions/active' ||
            p === '/api/promotions/plans' ||
            p === '/api/promotions/active' ||
            p.startsWith('/community') ||
            p.startsWith('/api/community') ||
            p === '/resources' ||
            p === '/ai/health' ||
            p === '/api/ai/health' ||
            (/^\/users\/[^/]+$/.test(p) && p !== '/users/account')
        )) ||
        (m === 'POST' && /^\/(api\/)?promotions\/[^/]+\/event$/.test(p));

    if (isPublic) {
        return optionalAuth(req, res, next);
    }
    return requireAuth(req, res, next);
});

app.use('/skills', skillRoutes);
app.use('/api/skills', skillRoutes);
app.use('/users', userRoutes);
app.use('/resources', resourceRoutes);
app.use('/swaps', swapsRoutes);
app.use('/reviews', reviewsRoutes);
app.use('/api/auth', authRoutes);
app.use('/auth', authRoutes);
app.use('/admin', adminRoutes);
app.use('/admin/users', adminRoutes);
app.use('/api/admin', adminRoutes);
app.use('/verifications', verificationsRoutes);
app.use('/api/verifications', verificationsRoutes);
app.use('/promotions', promotionsRoutes);
app.use('/api/promotions', promotionsRoutes);
console.log('[Routes] Aadhaar eKYC routes mounted at /verifications/aadhaar');
app.use('/payments', paymentRoutes);
app.use('/earnings', earningsRoutes);
app.use('/classes', classRoutes);
app.use('/api/classes', classRoutes);
app.use('/courses', courseRoutes);
app.use('/api/courses', courseRoutes);
app.use('/reports', reportsRoutes);
app.use('/ai', aiRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/blogs', blogRoutes);
app.use('/community', communityRoutes);
app.use('/api/community', communityRoutes);

app.get(['/sitemap.xml', '/api/sitemap.xml'], async (req, res) => {
    try {
        const xml = await buildSitemapXml();
        res.set('Content-Type', 'application/xml; charset=utf-8');
        res.set('Cache-Control', 'public, max-age=300');
        return res.send(xml);
    } catch (err) {
        console.error('[Sitemap GET Error]', err?.message || err);
        return res.status(500).type('text/plain').send('Failed to generate sitemap');
    }
});

app.get(['/blogs-sitemap.xml', '/api/blogs-sitemap.xml'], async (req, res) => {
    try {
        const xml = await buildBlogsSitemapXml();
        res.set('Content-Type', 'application/xml; charset=utf-8');
        res.set('Cache-Control', 'public, max-age=300');
        return res.send(xml);
    } catch (err) {
        console.error('[Blogs Sitemap GET Error]', err?.message || err);
        return res.status(500).type('text/plain').send('Failed to generate blogs sitemap');
    }
});

// app.get('/data', async (req, res) => {
//     await Review.updateMany({}, {
//         moderationStatus: 'pending',
//     })

//     res.json({ updated: true })
// })



const http = require('http');
const { initSocket } = require('./socket');

const server = http.createServer(app);
initSocket(server);

console.log("S3 Added");


// listening
server.listen(3201, "0.0.0.0", () => {
    console.log("[Socket.IO] Express & Socket.IO server running on http://localhost:3201");
});