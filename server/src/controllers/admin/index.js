const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const router = express.Router();

const User = require('../../models/User');
const Review = require('../../models/Review');
const Verification = require('../../models/VerificationRequest');
const PointTransaction = require('../../models/PointTransaction');
const PaymentOrder = require('../../models/PaymentOrder');
const GroupClass = require('../../models/GroupClass');
const ClassEnrollment = require('../../models/ClassEnrollment');
const SkillSwap = require('../../models/SkillSwap');
const Skill = require('../../models/Skill');
const ExploreSearchLog = require('../../models/ExploreSearchLog');
const {
    getHmsClient,
    extractS3ObjectKey,
    resolveFreshRecordingUrl,
    refreshExpiredRecordingsOnDocs,
    verifyRecordingUrlExists,
    renderRecordingUnavailableHtml,
} = require('../../utils/hmsRecordings');
const { emitToUser, broadcastEvent } = require('../../socket');

function getAdminJwtSecret() {
    const secret = process.env.ADMIN_JWT_SECRET || process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET environment variable is required');
    return secret;
}

function parseEnvList(val) {
    return String(val || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
}

function verifyAdminTokenFromReq(req) {
    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const queryToken = typeof req.query?.token === 'string' ? req.query.token.trim() : '';
    const headerToken = typeof req.headers['x-admin-token'] === 'string' ? req.headers['x-admin-token'].trim() : '';
    const token = bearerToken || headerToken || queryToken;
    if (!token) return null;
    try {
        const decoded = jwt.verify(token, getAdminJwtSecret());
        if (decoded && decoded.isAdmin === true && (decoded.role === 'superadmin' || decoded.role === 'blog_manager')) {
            return decoded;
        }
    } catch {
        return null;
    }
    return null;
}

function requireAdminAuth(req, res, next) {
    const admin = verifyAdminTokenFromReq(req);
    if (!admin) {
        return res.status(401).json({ message: 'Admin authentication required' });
    }
    req.admin = admin;
    return next();
}

/*
  POST /api/admin/login
  Server-side admin authentication (replaces hardcoded frontend credentials)
*/
router.post('/login', async (req, res) => {
    try {
        const normalizedEmail = String(req.body?.email || '').trim().toLowerCase();
        const cleanPassword = String(req.body?.password || '').trim();

        if (!normalizedEmail || !cleanPassword) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        const superEmails = parseEnvList(process.env.ADMIN_EMAILS).map((e) => e.toLowerCase());
        const superPassword = (process.env.ADMIN_PASSWORD || '').trim();
        const blogEmails = parseEnvList(process.env.BLOG_MANAGER_EMAILS).map((e) => e.toLowerCase());
        const blogPasswords = parseEnvList(process.env.BLOG_MANAGER_PASSWORDS);

        let matchedRole = null;

        if (superPassword && superEmails.includes(normalizedEmail) && cleanPassword === superPassword) {
            matchedRole = 'superadmin';
        } else if (blogPasswords.length > 0 && blogEmails.includes(normalizedEmail) && blogPasswords.includes(cleanPassword)) {
            matchedRole = 'blog_manager';
        } else {
            // Also allow MongoDB User accounts with role: 'admin'
            const adminUser = await User.findOne({ email: normalizedEmail, role: 'admin' }).select('passwordHash role');
            if (adminUser && adminUser.passwordHash) {
                const ok = await bcrypt.compare(cleanPassword, adminUser.passwordHash);
                if (ok) matchedRole = 'superadmin';
            }
        }

        if (!matchedRole) {
            return res.status(401).json({ message: 'Invalid admin credentials' });
        }

        const token = jwt.sign(
            { isAdmin: true, role: matchedRole, email: normalizedEmail },
            getAdminJwtSecret(),
            { expiresIn: '7d' }
        );

        return res.json({ token, role: matchedRole, email: normalizedEmail });
    } catch (error) {
        console.error('[POST /admin/login Error]', error);
        return res.status(500).json({ message: 'Admin login failed' });
    }
});

/*
  GET /api/admin/verify
  Verify active admin JWT token
*/
router.get('/verify', (req, res) => {
    const admin = verifyAdminTokenFromReq(req);
    if (!admin) {
        return res.status(401).json({ valid: false, message: 'Invalid or expired admin token' });
    }
    return res.json({ valid: true, role: admin.role, email: admin.email });
});

// Enforce server-side admin authentication on all remaining admin routes
const { requireAdminAuth: requireCentralAdminAuth } = require('../../middleware/auth');
router.use(requireCentralAdminAuth);

/*
  PATCH /api/admin/users/:userId/ban
*/
router.patch('/:userId/ban', async (req, res) => {
    try {
        const { userId } = req.params;
        const { reason } = req.body;

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid user ID' });
        }

        if (!reason) {
            return res.status(400).json({ message: 'Ban reason is required' });
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            {
                banStatus: 'banned',
                banReason: reason,
                bannedAt: new Date(),
                suspendedUntil: null,
                daysSuspended: null,
            },
            { new: true }
        );

        if (!updatedUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Real-time broadcast to all clients and target user
        broadcastEvent('user_updated', updatedUser);
        emitToUser(userId, 'user_banned', { userId, banStatus: 'banned', reason, user: updatedUser });
        emitToUser(userId, 'user_updated', updatedUser);

        res.json({
            message: 'User permanently banned successfully',
            user: updatedUser,
        });
    } catch (error) {
        console.error('[Ban User Error]', error);
        res.status(500).json({ message: 'Server error banning user' });
    }
});


/*
  PATCH /api/admin/users/:userId/unban
*/
router.patch('/:userId/unban', async (req, res) => {
    try {
        const { userId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid user ID' });
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            {
                banStatus: 'active',
                banReason: null,
                bannedAt: null,
                suspendedUntil: null,
                daysSuspended: null,
            },
            { new: true }
        );

        if (!updatedUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Real-time broadcast to all clients and target user
        broadcastEvent('user_updated', updatedUser);
        emitToUser(userId, 'user_unbanned', { userId, banStatus: 'active', user: updatedUser });
        emitToUser(userId, 'user_updated', updatedUser);

        res.json({
            message: 'User unbanned successfully',
            user: updatedUser,
        });
    } catch (error) {
        console.error('[Unban User Error]', error);
        res.status(500).json({ message: 'Server error unbanning user' });
    }
});


/*
  PATCH /api/admin/users/:userId/suspend
*/
router.patch('/:userId/suspend', async (req, res) => {
    try {
        const { userId } = req.params;
        const { reason, days = 7 } = req.body;

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid user ID' });
        }

        if (!reason) {
            return res.status(400).json({ message: 'Suspension reason required' });
        }

        const numDays = Math.max(1, parseInt(days, 10) || 7);
        const suspendedUntil = new Date(Date.now() + numDays * 24 * 60 * 60 * 1000);

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            {
                banStatus: 'suspended',
                banReason: reason,
                bannedAt: new Date(),
                suspendedUntil,
                daysSuspended: numDays,
            },
            { new: true }
        );

        if (!updatedUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Real-time broadcast to all clients and target user
        broadcastEvent('user_updated', updatedUser);
        emitToUser(userId, 'user_suspended', {
            userId,
            banStatus: 'suspended',
            reason,
            suspendedUntil,
            daysSuspended: numDays,
            user: updatedUser,
        });
        emitToUser(userId, 'user_updated', updatedUser);

        res.json({
            message: `User suspended for ${numDays} day(s) successfully`,
            user: updatedUser,
        });
    } catch (error) {
        console.error('[Suspend User Error]', error);
        res.status(500).json({ message: 'Server error suspending user' });
    }
});

/*
  PATCH /api/admin/users/:userId/credits
*/
router.patch('/:userId/credits', async (req, res) => {
    try {
        const { userId } = req.params;
        const { credits } = req.body;

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid user ID' });
        }

        if (typeof credits !== 'number') {
            return res.status(400).json({ message: 'Credits must be a number' });
        }

        const existingUser = await User.findById(userId);
        const oldCredits = existingUser?.credits || 0;
        const delta = credits - oldCredits;

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { credits },
            { new: true }
        );

        if (!updatedUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Record point transaction
        if (delta !== 0) {
            try {
                const txn = await PointTransaction.create({
                    userId,
                    amount: Math.abs(delta),
                    type: delta > 0 ? 'earned' : 'redeemed',
                    source: 'admin_adjustment',
                    description: `Admin balance adjustment (${delta > 0 ? '+' : ''}${delta} credits)`,
                });
                broadcastEvent('transaction_created', txn);
            } catch (txErr) {
                console.warn('[Admin Update Credits Txn Error]', txErr);
            }
        }

        // Real-time broadcast
        broadcastEvent('user_updated', updatedUser);
        emitToUser(userId, 'credits_updated', { userId, credits, newBalance: credits, delta });
        emitToUser(userId, 'user_updated', updatedUser);

        res.json({
            message: 'Credits updated successfully',
            user: updatedUser,
        });
    } catch (error) {
        console.error('[Update Credits Error]', error);
        res.status(500).json({ message: 'Server error updating credits' });
    }
});



// GET all reviews (Admin)
router.get('/reviews', async (req, res) => {
    try {
        const reviews = await Review.find()
            .populate('reviewerId', 'name username avatarUrl')
            .populate('revieweeId', 'name username avatarUrl')
            .sort({ createdAt: -1 });

        const formatted = reviews.map(r => ({
            id: r._id,
            reviewerId: r.reviewerId?._id,
            reviewerName: r.reviewerId?.name,
            reviewerUsername: r.reviewerId?.username || '',
            reviewerAvatar: r.reviewerId?.avatarUrl,

            revieweeId: r.revieweeId?._id,
            revieweeName: r.revieweeId?.name,
            revieweeUsername: r.revieweeId?.username || '',
            revieweeAvatar: r.revieweeId?.avatarUrl,

            rating: r.rating,
            comment: r.comment,
            createdAt: r.createdAt,

            flaggedAt: r.flaggedAt,
            flagReason: r.flagReason,
            flagReporterId: r.flagReporterId,

            moderationStatus: r.moderationStatus, // you can later store this in DB
        }));

        res.json({ reviews: formatted });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Failed to fetch reviews' });
    }
});

// ✅ Approve Review
router.patch('/reviews/:id/approve', async (req, res) => {
    try {
        const { id } = req.params;
        const { note } = req.body;

        const review = await Review.findByIdAndUpdate(
            id,
            {
                moderationStatus: 'approved',
                moderatedAt: new Date(),
                moderationNote: note || null,
            },
            { new: true }
        );

        if (!review) {
            return res.status(404).json({ message: 'Review not found' });
        }

        // Real-time broadcast
        broadcastEvent('review_updated', review);
        broadcastEvent('review_moderated', review);
        if (review.revieweeId) {
            emitToUser(review.revieweeId, 'review_updated', review);
        }

        res.json({ review });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Failed to approve review' });
    }
});


// ✅ Reject Review
router.patch('/reviews/:id/reject', async (req, res) => {
    try {
        const { id } = req.params;
        const { note } = req.body;

        const review = await Review.findByIdAndUpdate(
            id,
            {
                moderationStatus: 'rejected',
                moderatedAt: new Date(),
                moderationNote: note,
            },
            { new: true }
        );

        if (!review) {
            return res.status(404).json({ message: 'Review not found' });
        }

        // Real-time broadcast
        broadcastEvent('review_updated', review);
        broadcastEvent('review_moderated', review);
        if (review.revieweeId) {
            emitToUser(review.revieweeId, 'review_updated', review);
        }

        res.json({ review });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Failed to reject review' });
    }
});

// verifications

router.get('/verifications', async (req, res) => {
    try {
        const verifications = await Verification.find()
            .populate('userId', 'name avatarUrl email')
            .sort({ createdAt: -1 });

        res.json({ verifications });

    } catch (error) {
        console.error('Fetch verifications error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});


// ✅ Approve Verification
router.patch('/verifications/:id/approve', async (req, res) => {
    try {
        const verification = await Verification.findByIdAndUpdate(
            req.params.id,
            { status: 'verified' },
            { new: true }
        ).populate('userId', 'name avatarUrl email');

        if (!verification) {
            return res.status(404).json({ message: 'Not found' });
        }

        const targetUserId = verification.userId?._id ? verification.userId._id.toString() : (verification.userId ? String(verification.userId) : null);
        if (targetUserId) {
            const updatePayload = { isVerified: true };
            if (verification.type === 'identity') updatePayload.isIdentityVerified = true;
            if (verification.type === 'email') updatePayload.isEmailVerified = true;
            if (verification.type === 'phone') updatePayload.isPhoneVerified = true;
            if (verification.type === 'linkedin') updatePayload.isLinkedInVerified = true;
            const updatedUser = await User.findByIdAndUpdate(targetUserId, updatePayload, { new: true });
            if (updatedUser) {
                broadcastEvent('user_updated', updatedUser);
                emitToUser(targetUserId, 'user_updated', updatedUser);
                emitToUser(targetUserId, 'user_verified', { userId: targetUserId, isVerified: true, verification });
            }
            emitToUser(targetUserId, 'verification_approved', verification);
        }
        broadcastEvent('verification_updated', verification);

        res.json({ verification });

    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});


// ✅ Reject Verification
router.patch('/verifications/:id/reject', async (req, res) => {
    try {
        const verification = await Verification.findByIdAndUpdate(
            req.params.id,
            { status: 'rejected' },
            { new: true }
        ).populate('userId', 'name avatarUrl email');

        if (!verification) {
            return res.status(404).json({ message: 'Not found' });
        }

        const targetUserId = verification.userId?._id ? verification.userId._id.toString() : (verification.userId ? String(verification.userId) : null);
        if (targetUserId) {
            emitToUser(targetUserId, 'verification_rejected', verification);
        }
        broadcastEvent('verification_updated', verification);

        res.json({ verification });

    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

/**
 * GET /api/admin/transactions or /api/admin/users/transactions
 * Retrieve all user point and monetary transactions with user details, type, source, amount/quantity
 */
const getAdminTransactions = async (req, res) => {
    try {
        const { type, source, userId, search, limit = 200 } = req.query;

        const query = {};
        if (type && type !== 'all') {
            query.type = type;
        }
        if (source && source !== 'all') {
            query.source = source;
        }
        if (userId && mongoose.Types.ObjectId.isValid(userId)) {
            query.userId = userId;
        }

        const pointTxns = await PointTransaction.find(query)
            .populate('userId', 'name email username avatarUrl credits premiumTier phone')
            .sort({ createdAt: -1, timestamp: -1 })
            .limit(parseInt(limit, 10) || 200)
            .lean();

        // Also fetch real money payment orders
        const paymentOrders = await PaymentOrder.find(userId && mongoose.Types.ObjectId.isValid(userId) ? { userId } : {})
            .populate('userId', 'name email username avatarUrl credits premiumTier phone')
            .sort({ createdAt: -1 })
            .limit(100)
            .lean();

        const formattedPointTxns = pointTxns.map((tx) => {
            const rawAmount = typeof tx.amount === 'number' ? tx.amount : 0;
            const resolvedType = tx.type === 'earned' ? 'earned' : 'redeemed';
            return {
                id: tx._id ? tx._id.toString() : String(Date.now()),
                _id: tx._id ? tx._id.toString() : String(Date.now()),
                userId: tx.userId?._id ? tx.userId._id.toString() : (tx.userId ? String(tx.userId) : ''),
                userName: tx.userId?.name || 'Community Member',
                userEmail: tx.userId?.email || '',
                userUsername: tx.userId?.username || '',
                userAvatar: tx.userId?.avatarUrl || '',
                userCredits: tx.userId?.credits ?? 0,
                userTier: tx.userId?.premiumTier || 'free',
                amount: rawAmount,
                quantity: Math.abs(rawAmount),
                type: resolvedType, // 'earned' | 'redeemed'
                source: tx.source || 'swap_completed',
                description: tx.description || `${resolvedType === 'earned' ? 'Earned' : 'Redeemed'} ${Math.abs(rawAmount)} credits`,
                swapId: tx.swapId || null,
                currency: 'credits',
                isMoneyPayment: false,
                timestamp: tx.timestamp || tx.createdAt || new Date().toISOString(),
                createdAt: tx.createdAt ? tx.createdAt.toISOString() : (tx.timestamp ? new Date(tx.timestamp).toISOString() : new Date().toISOString()),
            };
        });

        const formattedPaymentOrders = paymentOrders.map((order) => ({
            id: order._id ? order._id.toString() : String(order.orderId),
            _id: order._id ? order._id.toString() : String(order.orderId),
            userId: order.userId?._id ? order.userId._id.toString() : (order.userId ? String(order.userId) : ''),
            userName: order.userId?.name || 'Community Member',
            userEmail: order.userId?.email || '',
            userUsername: order.userId?.username || '',
            userAvatar: order.userId?.avatarUrl || '',
            userCredits: order.userId?.credits ?? 0,
            userTier: order.userId?.premiumTier || 'free',
            amount: order.amount || 0,
            quantity: order.amount || 0,
            type: order.status === 'PAID' ? 'earned' : 'pending',
            source: order.purchaseType === 'premium' ? 'monthly_subscription' : 'top_up',
            description: order.purchaseType === 'premium'
                ? `Premium Membership Purchase (${order.tier || 'Pro'} Tier - ₹${order.amount})`
                : `Credit Pack Purchase (${order.packageId || 'Credits'} - ₹${order.amount})`,
            paymentOrderId: order.orderId,
            paymentStatus: order.status,
            currency: order.currency || 'INR',
            isMoneyPayment: true,
            timestamp: order.createdAt || new Date().toISOString(),
            createdAt: order.createdAt ? order.createdAt.toISOString() : new Date().toISOString(),
        }));

        let allTransactions = [...formattedPointTxns, ...formattedPaymentOrders].sort((a, b) => {
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });

        // Filter by search term if provided
        if (search && search.trim().length > 0) {
            const s = search.trim().toLowerCase();
            allTransactions = allTransactions.filter((tx) =>
                tx.userName?.toLowerCase().includes(s) ||
                tx.userEmail?.toLowerCase().includes(s) ||
                tx.userUsername?.toLowerCase().includes(s) ||
                tx.description?.toLowerCase().includes(s) ||
                tx.source?.toLowerCase().includes(s) ||
                tx.id?.toLowerCase().includes(s)
            );
        }

        const totalCreditsEarned = formattedPointTxns.filter((t) => t.type === 'earned').reduce((acc, cur) => acc + (cur.amount || 0), 0);
        const totalCreditsRedeemed = formattedPointTxns.filter((t) => t.type === 'redeemed').reduce((acc, cur) => acc + Math.abs(cur.amount || 0), 0);
        const totalMoneyVolume = formattedPaymentOrders.filter((o) => o.paymentStatus === 'PAID').reduce((acc, cur) => acc + (cur.amount || 0), 0);

        res.json({
            success: true,
            transactions: allTransactions,
            stats: {
                totalTransactions: allTransactions.length,
                totalCreditsEarned,
                totalCreditsRedeemed,
                totalMoneyVolume,
                pointTransactionsCount: formattedPointTxns.length,
                paymentOrdersCount: formattedPaymentOrders.length,
            },
        });
    } catch (error) {
        console.error('[Admin Transactions Error]', error);
        res.status(500).json({ message: 'Failed to fetch transactions', error: error.message });
    }
};

router.get('/transactions', getAdminTransactions);
router.get('/users/transactions', getAdminTransactions);

/**
 * Helper to build a safe user summary object for admin recordings responses
 */
const formatRecordingUser = (userDoc) => {
    if (!userDoc || typeof userDoc !== 'object') {
        return {
            id: userDoc ? String(userDoc) : '',
            name: 'Unknown User',
            email: '',
            username: '',
            phone: '',
            avatarUrl: '',
        };
    }
    return {
        id: userDoc._id ? userDoc._id.toString() : String(userDoc.id || ''),
        name: userDoc.name || 'Community Member',
        email: userDoc.email || '',
        username: userDoc.username || '',
        phone: userDoc.phone || '',
        avatarUrl: userDoc.avatarUrl || '',
    };
};

/**
 * GET /api/admin/recordings
 * Retrieve all 100ms call recording links from Group Classes and Skill Swaps with full metadata
 */
const getAdminRecordings = async (req, res) => {
    try {
        const { sourceType = 'all', search = '' } = req.query;

        const [recordedClasses, recordedSwaps] = await Promise.all([
            sourceType === 'swap'
                ? Promise.resolve([])
                : GroupClass.find({ 'recordings.0': { $exists: true } })
                    .populate('teacherId', 'name email username phone avatarUrl')
                    .sort({ updatedAt: -1 })
                    .lean(),
            sourceType === 'class'
                ? Promise.resolve([])
                : SkillSwap.find({ 'recordings.0': { $exists: true } })
                    .populate('requesterId', 'name email username phone avatarUrl')
                    .populate('recipientId', 'name email username phone avatarUrl')
                    .populate('requesterSkillId', 'title category')
                    .populate('recipientSkillId', 'title category')
                    .sort({ updatedAt: -1 })
                    .lean(),
        ]);

        // Auto-refresh any expired S3 pre-signed URLs before returning to Admin Panel
        await Promise.all([
            refreshExpiredRecordingsOnDocs(recordedClasses, GroupClass),
            refreshExpiredRecordingsOnDocs(recordedSwaps, SkillSwap),
        ]);

        // Load enrollments for all recorded classes so admin sees enrolled student details
        const classIds = recordedClasses.map((c) => c._id);
        const enrollmentsByClass = {};
        if (classIds.length > 0) {
            const enrollments = await ClassEnrollment.find({
                classId: { $in: classIds },
                status: { $ne: 'cancelled' },
            })
                .populate('studentId', 'name email username phone avatarUrl')
                .lean();

            for (const enr of enrollments) {
                const cId = enr.classId ? enr.classId.toString() : '';
                if (!cId) continue;
                if (!enrollmentsByClass[cId]) enrollmentsByClass[cId] = [];
                enrollmentsByClass[cId].push({
                    ...formatRecordingUser(enr.studentId),
                    enrollmentStatus: enr.status,
                    enrolledAt: enr.enrolledAt,
                });
            }
        }

        const recordingItems = [];

        for (const cls of recordedClasses) {
            const classId = cls._id.toString();
            const teacher = formatRecordingUser(cls.teacherId);
            const students = enrollmentsByClass[classId] || [];
            const recs = Array.isArray(cls.recordings) ? cls.recordings : [];

            recs.forEach((rec, idx) => {
                if (!rec || !rec.url) return;
                const recordedAt = rec.recordedAt
                    ? new Date(rec.recordedAt).toISOString()
                    : (cls.updatedAt ? new Date(cls.updatedAt).toISOString() : new Date().toISOString());

                recordingItems.push({
                    id: `class-${classId}-${rec._id ? rec._id.toString() : idx}`,
                    sourceType: 'class',
                    parentId: classId,
                    rawIndex: idx,
                    recordingIndex: idx + 1,
                    totalSessionRecordings: recs.length,
                    recordingUrl: rec.url,
                    recordedAt,
                    duration: typeof rec.duration === 'number' ? rec.duration : 0,
                    hmsRoomId: cls.hmsRoomId || '',
                    status: cls.status || 'open',
                    title: cls.title || 'Untitled Class',
                    category: cls.category || '',
                    subCategory: cls.subCategory || '',
                    level: cls.level || '',
                    sessionType: cls.sessionType || 'single',
                    billingCycle: cls.billingCycle || 'one_time',
                    seatPriceCredits: cls.seatPriceCredits ?? 0,
                    startISO: cls.startISO || '',
                    endISO: cls.endISO || '',
                    startedAt: cls.startedAt || '',
                    teacher,
                    students,
                    enrolledCount: students.length,
                    maxCapacity: cls.maxCapacity ?? 0,
                });
            });
        }

        for (const swap of recordedSwaps) {
            const swapId = swap._id.toString();
            const requester = formatRecordingUser(swap.requesterId);
            const recipient = formatRecordingUser(swap.recipientId);
            const reqSkillTitle = swap.requesterSkillId?.title || '';
            const reqSkillCategory = swap.requesterSkillId?.category || '';
            const recSkillTitle = swap.recipientSkillId?.title || '';
            const recSkillCategory = swap.recipientSkillId?.category || '';
            const recs = Array.isArray(swap.recordings) ? swap.recordings : [];

            recs.forEach((rec, idx) => {
                if (!rec || !rec.url) return;
                const recordedAt = rec.recordedAt
                    ? new Date(rec.recordedAt).toISOString()
                    : (swap.updatedAt ? new Date(swap.updatedAt).toISOString() : new Date().toISOString());

                const summaryTitle = recSkillTitle && reqSkillTitle
                    ? `${reqSkillTitle} <-> ${recSkillTitle}`
                    : (recSkillTitle || reqSkillTitle || '1-on-1 Skill Swap Call');

                recordingItems.push({
                    id: `swap-${swapId}-${rec._id ? rec._id.toString() : idx}`,
                    sourceType: 'swap',
                    parentId: swapId,
                    rawIndex: idx,
                    recordingIndex: idx + 1,
                    totalSessionRecordings: recs.length,
                    recordingUrl: rec.url,
                    recordedAt,
                    duration: typeof rec.duration === 'number' ? rec.duration : 0,
                    hmsRoomId: swap.hmsRoomId || '',
                    status: swap.status || 'scheduled',
                    title: summaryTitle,
                    swapType: swap.swapType || 'swap',
                    locationPreference: swap.locationPreference || 'Virtual Video Call',
                    requester,
                    recipient,
                    requesterSkillTitle: reqSkillTitle,
                    requesterSkillCategory: reqSkillCategory,
                    recipientSkillTitle: recSkillTitle,
                    recipientSkillCategory: recSkillCategory,
                    createdAt: swap.createdAt ? new Date(swap.createdAt).toISOString() : '',
                });
            });
        }

        recordingItems.sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());

        let filteredItems = recordingItems;
        const q = String(search || '').trim().toLowerCase();
        if (q.length > 0) {
            filteredItems = recordingItems.filter((item) => {
                const haystack = [
                    item.title,
                    item.category,
                    item.hmsRoomId,
                    item.parentId,
                    item.recordingUrl,
                    item.teacher?.name,
                    item.teacher?.email,
                    item.teacher?.username,
                    item.requester?.name,
                    item.requester?.email,
                    item.requester?.username,
                    item.recipient?.name,
                    item.recipient?.email,
                    item.recipient?.username,
                    item.requesterSkillTitle,
                    item.recipientSkillTitle,
                    ...(item.students || []).flatMap((s) => [s.name, s.email, s.username]),
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();
                return haystack.includes(q);
            });
        }

        const classRecordingsCount = filteredItems.filter((r) => r.sourceType === 'class').length;
        const swapRecordingsCount = filteredItems.filter((r) => r.sourceType === 'swap').length;
        const totalDurationSeconds = filteredItems.reduce((acc, r) => acc + (r.duration || 0), 0);

        res.json({
            success: true,
            recordings: filteredItems,
            stats: {
                totalRecordings: filteredItems.length,
                classRecordingsCount,
                swapRecordingsCount,
                totalDurationSeconds,
                uniqueClassesCount: new Set(filteredItems.filter((r) => r.sourceType === 'class').map((r) => r.parentId)).size,
                uniqueSwapsCount: new Set(filteredItems.filter((r) => r.sourceType === 'swap').map((r) => r.parentId)).size,
            },
        });
    } catch (error) {
        console.error('[Admin Recordings Error]', error);
        res.status(500).json({ message: 'Failed to fetch call recordings', error: error.message });
    }
};

router.get('/recordings', requireAdminAuth, getAdminRecordings);
router.get('/users/recordings', requireAdminAuth, getAdminRecordings);

/**
 * POST /api/admin/recordings/sync
 * Optional on-demand sync from 100ms Recording Assets API for rooms that have hmsRoomId
 */
const syncAdminRecordings = async (req, res) => {
    try {
        if (!process.env.HMS_ACCESS_KEY || !process.env.HMS_SECRET) {
            return res.status(400).json({ message: '100ms credentials are not configured on the server' });
        }

        const HMS = require('@100mslive/server-sdk');
        const hms = new HMS.SDK(process.env.HMS_ACCESS_KEY, process.env.HMS_SECRET);

        const [classesWithRoom, swapsWithRoom] = await Promise.all([
            GroupClass.find({ hmsRoomId: { $exists: true, $ne: '' } }).sort({ updatedAt: -1 }).limit(100),
            SkillSwap.find({ hmsRoomId: { $exists: true, $ne: '' } }).sort({ updatedAt: -1 }).limit(100),
        ]);

        let syncedCount = 0;

        const syncDocFrom100ms = async (doc) => {
            if (!doc.hmsRoomId) return 0;
            let addedForDoc = 0;
            try {
                const assets = [];
                for await (const asset of hms.recordingAssets.list({ room_id: doc.hmsRoomId })) {
                    assets.push(asset);
                }

                if (!Array.isArray(doc.recordings)) doc.recordings = [];

                for (const asset of assets) {
                    if (asset.status !== 'completed' || asset.type === 'chat') continue;

                    let assetUrl = asset.url || asset.presigned_url || '';
                    if (!assetUrl && asset.id) {
                        try {
                            const presigned = await hms.recordingAssets.generatePreSignedURL(asset.id);
                            assetUrl = presigned?.url || '';
                        } catch (urlErr) {
                            console.warn(`[Admin Sync] Failed presigned URL for asset ${asset.id}:`, urlErr.message);
                        }
                    }

                    if (!assetUrl) continue;

                    const assetKey = extractS3ObjectKey(assetUrl || asset.path || '');
                    const existingRec = doc.recordings.find((r) => {
                        if (asset.id && r.assetId && r.assetId === asset.id) return true;
                        const rKey = extractS3ObjectKey(r.url);
                        if (assetKey && rKey && (assetKey === rKey || assetKey.endsWith(rKey) || rKey.endsWith(assetKey))) return true;
                        return r.url === assetUrl;
                    });
                    if (existingRec) {
                        if (existingRec.url !== assetUrl || (asset.id && !existingRec.assetId)) {
                            existingRec.url = assetUrl;
                            if (asset.id) existingRec.assetId = asset.id;
                            addedForDoc += 1;
                        }
                    } else {
                        doc.recordings.push({
                            url: assetUrl,
                            ...(asset.id ? { assetId: asset.id } : {}),
                            recordedAt: asset.created_at ? new Date(asset.created_at) : new Date(),
                            duration: asset.duration || 0,
                        });
                        addedForDoc += 1;
                    }
                }

                if (addedForDoc > 0) {
                    await doc.save();
                }
            } catch (roomErr) {
                console.warn(`[Admin Sync] Room ${doc.hmsRoomId} sync error:`, roomErr.message);
            }
            return addedForDoc;
        };

        for (const cls of classesWithRoom) {
            syncedCount += await syncDocFrom100ms(cls);
        }
        for (const swap of swapsWithRoom) {
            syncedCount += await syncDocFrom100ms(swap);
        }

        res.json({
            success: true,
            syncedCount,
            message: syncedCount > 0
                ? `Synced ${syncedCount} new recording${syncedCount === 1 ? '' : 's'} from 100ms`
                : 'All 100ms recordings are already up to date',
        });
    } catch (error) {
        console.error('[Admin Sync Recordings Error]', error);
        res.status(500).json({ message: 'Failed to sync recordings from 100ms', error: error.message });
    }
};

router.post('/recordings/sync', requireAdminAuth, syncAdminRecordings);
router.post('/users/recordings/sync', requireAdminAuth, syncAdminRecordings);

/**
 * GET /api/admin/recordings/watch/:sourceType/:parentId/:index
 * Always generates a fresh 100ms pre-signed URL when expired (or on demand) and redirects cleanly
 */
const watchAdminRecording = async (req, res) => {
    try {
        const { sourceType, parentId, index } = req.params;
        const recIndex = parseInt(index, 10);

        if (!mongoose.Types.ObjectId.isValid(parentId) || isNaN(recIndex) || recIndex < 0) {
            return res.status(400).json({ message: 'Invalid recording reference' });
        }

        const Model = sourceType === 'class' ? GroupClass : (sourceType === 'swap' ? SkillSwap : null);
        if (!Model) {
            return res.status(400).json({ message: 'Invalid sourceType (must be class or swap)' });
        }

        const doc = await Model.findById(parentId);
        if (!doc || !Array.isArray(doc.recordings) || !doc.recordings[recIndex]) {
            return res.status(404).json({ message: 'Recording not found' });
        }

        const rec = doc.recordings[recIndex];
        const result = await resolveFreshRecordingUrl(doc.hmsRoomId, rec, {
            force: true,
            presignDuration: 86400,
        });

        if (result.refreshed && result.url) {
            rec.url = result.url;
            if (result.assetId) rec.assetId = result.assetId;
            await doc.save().catch(() => { });
        }

        const finalUrl = result.url || rec.url;
        const probe = await verifyRecordingUrlExists(finalUrl);
        if (!probe.exists) {
            return res.status(404).send(
                renderRecordingUnavailableHtml({
                    title: doc.title || `${sourceType === 'class' ? 'Group Class' : 'Skill Swap'} Recording`,
                    recordedAt: rec.recordedAt,
                    hmsRoomId: doc.hmsRoomId,
                    keyHint: extractS3ObjectKey(finalUrl),
                    status: probe.status,
                })
            );
        }

        return res.redirect(302, finalUrl);
    } catch (error) {
        console.error('[Admin Watch Recording Error]', error);
        return res.status(500).json({ message: 'Failed to open recording' });
    }
};

router.get('/recordings/watch/:sourceType/:parentId/:index', requireAdminAuth, watchAdminRecording);
router.get('/users/recordings/watch/:sourceType/:parentId/:index', requireAdminAuth, watchAdminRecording);

/*
  POST /api/admin/search-logs
  Log an Explore page search query with user & filter context
*/
router.post('/search-logs', async (req, res) => {
    try {
        const {
            userId,
            userName,
            userEmail,
            query,
            activeTab,
            category,
            subcategory,
            level,
            minRating,
            sortBy,
            resultsCount,
            platform,
        } = req.body || {};

        const trimmedQuery = typeof query === 'string' ? query.trim().slice(0, 200) : '';
        if (trimmedQuery.length < 2) {
            return res.status(200).json({ ok: true, skipped: true });
        }

        const normalizedQuery = trimmedQuery.toLowerCase();
        const validUserId = userId && mongoose.Types.ObjectId.isValid(String(userId)) ? String(userId) : null;
        const safeTab = ['teachers', 'learners', 'both'].includes(activeTab) ? activeTab : 'teachers';
        const safeCategory = typeof category === 'string' && category.trim() ? category.trim() : 'All';
        const safeSubcategory = typeof subcategory === 'string' && subcategory.trim() ? subcategory.trim() : 'All';
        const safeResults = Number.isFinite(Number(resultsCount)) ? Math.max(0, Number(resultsCount)) : 0;

        // Deduplicate rapid identical searches within 15 seconds
        const recentCutoff = new Date(Date.now() - 15000);
        const existingRecent = await ExploreSearchLog.findOne({
            userId: validUserId,
            normalizedQuery,
            activeTab: safeTab,
            category: safeCategory,
            subcategory: safeSubcategory,
            createdAt: { $gte: recentCutoff },
        });

        if (existingRecent) {
            existingRecent.resultsCount = safeResults;
            await existingRecent.save();
            return res.status(200).json({ ok: true, id: existingRecent._id, deduplicated: true });
        }

        const log = await ExploreSearchLog.create({
            userId: validUserId,
            userName: typeof userName === 'string' && userName.trim() ? userName.trim() : 'Guest',
            userEmail: typeof userEmail === 'string' ? userEmail.trim() : '',
            query: trimmedQuery,
            normalizedQuery,
            activeTab: safeTab,
            category: safeCategory,
            subcategory: safeSubcategory,
            level: typeof level === 'string' && level.trim() ? level.trim() : 'Any',
            minRating: Number(minRating) || 0,
            sortBy: typeof sortBy === 'string' && sortBy.trim() ? sortBy.trim() : 'Newest',
            resultsCount: safeResults,
            platform: typeof platform === 'string' && platform.trim() ? platform.trim() : 'unknown',
        });

        return res.status(201).json({ ok: true, id: log._id });
    } catch (error) {
        console.error('[POST /admin/search-logs Error]', error);
        return res.status(500).json({ message: 'Failed to log search' });
    }
});

/*
  GET /api/admin/search-logs
  Fetch Explore search logs with populated user details & summary stats
*/
router.get('/search-logs', async (req, res) => {
    try {
        const { q = '', tab = 'all', limit = '150' } = req.query;
        const parsedLimit = Math.min(400, Math.max(10, parseInt(String(limit), 10) || 150));

        const filter = {};
        if (['teachers', 'learners', 'both'].includes(String(tab))) {
            filter.activeTab = String(tab);
        }

        const qTrim = typeof q === 'string' ? q.trim() : '';
        if (qTrim) {
            const safeRegex = new RegExp(qTrim.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
            filter.$or = [
                { query: safeRegex },
                { userName: safeRegex },
                { userEmail: safeRegex },
                { category: safeRegex },
                { subcategory: safeRegex },
            ];
        }

        const [logs, totalSearches, zeroResultSearches, distinctUsers, topQueriesRaw] = await Promise.all([
            ExploreSearchLog.find(filter)
                .sort({ createdAt: -1 })
                .limit(parsedLimit)
                .populate('userId', 'name email username avatarUrl location role'),
            ExploreSearchLog.countDocuments(),
            ExploreSearchLog.countDocuments({ resultsCount: 0 }),
            ExploreSearchLog.distinct('userId', { userId: { $ne: null } }),
            ExploreSearchLog.aggregate([
                {
                    $group: {
                        _id: '$normalizedQuery',
                        query: { $first: '$query' },
                        count: { $sum: 1 },
                        avgResults: { $avg: '$resultsCount' },
                        lastSearchedAt: { $max: '$createdAt' },
                    },
                },
                { $sort: { count: -1, lastSearchedAt: -1 } },
                { $limit: 10 },
            ]),
        ]);

        const formattedLogs = logs.map((doc) => {
            const populatedUser = doc.userId && typeof doc.userId === 'object' && doc.userId._id ? doc.userId : null;
            return {
                id: doc._id.toString(),
                userId: populatedUser ? populatedUser._id.toString() : null,
                userName: populatedUser?.name || doc.userName || 'Guest',
                userEmail: populatedUser?.email || doc.userEmail || '',
                userUsername: populatedUser?.username || '',
                userAvatarUrl: populatedUser?.avatarUrl || '',
                userLocation: populatedUser?.location || '',
                query: doc.query,
                activeTab: doc.activeTab,
                category: doc.category,
                subcategory: doc.subcategory,
                level: doc.level,
                minRating: doc.minRating,
                sortBy: doc.sortBy,
                resultsCount: doc.resultsCount,
                platform: doc.platform,
                createdAt: doc.createdAt,
            };
        });

        return res.json({
            logs: formattedLogs,
            stats: {
                totalSearches,
                uniqueUsers: distinctUsers.length,
                zeroResultSearches,
                topQueries: topQueriesRaw.map((item) => ({
                    query: item.query || item._id,
                    count: item.count,
                    avgResults: Math.round(item.avgResults || 0),
                })),
            },
        });
    } catch (error) {
        console.error('[GET /admin/search-logs Error]', error);
        return res.status(500).json({ message: 'Failed to fetch search logs' });
    }
});

module.exports = router;