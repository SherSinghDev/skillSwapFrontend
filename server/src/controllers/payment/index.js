const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const axios = require('axios');
const User = require('../../models/User');
const PaymentOrder = require('../../models/PaymentOrder');
const PointTransaction = require('../../models/PointTransaction');

const CASHFREE_APP_ID = process.env.CASHFREE_APP_ID || '';
const CASHFREE_SECRET_KEY = process.env.CASHFREE_SECRET_KEY || '';
const CASHFREE_ENV = (process.env.CASHFREE_ENV || 'production').toLowerCase();
const CASHFREE_API_VERSION = process.env.CASHFREE_API_VERSION || '2023-08-01';
const PROMOTION_PAYMENT_MODE = (process.env.PROMOTION_PAYMENT_MODE || 'production').toLowerCase();

const CASHFREE_BASE_URL = CASHFREE_ENV === 'production'
    ? 'https://api.cashfree.com/pg'
    : 'https://sandbox.cashfree.com/pg';

if (!CASHFREE_APP_ID || !CASHFREE_SECRET_KEY) {
    console.warn('[Cashfree] WARNING: CASHFREE_APP_ID or CASHFREE_SECRET_KEY is not configured.');
} else {
    console.log(`[Cashfree] Initialized in ${CASHFREE_ENV} mode with App ID: ${CASHFREE_APP_ID.substring(0, 8)}...`);
}

const creditPackages = {
    starter: { name: 'Starter', credits: 99, bonusCredits: 0, price: 99 },
    basic: { name: 'Basic', credits: 249, bonusCredits: 15, price: 249 },
    popular: { name: 'Popular', credits: 499, bonusCredits: 40, price: 499 },
    pro: { name: 'Pro', credits: 999, bonusCredits: 100, price: 999 },
    premium: { name: 'Premium', credits: 1999, bonusCredits: 250, price: 1999 },
    ultimate: { name: 'Ultimate', credits: 4999, bonusCredits: 750, price: 4999 },
};

const premiumTiers = {
    monthly: { name: 'Monthly', planId: 'leteski_monthly_199', price: 199, monthlyCredits: 50, bonusCredits: 50, durationDays: 30, intervalType: 'MONTH', intervals: 1, maxCycles: 36 },
    quarterly: { name: 'Quarterly', planId: 'leteski_quarterly_499', price: 499, monthlyCredits: 200, bonusCredits: 200, durationDays: 90, intervalType: 'MONTH', intervals: 3, maxCycles: 12 },
    yearly: { name: 'Yearly', planId: 'leteski_yearly_1499', price: 1499, monthlyCredits: 750, bonusCredits: 750, durationDays: 365, intervalType: 'MONTH', intervals: 12, maxCycles: 5 },
    // Backward compatibility aliases
    basic: { name: 'Monthly', planId: 'leteski_monthly_199', price: 199, monthlyCredits: 50, bonusCredits: 50, durationDays: 30, intervalType: 'MONTH', intervals: 1, maxCycles: 36 },
    premium: { name: 'Quarterly', planId: 'leteski_quarterly_499', price: 499, monthlyCredits: 200, bonusCredits: 200, durationDays: 90, intervalType: 'MONTH', intervals: 3, maxCycles: 12 },
    elite: { name: 'Yearly', planId: 'leteski_yearly_1499', price: 1499, monthlyCredits: 750, bonusCredits: 750, durationDays: 365, intervalType: 'MONTH', intervals: 12, maxCycles: 5 },
};

/**
 * Helper: Cashfree API request headers
 */
function getCashfreeHeaders() {
    return {
        'x-client-id': CASHFREE_APP_ID,
        'x-client-secret': CASHFREE_SECRET_KEY,
        'x-api-version': CASHFREE_API_VERSION,
        'Content-Type': 'application/json',
    };
}

/**
 * Helper: Ensure recurring subscription plan exists on Cashfree
 */
async function ensureCashfreePlan(tierKey, tierInfo) {
    const planId = tierInfo.planId || `leteski_${tierKey}_${tierInfo.price}`;
    try {
        const getRes = await axios.get(
            `${CASHFREE_BASE_URL}/plans/${planId}`,
            { headers: getCashfreeHeaders() }
        );
        if (getRes.data && getRes.data.plan_id) {
            return getRes.data;
        }
    } catch (err) {
        if (err.response?.status === 404 || err.response?.data?.type === 'invalid_request_error' || err.response?.data?.code === 'plan_not_found') {
            try {
                const createRes = await axios.post(
                    `${CASHFREE_BASE_URL}/plans`,
                    {
                        plan_id: planId,
                        plan_name: `Leteski Premium ${tierInfo.name}`,
                        plan_type: 'PERIODIC',
                        plan_currency: 'INR',
                        plan_recurring_amount: Number(tierInfo.price.toFixed(2)),
                        plan_max_amount: Number(tierInfo.price.toFixed(2)),
                        plan_max_cycles: tierInfo.maxCycles || 24,
                        plan_intervals: tierInfo.intervals || 1,
                        plan_interval_type: tierInfo.intervalType || 'MONTH',
                        plan_note: `Leteski ${tierInfo.name} Autopay Plan`,
                    },
                    { headers: getCashfreeHeaders() }
                );
                console.log(`[Cashfree Autopay] Created plan ${planId}`);
                return createRes.data;
            } catch (createErr) {
                console.warn(`[Cashfree Autopay] Create plan error (${planId}):`, createErr.response?.data || createErr.message);
                throw createErr;
            }
        }
        console.warn(`[Cashfree Autopay] Get plan error (${planId}):`, err.response?.data || err.message);
        throw err;
    }
}

function verifyCashfreeWebhookSignature(req) {
    const signature = req.headers['x-webhook-signature'];
    const timestamp = req.headers['x-webhook-timestamp'];
    if (!signature || !timestamp || !CASHFREE_SECRET_KEY) {
        return false;
    }
    const rawBody = typeof req.rawBody === 'string' ? req.rawBody : JSON.stringify(req.body || {});
    const payload = `${timestamp}${rawBody}`;
    const expected = crypto
        .createHmac('sha256', CASHFREE_SECRET_KEY)
        .update(payload)
        .digest('base64');
    const sigBuf = Buffer.from(String(signature).trim(), 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
}

/**
 * Helper: Idempotent order fulfillment for one-time payments
 * Always verifies payment status and amount directly with Cashfree API.
 */
async function fulfillPaymentOrder(orderId, cashfreeOrderData = {}) {
    try {
        const order = await PaymentOrder.findOne({ orderId });
        if (!order) {
            console.error(`[Fulfill Order] Order not found: ${orderId}`);
            return { success: false, message: 'Order record not found' };
        }

        // If already credited, skip crediting again
        if (order.status === 'PAID' && order.creditedAt) {
            const user = await User.findById(order.userId);
            return { success: true, alreadyCredited: true, user };
        }

        const isAllowedDemo =
            CASHFREE_ENV !== 'production' &&
            PROMOTION_PAYMENT_MODE === 'demo' &&
            cashfreeOrderData?.mode === 'demo' &&
            cashfreeOrderData?.simulated === true;

        let verifiedOrderData = cashfreeOrderData;
        if (!isAllowedDemo) {
            const cfRes = await axios.get(
                `${CASHFREE_BASE_URL}/orders/${encodeURIComponent(orderId)}`,
                { headers: getCashfreeHeaders(), timeout: 10000 }
            );
            const cfOrder = cfRes.data || {};
            if (cfOrder.order_status !== 'PAID') {
                console.warn(`[Fulfill Order] Rejected unverified order ${orderId}: status=${cfOrder.order_status}`);
                return { success: false, message: `Order status is ${cfOrder.order_status || 'unknown'}` };
            }
            const expectedAmount = Number(order.amount || 0);
            const paidAmount = Number(cfOrder.order_amount || 0);
            if (expectedAmount > 0 && paidAmount + 0.01 < expectedAmount) {
                console.warn(`[Fulfill Order] Amount mismatch for ${orderId}: expected=${expectedAmount}, paid=${paidAmount}`);
                return { success: false, message: 'Paid amount does not match order amount' };
            }
            verifiedOrderData = cfOrder;
        }

        const user = await User.findById(order.userId);
        if (!user) {
            console.error(`[Fulfill Order] User not found for order: ${orderId}`);
            return { success: false, message: 'User not found' };
        }

        if (order.purchaseType === 'credits') {
            const pkg = creditPackages[order.packageId];
            const creditsToAdd = pkg ? (pkg.credits + (pkg.bonusCredits || 0)) : 0;

            if (creditsToAdd > 0) {
                user.credits = (user.credits || 0) + creditsToAdd;
                await user.save();

                await PointTransaction.create({
                    userId: user._id,
                    amount: creditsToAdd,
                    type: 'earned',
                    source: 'top_up',
                    description: `Top-up: Purchased ${pkg?.credits} credits${pkg?.bonusCredits > 0 ? ` + ${pkg.bonusCredits} bonus` : ''} via Cashfree`,
                });
            }
        } else if (order.purchaseType === 'promotion' && order.promotionId) {
            const Promotion = require('../../models/Promotion');
            const promo = await Promotion.findById(order.promotionId);
            if (promo && promo.status !== 'live') {
                const start = new Date();
                promo.status = 'live';
                promo.startsAt = start;
                promo.endsAt = new Date(start.getTime() + promo.durationDays * 24 * 60 * 60 * 1000);
                promo.paymentReference = order.orderId;
                await promo.save();
                try {
                    const { broadcastEvent, emitToUser } = require('../../socket');
                    const tid = String(promo.teacherId || '');
                    broadcastEvent('promotion_updated', { promotionId: String(promo._id), teacherId: tid, action: 'activated' });
                    if (tid) emitToUser(tid, 'promotion_updated', { promotionId: String(promo._id), teacherId: tid, action: 'activated' });
                } catch {}
            }
        } else if (order.purchaseType === 'course' && order.courseId) {
            const Course = require('../../models/Course');
            const CourseEnrollment = require('../../models/CourseEnrollment');
            const course = await Course.findById(order.courseId);
            if (course) {
                const existing = await CourseEnrollment.findOne({
                    courseId: course._id,
                    studentId: user._id,
                });
                if (!existing) {
                    const paidInr = Number(order.amount || course.priceInr || 0);
                    const teacherShareInr = Math.round(paidInr * 0.8 * 100) / 100;
                    const platformFeeInr = Math.round((paidInr - teacherShareInr) * 100) / 100;

                    await CourseEnrollment.create({
                        courseId: course._id,
                        studentId: user._id,
                        teacherId: course.teacherId,
                        paymentMethod: 'cashfree',
                        paymentOrderId: order.orderId,
                        amountInr: paidInr,
                        teacherShareInr,
                        platformFeeInr,
                    });

                    course.enrolledCount = (course.enrolledCount || 0) + 1;
                    await course.save();

                    const teacherPoints = Math.round(teacherShareInr);
                    if (teacherPoints > 0 && course.teacherId) {
                        await PointTransaction.create({
                            userId: course.teacherId,
                            amount: teacherPoints,
                            type: 'earned',
                            source: 'class_taught',
                            description: `Course Sale (80% share): ${course.title} — ${teacherPoints} credits (₹${paidInr}, Order ${order.orderId})`,
                        });
                    }

                    try {
                        const { emitToUser, broadcastEvent } = require('../../socket');
                        const payload = {
                            courseId: String(course._id),
                            studentId: String(user._id),
                            teacherId: String(course.teacherId),
                        };
                        emitToUser(String(user._id), 'course_enrolled', payload);
                        emitToUser(String(course.teacherId), 'course_enrolled', payload);
                        emitToUser(String(course.teacherId), 'earnings_updated', { teacherId: String(course.teacherId) });
                        broadcastEvent('course_updated', { courseId: String(course._id) });
                    } catch {}
                }
            }
        } else if (order.purchaseType === 'premium') {
            const tierInfo = premiumTiers[order.tier] || premiumTiers.monthly;
            if (tierInfo) {
                const now = Date.now();
                const days = tierInfo.durationDays || (order.duration === 'yearly' ? 365 : (order.duration === 'quarterly' ? 90 : 30));
                const durationMs = days * 24 * 60 * 60 * 1000;
                const bonusCreditsToAdd = tierInfo.bonusCredits || tierInfo.monthlyCredits || 50;

                const normalizedTier = (order.tier === 'yearly' || order.tier === 'elite')
                    ? 'elite'
                    : (order.tier === 'quarterly' || order.tier === 'premium')
                        ? 'premium'
                        : 'basic';

                user.premiumTier = normalizedTier;
                const currentExpiry = (user.premiumExpiresAt && new Date(user.premiumExpiresAt).getTime() > now)
                    ? new Date(user.premiumExpiresAt).getTime()
                    : now;
                user.premiumExpiresAt = new Date(currentExpiry + durationMs);
                user.credits = (user.credits || 0) + bonusCreditsToAdd;
                await user.save();

                await PointTransaction.create({
                    userId: user._id,
                    amount: bonusCreditsToAdd,
                    type: 'earned',
                    source: 'monthly_subscription',
                    description: `Subscribed to ${tierInfo.name} Plan via Cashfree (${bonusCreditsToAdd} bonus credits)`,
                });
            }
        }

        order.status = 'PAID';
        order.creditedAt = new Date();
        order.paymentDetails = verifiedOrderData;
        await order.save();

        // Broadcast real-time socket events
        try {
            const { emitToUser, broadcastEvent } = require('../../socket');
            emitToUser(user._id.toString(), 'credits_updated', { userId: user._id, credits: user.credits, newBalance: user.credits });
            emitToUser(user._id.toString(), 'payment_success', { userId: user._id, credits: user.credits, purchaseType: order.purchaseType });
            emitToUser(user._id.toString(), 'user_updated', user);
            broadcastEvent('user_updated', { userId: user._id, premiumTier: user.premiumTier, credits: user.credits });
        } catch (socketErr) {
            console.warn('[Socket Payment Broadcast Warning]', socketErr.message);
        }

        console.log(`[Fulfill Order] Successfully fulfilled order ${orderId} for user ${user._id}`);
        return { success: true, user };
    } catch (err) {
        console.error(`[Fulfill Order Error] ${orderId}:`, err);
        return { success: false, message: err.message };
    }
}

/**
 * Helper: Idempotent fulfillment for Cashfree recurring subscriptions / autopay
 * Always verifies subscription status directly with Cashfree API.
 */
async function fulfillSubscription(subscriptionId, cashfreeSubData = {}) {
    try {
        const order = await PaymentOrder.findOne({
            $or: [{ subscriptionId }, { orderId: subscriptionId }]
        });
        if (!order) {
            console.error(`[Fulfill Subscription] Subscription record not found: ${subscriptionId}`);
            return { success: false, message: 'Subscription record not found' };
        }

        if (order.status === 'PAID' && order.creditedAt) {
            const user = await User.findById(order.userId);
            return { success: true, alreadyCredited: true, user };
        }

        const isAllowedDemo =
            CASHFREE_ENV !== 'production' &&
            PROMOTION_PAYMENT_MODE === 'demo' &&
            cashfreeSubData?.mode === 'demo' &&
            cashfreeSubData?.simulated === true;

        let verifiedSubData = cashfreeSubData;
        if (!isAllowedDemo) {
            const cfRes = await axios.get(
                `${CASHFREE_BASE_URL}/subscriptions/${encodeURIComponent(order.subscriptionId || subscriptionId)}`,
                { headers: getCashfreeHeaders(), timeout: 10000 }
            );
            const cfSub = cfRes.data || {};
            const subStatus = cfSub.subscription_status || cfSub.status;
            if (subStatus !== 'ACTIVE' && subStatus !== 'COMPLETED') {
                console.warn(`[Fulfill Subscription] Rejected unverified subscription ${subscriptionId}: status=${subStatus}`);
                return { success: false, message: `Subscription status is ${subStatus || 'unknown'}` };
            }
            verifiedSubData = cfSub;
        }

        const user = await User.findById(order.userId);
        if (!user) {
            console.error(`[Fulfill Subscription] User not found for subscription: ${subscriptionId}`);
            return { success: false, message: 'User not found' };
        }

        const tierInfo = premiumTiers[order.tier] || premiumTiers.monthly;
        const now = Date.now();
        const days = tierInfo.durationDays || (order.duration === 'yearly' ? 365 : (order.duration === 'quarterly' ? 90 : 30));
        const durationMs = days * 24 * 60 * 60 * 1000;
        const bonusCreditsToAdd = tierInfo.bonusCredits || tierInfo.monthlyCredits || 50;

        const normalizedTier = (order.tier === 'yearly' || order.tier === 'elite')
            ? 'elite'
            : (order.tier === 'quarterly' || order.tier === 'premium')
                ? 'premium'
                : 'basic';

        user.premiumTier = normalizedTier;
        const currentExpiry = (user.premiumExpiresAt && new Date(user.premiumExpiresAt).getTime() > now)
            ? new Date(user.premiumExpiresAt).getTime()
            : now;
        user.premiumExpiresAt = new Date(currentExpiry + durationMs);
        user.credits = (user.credits || 0) + bonusCreditsToAdd;
        await user.save();

        await PointTransaction.create({
            userId: user._id,
            amount: bonusCreditsToAdd,
            type: 'earned',
            source: 'monthly_subscription',
            description: `Autopay Subscription: ${tierInfo.name} Plan via Cashfree (${bonusCreditsToAdd} bonus credits)`,
        });

        order.status = 'PAID';
        order.creditedAt = new Date();
        order.paymentDetails = verifiedSubData;
        await order.save();

        // Broadcast real-time socket events
        try {
            const { emitToUser, broadcastEvent } = require('../../socket');
            emitToUser(user._id.toString(), 'credits_updated', { userId: user._id, credits: user.credits, newBalance: user.credits });
            emitToUser(user._id.toString(), 'payment_success', { userId: user._id, credits: user.credits, purchaseType: 'premium' });
            emitToUser(user._id.toString(), 'user_updated', user);
            broadcastEvent('user_updated', { userId: user._id, premiumTier: user.premiumTier, credits: user.credits });
        } catch (socketErr) {
            console.warn('[Socket Payment Broadcast Warning]', socketErr.message);
        }

        console.log(`[Fulfill Subscription] Successfully activated Autopay subscription ${subscriptionId} for user ${user._id}`);
        return { success: true, user };
    } catch (err) {
        console.error(`[Fulfill Subscription Error] ${subscriptionId}:`, err);
        return { success: false, message: err.message };
    }
}

/**
 * POST /payments/create-order
 * Initiates order with Cashfree PG (One-time credits or Recurring Autopay subscription)
 */
router.post('/create-order', async (req, res) => {
    try {
        const { userId, purchaseType, packageId, tier, duration, origin, promotionId, courseId } = req.body;

        if (!userId || !purchaseType) {
            return res.status(400).json({ message: 'Missing required fields' });
        }

        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Clean user phone (must be 10 digits for Indian standard or valid number)
        let phone = '9999999999';
        if (user.phone) {
            const digits = String(user.phone).replace(/\D/g, '');
            if (digits.length >= 10) {
                phone = digits.slice(-10);
            }
        }

        const returnOrigin = origin || '';
        const publicBaseUrl = process.env.BACKEND_PUBLIC_URL || '';
        let returnUrlBase = '';
        if (publicBaseUrl) {
            returnUrlBase = publicBaseUrl.replace(/\/$/, '');
        } else {
            const host = req.get('host') || 'localhost:3201';
            const isLocal = host.includes('localhost') || host.includes('127.0.0.1');
            const protocol = (isLocal && CASHFREE_ENV !== 'production') ? (req.protocol || 'http') : 'https';
            returnUrlBase = `${protocol}://${host}`;
        }

        // =========================================================================
        // 1. RECURRING AUTOPAY SUBSCRIPTION (purchaseType === 'premium')
        // =========================================================================
        if (purchaseType === 'premium') {
            const tierInfo = premiumTiers[tier];
            if (!tierInfo) {
                return res.status(400).json({ message: 'Invalid premium tier' });
            }
            const price = tierInfo.price || (duration === 'yearly' ? 1499 : (duration === 'quarterly' ? 499 : 199));
            const subId = `sub_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
            const subReturnUrl = `${returnUrlBase}/payments/subscription-return?subscription_id={subscription_id}&origin=${encodeURIComponent(returnOrigin)}`;

            try {
                // Ensure plan exists on Cashfree
                await ensureCashfreePlan(tier, tierInfo);

                // Create recurring subscription mandate on Cashfree
                const subPayload = {
                    subscription_id: subId,
                    customer_details: {
                        customer_id: user._id.toString(),
                        customer_name: user.name || 'LearnSwap User',
                        customer_email: user.email || 'user@example.com',
                        customer_phone: phone,
                    },
                    plan_details: {
                        plan_id: tierInfo.planId,
                    },
                    authorization_details: {
                        authorization_amount: Number(price.toFixed(2)),
                    },
                    subscription_meta: {
                        return_url: subReturnUrl,
                        notification_channels: ['EMAIL', 'SMS'],
                    },
                    subscription_note: `Autopay Subscription: ${tierInfo.name} Plan (₹${price})`,
                    subscription_tags: {
                        userId: user._id.toString(),
                        tier: tier || '',
                        duration: duration || '',
                        purchaseType: 'premium',
                    },
                };

                console.log(`[Cashfree Autopay] Creating subscription mandate for ${user._id}: ${subId}`);
                const cfSubRes = await axios.post(
                    `${CASHFREE_BASE_URL}/subscriptions`,
                    subPayload,
                    { headers: getCashfreeHeaders() }
                );

                const subData = cfSubRes.data;
                const sessionId = subData.subscription_session_id || subData.payment_session_id;
                const authLink = subData.auth_link || subData.payment_link;

                await PaymentOrder.create({
                    orderId: subId,
                    subscriptionId: subId,
                    subReferenceId: subData.sub_reference_id || subData.cf_subscription_id ? String(subData.sub_reference_id || subData.cf_subscription_id) : null,
                    paymentSessionId: sessionId || null,
                    authLink: authLink || null,
                    planId: tierInfo.planId,
                    isRecurring: true,
                    userId: user._id,
                    purchaseType: 'premium',
                    tier: tier || null,
                    duration: duration || null,
                    amount: Number(price.toFixed(2)),
                    currency: 'INR',
                    status: 'PENDING',
                    gateway: 'cashfree',
                });

                return res.json({
                    success: true,
                    isSubscription: true,
                    orderId: subId,
                    subscriptionId: subId,
                    cfSubscriptionId: subData.cf_subscription_id,
                    subReferenceId: subData.sub_reference_id || subData.cf_subscription_id,
                    authLink: authLink,
                    paymentSessionId: sessionId,
                    subscriptionSessionId: sessionId,
                    amount: Number(price.toFixed(2)),
                    currency: 'INR',
                });
            } catch (subErr) {
                console.error(
                    '[Cashfree Autopay Error]',
                    subErr.response?.data || subErr.message
                );
                // Return clear error if subscription creation fails instead of silently converting to one-time payment
                return res.status(500).json({
                    success: false,
                    message: subErr.response?.data?.message || 'Failed to initiate Cashfree Autopay subscription',
                    error: subErr.response?.data || subErr.message,
                });
            }
        }

        // =========================================================================
        // 2. ONE-TIME PAYMENT ORDER (purchaseType === 'credits' or fallback)
        // =========================================================================
        let price = 0;
        let orderNote = '';

        if (purchaseType === 'credits') {
            const pkg = creditPackages[packageId];
            if (!pkg) {
                return res.status(400).json({ message: 'Invalid packageId' });
            }
            price = pkg.price;
            orderNote = `Top-up: ${pkg.credits + pkg.bonusCredits} Credits Package`;
        } else if (purchaseType === 'promotion') {
            const Promotion = require('../../models/Promotion');
            const promo = promotionId ? await Promotion.findById(promotionId) : null;
            if (!promo || String(promo.teacherId) !== String(user._id)) {
                return res.status(400).json({ message: 'Invalid promotionId' });
            }
            const promoMode = (process.env.PROMOTION_PAYMENT_MODE || PROMOTION_PAYMENT_MODE || 'production').toLowerCase();
            price = promoMode === 'demo' ? 1 : Number(promo.amountInr);
            orderNote = `Leteski ${promo.planName} Promotion (${promo.durationDays} days)${promoMode === 'demo' ? ' [Demo ₹1]' : ''}`;
        } else if (purchaseType === 'course') {
            const Course = require('../../models/Course');
            const CourseEnrollment = require('../../models/CourseEnrollment');
            const course = courseId ? await Course.findById(courseId) : null;
            if (!course || course.status !== 'published') {
                return res.status(400).json({ message: 'Course is not available for purchase' });
            }
            if (String(course.teacherId) === String(user._id)) {
                return res.status(400).json({ message: 'You cannot purchase your own course' });
            }
            const alreadyEnrolled = await CourseEnrollment.findOne({ courseId: course._id, studentId: user._id });
            if (alreadyEnrolled) {
                return res.status(400).json({ message: 'You are already enrolled in this course' });
            }
            price = Number(course.priceInr || 0);
            if (price <= 0) {
                return res.status(400).json({ message: 'This course is free — use free enrollment' });
            }
            orderNote = `Course: ${course.title} (INR ${price})`;
        } else {
            const tierInfo = premiumTiers[tier];
            price = tierInfo?.price || (duration === 'yearly' ? 1499 : 199);
            orderNote = `Subscription: ${tierInfo?.name || 'Premium'} Plan (₹${price})`;
        }

        const orderId = `order_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const returnUrl = `${returnUrlBase}/payments/cashfree-return?order_id={order_id}&origin=${encodeURIComponent(returnOrigin)}`;

        const cashfreePayload = {
            order_id: orderId,
            order_amount: Number(price.toFixed(2)),
            order_currency: 'INR',
            customer_details: {
                customer_id: user._id.toString(),
                customer_name: user.name || 'LearnSwap User',
                customer_email: user.email || 'user@example.com',
                customer_phone: phone,
            },
            order_meta: {
                return_url: returnUrl,
            },
            order_note: orderNote,
            order_tags: {
                userId: user._id.toString(),
                purchaseType: purchaseType,
                packageId: packageId || '',
                tier: tier || '',
                duration: duration || '',
            },
        };

        const cfResponse = await axios.post(
            `${CASHFREE_BASE_URL}/orders`,
            cashfreePayload,
            { headers: getCashfreeHeaders() }
        );

        const cfData = cfResponse.data;

        await PaymentOrder.create({
            orderId: orderId,
            cfOrderId: cfData.cf_order_id ? String(cfData.cf_order_id) : null,
            paymentSessionId: cfData.payment_session_id,
            userId: user._id,
            purchaseType,
            promotionId: promotionId || null,
            courseId: courseId || null,
            packageId: packageId || null,
            tier: tier || null,
            duration: duration || null,
            amount: Number(price.toFixed(2)),
            currency: 'INR',
            status: 'PENDING',
            gateway: 'cashfree',
        });

        res.json({
            success: true,
            isSubscription: false,
            orderId: orderId,
            cfOrderId: cfData.cf_order_id,
            paymentSessionId: cfData.payment_session_id,
            amount: cfData.order_amount,
            currency: cfData.order_currency,
        });
    } catch (err) {
        console.error('[Create Cashfree Order Error]', err.response?.data || err.message);
        const errMsg = err.response?.data?.message || 'Failed to create payment order';
        res.status(500).json({ message: errMsg, error: err.response?.data || err.message });
    }
});

/**
 * GET /payments/checkout
 * Renders the Cashfree checkout page (handles both Subscription Autopay & One-Time Orders)
 */
router.get('/checkout', async (req, res) => {
    try {
        const { orderId, subscriptionId, paymentSessionId: querySessionId, authLink: queryAuthLink, origin } = req.query;

        // If direct authLink was provided for subscription mandate, redirect immediately to Cashfree Autopay
        if (queryAuthLink) {
            return res.redirect(queryAuthLink);
        }

        const targetId = orderId || subscriptionId;
        if (!targetId) {
            return res.status(400).send('Missing required orderId or subscriptionId for checkout');
        }

        // Look up order record
        const order = await PaymentOrder.findOne({
            $or: [{ orderId: targetId }, { subscriptionId: targetId }]
        });

        // If this is a subscription mandate and we have an authLink, redirect to Cashfree Autopay setup
        if (order && order.isRecurring && order.authLink) {
            return res.redirect(order.authLink);
        }

        let paymentSessionId = querySessionId || order?.paymentSessionId;

        if (!paymentSessionId && order?.orderId) {
            try {
                const cfRes = await axios.get(
                    `${CASHFREE_BASE_URL}/orders/${order.orderId}`,
                    { headers: getCashfreeHeaders() }
                );
                paymentSessionId = cfRes.data?.payment_session_id;
            } catch (e) {
                console.warn('[Checkout lookup error]:', e.message);
            }
        }

        if (!paymentSessionId && order?.authLink) {
            return res.redirect(order.authLink);
        }

        if (!paymentSessionId) {
            return res.status(400).send('Unable to find payment session or authorization link for this order.');
        }

        const mode = CASHFREE_ENV === 'production' ? 'production' : 'sandbox';
        const isSubscription = Boolean(order?.isRecurring || (paymentSessionId && paymentSessionId.startsWith('sub_session_')));

        const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${isSubscription ? 'Cashfree Autopay Setup' : 'Cashfree Checkout'}</title>
    <script src="https://sdk.cashfree.com/js/v3/cashfree.js"></script>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            background: linear-gradient(135deg, #0F172A 0%, #1E293B 100%);
            color: #F8FAFC;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
        }
        .card {
            background: rgba(30, 41, 59, 0.85);
            border: 1px solid rgba(255, 255, 255, 0.1);
            backdrop-filter: blur(16px);
            border-radius: 20px;
            padding: 36px 28px;
            text-align: center;
            max-width: 420px;
            width: 100%;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4);
        }
        .logo-badge {
            width: 60px;
            height: 60px;
            background: linear-gradient(135deg, #6366F1, #8B5CF6);
            border-radius: 50%;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-size: 26px;
            margin-bottom: 20px;
            box-shadow: 0 8px 16px rgba(99, 102, 241, 0.3);
        }
        h2 {
            font-size: 22px;
            font-weight: 700;
            margin-bottom: 8px;
            color: #FFFFFF;
        }
        p {
            font-size: 14px;
            color: #94A3B8;
            margin-bottom: 24px;
            line-height: 1.5;
        }
        .spinner {
            border: 3px solid rgba(255, 255, 255, 0.15);
            border-top-color: #8B5CF6;
            border-radius: 50%;
            width: 32px;
            height: 32px;
            animation: spin 0.8s linear infinite;
            margin: 0 auto 20px auto;
        }
        @keyframes spin {
            to { transform: rotate(360deg); }
        }
        .pay-btn {
            display: inline-block;
            width: 100%;
            padding: 14px;
            background: linear-gradient(135deg, #6366F1, #8B5CF6);
            color: white;
            font-size: 15px;
            font-weight: 600;
            border: none;
            border-radius: 12px;
            cursor: pointer;
            text-decoration: none;
            transition: all 0.2s ease;
            box-shadow: 0 4px 12px rgba(99, 102, 241, 0.3);
        }
        .pay-btn:hover {
            opacity: 0.95;
            transform: translateY(-1px);
        }
        .secure-badge {
            margin-top: 16px;
            font-size: 12px;
            color: #64748B;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
        }
        .demo-box {
            margin-top: 24px;
            padding-top: 18px;
            border-top: 1px solid rgba(255, 255, 255, 0.1);
        }
        .demo-btn {
            display: inline-block;
            width: 100%;
            padding: 12px;
            background: rgba(99, 102, 241, 0.15);
            border: 1px dashed #818CF8;
            color: #C7D2FE;
            font-size: 13px;
            font-weight: 600;
            border-radius: 12px;
            cursor: pointer;
            text-decoration: none;
            transition: all 0.2s ease;
        }
        .demo-btn:hover {
            background: rgba(99, 102, 241, 0.25);
            color: #FFFFFF;
        }
    </style>
</head>
<body>
    <div class="card">
        <div class="logo-badge">💳</div>
        <h2>${isSubscription ? 'Opening Autopay Mandate' : 'Opening Payment Gateway'}</h2>
        <p>${isSubscription ? 'Setting up your automated recurring subscription with Cashfree.' : 'Connecting securely with Cashfree. Please complete the payment in the window.'}</p>
        <div class="spinner" id="spinner"></div>
        <button id="payButton" class="pay-btn" style="display:none;" onclick="triggerCheckout()">Proceed to Pay</button>
        <div class="secure-badge">
            🔒 256-Bit SSL Encrypted & PCI-DSS Compliant
        </div>
        <div class="demo-box">
            <a href="/payments/demo-fulfill?orderId=${encodeURIComponent(targetId)}&origin=${encodeURIComponent(origin || '')}" class="demo-btn">
                ⚡ Demo / Sandbox Quick Pay (Simulate Success)
            </a>
        </div>
    </div>

    <script>
        const paymentSessionId = "${paymentSessionId}";
        const isSubscription = ${isSubscription ? 'true' : 'false'};
        const cashfree = Cashfree({
            mode: "${mode}"
        });

        function triggerCheckout() {
            if (isSubscription) {
                if (typeof cashfree.subscriptionsCheckout === 'function') {
                    cashfree.subscriptionsCheckout({
                        subsSessionId: paymentSessionId,
                        redirectTarget: "_self"
                    });
                } else {
                    cashfree.checkout({
                        paymentSessionId: paymentSessionId,
                        redirectTarget: "_self"
                    });
                }
            } else {
                cashfree.checkout({
                    paymentSessionId: paymentSessionId,
                    redirectTarget: "_self"
                });
            }
        }

        // Auto initiate checkout
        window.addEventListener('load', function() {
            try {
                triggerCheckout();
            } catch (err) {
                console.error("Auto checkout error:", err);
                document.getElementById('spinner').style.display = 'none';
                document.getElementById('payButton').style.display = 'block';
            }
        });

        // Show button fallback after 4 seconds if redirect didn't happen
        setTimeout(function() {
            const btn = document.getElementById('payButton');
            if (btn) btn.style.display = 'block';
        }, 4000);
    </script>
</body>
</html>
        `;
        res.send(htmlContent);
    } catch (err) {
        console.error('[Checkout Page Error]', err);
        res.status(500).send('Server error rendering Cashfree checkout');
    }
});

/**
 * GET /payments/subscription-return
 * Callback after user authorizes or cancels Cashfree recurring Autopay mandate
 */
router.get('/subscription-return', async (req, res) => {
    try {
        const { subscription_id, origin } = req.query;

        if (!subscription_id) {
            return res.redirect(`/payments/failed?message=Missing%20subscription%20reference&origin=${encodeURIComponent(origin || '')}`);
        }

        console.log(`[Cashfree Autopay Return] Processing return for subscription: ${subscription_id}`);

        // Fetch subscription status from Cashfree Subscriptions API
        const cfRes = await axios.get(
            `${CASHFREE_BASE_URL}/subscriptions/${subscription_id}`,
            { headers: getCashfreeHeaders() }
        );

        const cfSub = cfRes.data;
        const status = cfSub.subscription_status || cfSub.status;

        console.log(`[Cashfree Autopay Return] Subscription ${subscription_id} status: ${status}`);

        // ACTIVE, INITIALIZED with auth successful, or BANK_APPROVAL_PENDING
        if (status === 'ACTIVE' || status === 'COMPLETED' || status === 'BANK_APPROVAL_PENDING' || status === 'INITIALIZED') {
            const result = await fulfillSubscription(subscription_id, cfSub);
            if (result.success) {
                return res.redirect(`/payments/success?origin=${encodeURIComponent(origin || '')}&subscription_id=${encodeURIComponent(subscription_id)}&type=subscription`);
            } else {
                return res.redirect(`/payments/failed?message=${encodeURIComponent(result.message || 'Error activating subscription')}&origin=${encodeURIComponent(origin || '')}`);
            }
        } else if (status === 'CANCELLED' || status === 'USER_DROPPED') {
            await PaymentOrder.updateOne({ subscriptionId: subscription_id }, { status: 'CANCELLED', paymentDetails: cfSub });
            return res.redirect(`/payments/failed?message=Autopay%20setup%20was%20cancelled&origin=${encodeURIComponent(origin || '')}`);
        } else {
            await PaymentOrder.updateOne({ subscriptionId: subscription_id }, { status: status || 'FAILED', paymentDetails: cfSub });
            return res.redirect(`/payments/failed?message=${encodeURIComponent(`Subscription status: ${status}`)}&origin=${encodeURIComponent(origin || '')}`);
        }
    } catch (err) {
        console.error('[Cashfree Autopay Return Error]', err.response?.data || err.message);
        const origin = req.query.origin || '';
        return res.redirect(`/payments/failed?message=${encodeURIComponent(err.message || 'Autopay authorization failed')}&origin=${encodeURIComponent(origin)}`);
    }
});

/**
 * GET /payments/cashfree-return
 * Return URL callback after user completes / cancels Cashfree one-time payment
 */
router.get('/cashfree-return', async (req, res) => {
    try {
        const { order_id, origin } = req.query;

        if (!order_id) {
            return res.redirect(`/payments/failed?message=Missing%20order%20reference&origin=${encodeURIComponent(origin || '')}`);
        }

        console.log(`[Cashfree Return] Processing return for order: ${order_id}`);

        // Fetch order details from Cashfree PG
        const cfRes = await axios.get(
            `${CASHFREE_BASE_URL}/orders/${order_id}`,
            { headers: getCashfreeHeaders() }
        );

        const cfOrder = cfRes.data;
        const status = cfOrder.order_status;

        console.log(`[Cashfree Return] Order ${order_id} status from Cashfree: ${status}`);

        if (status === 'PAID') {
            const result = await fulfillPaymentOrder(order_id, cfOrder);
            if (result.success) {
                return res.redirect(`/payments/success?origin=${encodeURIComponent(origin || '')}&order_id=${encodeURIComponent(order_id)}`);
            } else {
                return res.redirect(`/payments/failed?message=${encodeURIComponent(result.message || 'Error crediting account')}&origin=${encodeURIComponent(origin || '')}`);
            }
        } else if (status === 'USER_DROPPED' || status === 'CANCELLED') {
            await PaymentOrder.updateOne({ orderId: order_id }, { status: 'CANCELLED', paymentDetails: cfOrder });
            return res.redirect(`/payments/failed?message=Payment%20was%20cancelled&origin=${encodeURIComponent(origin || '')}`);
        } else {
            await PaymentOrder.updateOne({ orderId: order_id }, { status: status || 'FAILED', paymentDetails: cfOrder });
            return res.redirect(`/payments/failed?message=${encodeURIComponent(`Payment status: ${status}`)}&origin=${encodeURIComponent(origin || '')}`);
        }
    } catch (err) {
        console.error('[Cashfree Return Error]', err.response?.data || err.message);
        const origin = req.query.origin || '';
        return res.redirect(`/payments/failed?message=${encodeURIComponent(err.message || 'Payment verification failed')}&origin=${encodeURIComponent(origin)}`);
    }
});

/**
 * POST /payments/verify
 * Programmatic verification endpoint for client/app
 */
router.post('/verify', async (req, res) => {
    try {
        const { orderId, subscriptionId } = req.body;
        const targetId = orderId || subscriptionId;

        if (!targetId) {
            return res.status(400).json({ success: false, message: 'Missing orderId or subscriptionId' });
        }

        const order = await PaymentOrder.findOne({
            $or: [{ orderId: targetId }, { subscriptionId: targetId }]
        });

        if (!order) {
            return res.status(404).json({ success: false, message: 'Order record not found' });
        }

        if (!req.isAdmin && req.userId && String(order.userId) !== String(req.userId)) {
            return res.status(403).json({ success: false, message: 'Forbidden' });
        }

        if (order.isRecurring) {
            const cfRes = await axios.get(
                `${CASHFREE_BASE_URL}/subscriptions/${order.subscriptionId || targetId}`,
                { headers: getCashfreeHeaders() }
            );
            const cfSub = cfRes.data;
            const status = cfSub.subscription_status || cfSub.status;

            if (status === 'ACTIVE' || status === 'COMPLETED') {
                const result = await fulfillSubscription(order.subscriptionId || targetId, cfSub);
                return res.json({
                    success: Boolean(result.success),
                    status,
                    isSubscription: true,
                    user: result.user,
                });
            }
            return res.json({
                success: false,
                status: status,
                message: `Subscription status is ${status}`,
            });
        }

        // One-time order verification
        const cfRes = await axios.get(
            `${CASHFREE_BASE_URL}/orders/${targetId}`,
            { headers: getCashfreeHeaders() }
        );

        const cfOrder = cfRes.data;
        if (cfOrder.order_status === 'PAID') {
            const result = await fulfillPaymentOrder(targetId, cfOrder);
            return res.json({
                success: Boolean(result.success),
                status: 'PAID',
                user: result.user,
            });
        }

        res.json({
            success: false,
            status: cfOrder.order_status,
            message: `Payment status is ${cfOrder.order_status}`,
        });
    } catch (err) {
        console.error('[Verify Cashfree Payment Error]', err.response?.data || err.message);
        res.status(500).json({ success: false, message: 'Verification server error' });
    }
});

/**
 * ALL /payments/demo-fulfill
 * Demo / Sandbox simulation endpoint for testing (disabled in production)
 */
router.all('/demo-fulfill', async (req, res) => {
    try {
        if (CASHFREE_ENV === 'production' || process.env.NODE_ENV === 'production') {
            if (PROMOTION_PAYMENT_MODE !== 'demo') {
                return res.status(403).json({ success: false, message: 'Demo fulfillment is disabled in production' });
            }
        }
        const orderId = req.query.orderId || req.body?.orderId || req.query.order_id || req.body?.order_id;
        const subscriptionId = req.query.subscriptionId || req.body?.subscriptionId || req.query.subscription_id || req.body?.subscription_id;
        const origin = req.query.origin || req.body?.origin || '';
        const targetId = orderId || subscriptionId;

        if (!targetId) {
            return res.status(400).json({ success: false, message: 'Missing orderId or subscriptionId' });
        }

        const order = await PaymentOrder.findOne({
            $or: [{ orderId: targetId }, { subscriptionId: targetId }]
        });

        if (!order) {
            return res.status(404).json({ success: false, message: 'Order not found' });
        }

        let result;
        if (order.isRecurring) {
            result = await fulfillSubscription(targetId, { simulated: true, mode: 'demo' });
        } else {
            result = await fulfillPaymentOrder(targetId, { simulated: true, mode: 'demo' });
        }

        if (req.method === 'GET') {
            if (result.success) {
                return res.redirect(`/payments/success?origin=${encodeURIComponent(origin)}&order_id=${encodeURIComponent(targetId)}&type=${order.isRecurring ? 'subscription' : 'credits'}`);
            } else {
                return res.redirect(`/payments/failed?message=${encodeURIComponent(result.message || 'Demo payment failed')}&origin=${encodeURIComponent(origin)}`);
            }
        }

        res.json({ success: result.success, user: result.user });
    } catch (err) {
        console.error('[Demo Fulfill Error]', err);
        if (req.method === 'GET') {
            return res.redirect(`/payments/failed?message=${encodeURIComponent(err.message)}`);
        }
        res.status(500).json({ success: false, message: err.message });
    }
});

/**
 * POST /payments/cashfree-webhook
 * Webhook handler for async notifications from Cashfree (Subscriptions & Orders)
 */
router.post(['/cashfree-webhook', '/webhook'], async (req, res) => {
    try {
        if (!verifyCashfreeWebhookSignature(req)) {
            console.warn('[Cashfree Webhook] Rejected request with invalid or missing signature');
            return res.status(401).json({ status: 'ERROR', message: 'Invalid webhook signature' });
        }

        const eventType = req.body?.type || req.body?.event;
        const eventData = req.body?.data;

        console.log(`[Cashfree Webhook] Verified event received: ${eventType || 'unknown'}`);

        // Handle Subscription Webhook events (fulfillSubscription re-verifies status with Cashfree API)
        const subId = eventData?.subscription?.subscription_id || eventData?.subscription_id || req.body?.subscription_id;
        const subStatus = eventData?.subscription?.subscription_status || eventData?.subscription_status || req.body?.subscription_status;

        if (subId && (subStatus === 'ACTIVE' || subStatus === 'COMPLETED' || eventType === 'SUBSCRIPTION_PAYMENT_SUCCESS' || eventType === 'SUBSCRIPTION_ACTIVATED' || eventType === 'SUBSCRIPTION_CHARGED')) {
            console.log(`[Cashfree Webhook] Verifying & fulfilling subscription ${subId}`);
            await fulfillSubscription(subId, req.body);
            return res.status(200).json({ status: 'OK' });
        }

        // Handle Order Webhook events (fulfillPaymentOrder re-verifies status & amount with Cashfree API)
        const orderId = eventData?.order?.order_id || req.body?.order_id;
        const orderStatus = eventData?.order?.order_status || req.body?.order_status;

        if (orderId && orderStatus === 'PAID') {
            await fulfillPaymentOrder(orderId, req.body);
        }

        res.status(200).json({ status: 'OK' });
    } catch (err) {
        console.error('[Cashfree Webhook Error]', err);
        res.status(500).json({ status: 'ERROR', message: 'Webhook processing failed' });
    }
});

/**
 * GET /payments/success
 */
router.get('/success', (req, res) => {
    const origin = req.query.origin || '';
    const type = req.query.type || '';
    const isSub = type === 'subscription' || Boolean(req.query.subscription_id);
    const title = isSub ? 'Autopay Subscription Activated! 🎉' : 'Payment Successful! 🎉';
    const desc = isSub
        ? 'Your membership is now active with automated renewals and bonus credits credited!'
        : 'Your credits have been added to your account!';

    const redirectButtonHtml = origin
        ? `<a href="${origin}/store" style="display:inline-block; text-decoration:none; background:linear-gradient(135deg, #6366F1, #8B5CF6); color:white; padding:12px 28px; border-radius:10px; font-weight:600; margin-top:20px; box-shadow:0 4px 12px rgba(99, 102, 241, 0.3);">Return to App</a>`
        : `<p style="color: #94A3B8; font-size: 13px; font-style: italic; margin-top: 20px;">You can now close this window and return to the app.</p>`;

    res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title}</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            background: linear-gradient(135deg, #0F172A 0%, #1E293B 100%);
            color: #F8FAFC;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            margin: 0;
        }
        .card {
            background: rgba(30, 41, 59, 0.85);
            border: 1px solid rgba(255, 255, 255, 0.1);
            backdrop-filter: blur(16px);
            border-radius: 20px;
            padding: 40px 28px;
            text-align: center;
            max-width: 400px;
            width: 100%;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4);
        }
        .icon {
            width: 64px;
            height: 64px;
            background: rgba(16, 185, 129, 0.15);
            border: 2px solid #10B981;
            border-radius: 50%;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-size: 32px;
            color: #10B981;
            margin-bottom: 20px;
        }
        h2 { font-size: 22px; color: #FFFFFF; margin-bottom: 8px; font-weight: 700; }
        p { color: #94A3B8; font-size: 14px; margin-bottom: 12px; }
    </style>
</head>
<body>
    <div class="card">
        <div class="icon">✓</div>
        <h2>${title}</h2>
        <p>${desc}</p>
        ${redirectButtonHtml}
    </div>
</body>
</html>
    `);
});

/**
 * GET /payments/failed
 */
router.get('/failed', (req, res) => {
    const message = req.query.message || 'Payment could not be completed.';
    const origin = req.query.origin || '';
    const redirectButtonHtml = origin
        ? `<a href="${origin}/store" style="display:inline-block; text-decoration:none; background:#EF4444; color:white; padding:12px 28px; border-radius:10px; font-weight:600; margin-top:20px; box-shadow:0 4px 12px rgba(239, 68, 68, 0.3);">Return to Store</a>`
        : `<p style="color: #94A3B8; font-size: 13px; font-style: italic; margin-top: 20px;">You can now close this window and return to the app.</p>`;

    res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Payment Failed</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            background: linear-gradient(135deg, #0F172A 0%, #1E293B 100%);
            color: #F8FAFC;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            margin: 0;
        }
        .card {
            background: rgba(30, 41, 59, 0.85);
            border: 1px solid rgba(255, 255, 255, 0.1);
            backdrop-filter: blur(16px);
            border-radius: 20px;
            padding: 40px 28px;
            text-align: center;
            max-width: 400px;
            width: 100%;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4);
        }
        .icon {
            width: 64px;
            height: 64px;
            background: rgba(239, 68, 68, 0.15);
            border: 2px solid #EF4444;
            border-radius: 50%;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-size: 32px;
            color: #EF4444;
            margin-bottom: 20px;
        }
        h2 { font-size: 22px; color: #FFFFFF; margin-bottom: 8px; font-weight: 700; }
        p { color: #94A3B8; font-size: 14px; margin-bottom: 12px; }
    </style>
</head>
<body>
    <div class="card">
        <div class="icon">✗</div>
        <h2>Payment Failed</h2>
        <p>${message}</p>
        ${redirectButtonHtml}
    </div>
</body>
</html>
    `);
});

// =========================================================================
// APPLE IN-APP PURCHASE (iOS StoreKit) VERIFICATION & RESTORE
// =========================================================================
const APPLE_CREDIT_PRODUCT_MAP = {
    'com.leteski.community.credits.starter': 'starter',
    'com.leteski.community.credits.basic': 'basic',
    'com.leteski.community.credits.popular': 'popular',
    'com.leteski.community.credits.pro': 'pro',
    'com.leteski.community.credits.premium': 'premium',
    'com.leteski.community.credits.ultimate': 'ultimate',
};

const APPLE_SUB_PRODUCT_MAP = {
    'com.leteski.community.premium.monthly': 'monthly',
    'com.leteski.community.premium.quarterly': 'quarterly',
    'com.leteski.community.premium.yearly': 'yearly',
};

async function verifyAppleReceiptWithApple(receiptData, expectedProductId, expectedTransactionId) {
    if (!receiptData) {
        return { valid: false, reason: 'Missing Apple transactionReceipt' };
    }
    const payload = {
        'receipt-data': receiptData,
        'exclude-old-transactions': true,
    };
    if (process.env.APPLE_SHARED_SECRET) {
        payload.password = process.env.APPLE_SHARED_SECRET;
    }

    try {
        let res = await axios.post('https://buy.itunes.apple.com/verifyReceipt', payload, {
            timeout: 15000,
        });
        let data = res.data;

        // 21007 = sandbox receipt sent to production URL (normal during Apple App Review)
        if (data && data.status === 21007) {
            res = await axios.post('https://sandbox.itunes.apple.com/verifyReceipt', payload, {
                timeout: 15000,
            });
            data = res.data;
        }

        if (!data || data.status !== 0) {
            return {
                valid: false,
                status: data?.status,
                reason: `Apple receipt verification failed (status ${data?.status ?? 'unknown'})`,
            };
        }

        const bundleId = data.receipt?.bundle_id;
        if (!bundleId || bundleId !== 'com.leteski.community') {
            return { valid: false, reason: `Bundle ID mismatch: ${bundleId || 'missing'}` };
        }

        const receiptTxns = [
            ...(Array.isArray(data.receipt?.in_app) ? data.receipt.in_app : []),
            ...(Array.isArray(data.latest_receipt_info) ? data.latest_receipt_info : []),
        ];

        if (expectedProductId || expectedTransactionId) {
            const matched = receiptTxns.find((tx) => {
                const productOk = !expectedProductId || tx.product_id === expectedProductId;
                const txOk =
                    !expectedTransactionId ||
                    String(tx.transaction_id) === String(expectedTransactionId) ||
                    String(tx.original_transaction_id) === String(expectedTransactionId);
                return productOk && txOk;
            });
            if (!matched) {
                return {
                    valid: false,
                    reason: 'Transaction or product does not match verified Apple receipt',
                };
            }
        }

        return { valid: true, receipt: data };
    } catch (err) {
        console.error('[Apple IAP verifyReceipt Error]', err.message);
        return { valid: false, reason: err.message };
    }
}

async function grantAppleIapEntitlement({ userId, productId, transactionId, receiptData, verifiedPayload = {} }) {
    const cleanTxId = String(transactionId || '').trim();
    if (!cleanTxId) {
        throw new Error('transactionId is required');
    }

    const orderId = `apple_${cleanTxId}`;
    const existing = await PaymentOrder.findOne({ orderId });
    if (existing && existing.status === 'PAID' && existing.creditedAt) {
        const user = await User.findById(existing.userId);
        return { success: true, alreadyCredited: true, user };
    }

    const user = await User.findById(userId);
    if (!user) {
        throw new Error('User not found');
    }

    const creditPkgId = APPLE_CREDIT_PRODUCT_MAP[productId];
    const subTierId = APPLE_SUB_PRODUCT_MAP[productId];

    if (!creditPkgId && !subTierId) {
        throw new Error(`Unknown Apple productId: ${productId}`);
    }

    let amount = 0;
    let purchaseType = 'credits';

    if (creditPkgId) {
        const pkg = creditPackages[creditPkgId];
        const creditsToAdd = pkg.credits + (pkg.bonusCredits || 0);
        amount = pkg.price;
        purchaseType = 'credits';

        user.credits = (user.credits || 0) + creditsToAdd;
        await user.save();

        await PointTransaction.create({
            userId: user._id,
            amount: creditsToAdd,
            type: 'earned',
            source: 'top_up',
            description: `Top-up: Purchased ${pkg.credits} credits${pkg.bonusCredits > 0 ? ` + ${pkg.bonusCredits} bonus` : ''} via Apple In-App Purchase`,
        });
    } else if (subTierId) {
        const tierInfo = premiumTiers[subTierId];
        const now = Date.now();
        const durationMs = (tierInfo.durationDays || 30) * 24 * 60 * 60 * 1000;
        const bonusCreditsToAdd = tierInfo.bonusCredits || tierInfo.monthlyCredits || 50;
        amount = tierInfo.price;
        purchaseType = 'premium';

        const normalizedTier = subTierId === 'yearly' ? 'elite' : subTierId === 'quarterly' ? 'premium' : 'basic';
        user.premiumTier = normalizedTier;
        const currentExpiry =
            user.premiumExpiresAt && new Date(user.premiumExpiresAt).getTime() > now
                ? new Date(user.premiumExpiresAt).getTime()
                : now;
        user.premiumExpiresAt = new Date(currentExpiry + durationMs);
        user.credits = (user.credits || 0) + bonusCreditsToAdd;
        await user.save();

        await PointTransaction.create({
            userId: user._id,
            amount: bonusCreditsToAdd,
            type: 'earned',
            source: 'monthly_subscription',
            description: `Subscribed to ${tierInfo.name} Plan via Apple In-App Purchase (${bonusCreditsToAdd} bonus credits)`,
        });
    }

    await PaymentOrder.findOneAndUpdate(
        { orderId },
        {
            $set: {
                orderId,
                userId: user._id,
                purchaseType,
                packageId: creditPkgId || null,
                tier: subTierId || null,
                duration: subTierId === 'yearly' ? 'yearly' : subTierId ? 'monthly' : null,
                amount,
                currency: 'INR',
                status: 'PAID',
                gateway: 'apple_iap',
                creditedAt: new Date(),
                paymentDetails: { productId, transactionId: cleanTxId, verified: true, ...verifiedPayload },
            },
        },
        { upsert: true, new: true }
    );

    try {
        const { emitToUser, broadcastEvent } = require('../../socket');
        emitToUser(user._id.toString(), 'credits_updated', { userId: user._id, credits: user.credits, newBalance: user.credits });
        emitToUser(user._id.toString(), 'payment_success', { userId: user._id, credits: user.credits, purchaseType });
        emitToUser(user._id.toString(), 'user_updated', user);
        broadcastEvent('user_updated', { userId: user._id, premiumTier: user.premiumTier, credits: user.credits });
    } catch {}

    return { success: true, user };
}

router.post('/apple-iap/verify', async (req, res) => {
    try {
        const authUserId = req.isAdmin ? (req.body?.userId || req.userId) : req.userId;
        const { productId, transactionId, transactionReceipt } = req.body || {};
        if (!authUserId || !productId || !transactionId || !transactionReceipt) {
            return res.status(400).json({ message: 'productId, transactionId, and transactionReceipt are required' });
        }

        const verification = await verifyAppleReceiptWithApple(transactionReceipt, productId, transactionId);
        if (!verification.valid) {
            return res.status(400).json({ message: verification.reason || 'Invalid Apple receipt' });
        }

        const result = await grantAppleIapEntitlement({
            userId: authUserId,
            productId,
            transactionId,
            receiptData: transactionReceipt,
        });

        res.json({
            success: true,
            alreadyCredited: Boolean(result.alreadyCredited),
            credits: result.user?.credits,
            premiumTier: result.user?.premiumTier,
            premiumExpiresAt: result.user?.premiumExpiresAt,
        });
    } catch (err) {
        console.error('[Apple IAP Verify Error]', err);
        res.status(500).json({ message: 'Failed to verify Apple In-App Purchase' });
    }
});

router.post('/apple-iap/restore', async (req, res) => {
    try {
        const authUserId = req.isAdmin ? (req.body?.userId || req.userId) : req.userId;
        const { purchases = [] } = req.body || {};
        if (!authUserId || !Array.isArray(purchases)) {
            return res.status(400).json({ message: 'purchases array is required' });
        }

        let restoredCount = 0;
        let latestUser = null;

        for (const item of purchases) {
            if (!item?.productId || !item?.transactionId || !item?.transactionReceipt) continue;
            if (!APPLE_SUB_PRODUCT_MAP[item.productId]) continue;
            const v = await verifyAppleReceiptWithApple(item.transactionReceipt, item.productId, item.transactionId);
            if (!v.valid) continue;
            const resGrant = await grantAppleIapEntitlement({
                userId: authUserId,
                productId: item.productId,
                transactionId: item.transactionId,
                receiptData: item.transactionReceipt,
            });
            if (resGrant.success && !resGrant.alreadyCredited) {
                restoredCount += 1;
            }
            if (resGrant.user) latestUser = resGrant.user;
        }

        res.json({
            success: true,
            restoredCount,
            credits: latestUser?.credits,
            premiumTier: latestUser?.premiumTier,
            premiumExpiresAt: latestUser?.premiumExpiresAt,
        });
    } catch (err) {
        console.error('[Apple IAP Restore Error]', err);
        res.status(500).json({ message: 'Failed to restore purchases' });
    }
});

module.exports = router;
