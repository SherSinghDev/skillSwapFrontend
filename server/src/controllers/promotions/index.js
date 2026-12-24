const express = require('express');
const mongoose = require('mongoose');
const Promotion = require('../../models/Promotion');
const User = require('../../models/User');
const Skill = require('../../models/Skill');
const GroupClass = require('../../models/GroupClass');
const ClassEnrollment = require('../../models/ClassEnrollment');
const { broadcastEvent, emitToUser } = require('../../socket');

const router = express.Router();

function notifyPromotionUpdated(promo, action) {
  try {
    const promotionId = String(promo?._id || '');
    const teacherId = String(promo?.teacherId?._id || promo?.teacherId || '');
    const payload = { promotionId, teacherId, action, status: promo?.status };
    broadcastEvent('promotion_updated', payload);
    if (teacherId) emitToUser(teacherId, 'promotion_updated', payload);
  } catch {}
}

const PLAN_VERSION = 'v1';
const isPromotionsEnabled = () => process.env.PROMOTIONS_ENABLED !== 'false';

const PROMOTION_PLANS = [
  {
    id: 'boost',
    version: PLAN_VERSION,
    name: 'Boost',
    durationDays: 7,
    profilePriceInr: Number(process.env.PROMO_BOOST_PROFILE_INR || 99),
    classPriceInr: Number(process.env.PROMO_BOOST_CLASS_INR || 149),
    placements: ['Category'],
    description: 'Featured placement in your matching category.',
  },
  {
    id: 'spotlight',
    version: PLAN_VERSION,
    name: 'Spotlight',
    durationDays: 14,
    profilePriceInr: Number(process.env.PROMO_SPOTLIGHT_PROFILE_INR || 249),
    classPriceInr: Number(process.env.PROMO_SPOTLIGHT_CLASS_INR || 349),
    placements: ['Category', 'Search'],
    description: 'Featured placement in category + search results.',
  },
  {
    id: 'premium',
    version: PLAN_VERSION,
    name: 'Premium',
    durationDays: 30,
    profilePriceInr: Number(process.env.PROMO_PREMIUM_PROFILE_INR || 499),
    classPriceInr: Number(process.env.PROMO_PREMIUM_CLASS_INR || 699),
    placements: ['Category', 'Search', 'Home'],
    description: 'All placements above + Featured on Home.',
  },
];

async function checkTargetEligibility(teacherId, targetType, targetId) {
  const tid = String(teacherId?._id || teacherId || '');
  if (!mongoose.Types.ObjectId.isValid(tid)) {
    return { eligible: false, reason: 'Invalid teacher ID' };
  }
  const teacher = await User.findById(tid).lean();
  if (!teacher) {
    return { eligible: false, reason: 'Teacher profile not found' };
  }
  if (teacher.banStatus && teacher.banStatus !== 'active') {
    return { eligible: false, reason: 'Teacher profile is suspended or banned' };
  }

  if (targetType === 'profile') {
    if (String(targetId) !== tid) {
      return { eligible: false, reason: 'You can only promote your own teacher profile' };
    }
    const hasEmbeddedSkills = Array.isArray(teacher.skillsOffered) && teacher.skillsOffered.length > 0;
    const skillDocsCount = hasEmbeddedSkills ? 1 : await Skill.countDocuments({ userId: tid });
    if (!teacher.name || (!hasEmbeddedSkills && skillDocsCount === 0)) {
      return { eligible: false, reason: 'Profile requires at least one offered skill to be promoted' };
    }
    return { eligible: true };
  }

  if (targetType === 'class') {
    if (!mongoose.Types.ObjectId.isValid(String(targetId))) {
      return { eligible: false, reason: 'Invalid class ID' };
    }
    const cls = await GroupClass.findById(targetId).lean();
    if (!cls) {
      return { eligible: false, reason: 'Class not found' };
    }
    if (String(cls.teacherId) !== tid) {
      return { eligible: false, reason: 'You can only promote classes owned by you' };
    }
    if (cls.status !== 'open') {
      return { eligible: false, reason: 'Class must be open for enrolment' };
    }
    if (cls.maxCapacity > 0) {
      const enrolledCount = await ClassEnrollment.countDocuments({
        classId: cls._id,
        status: 'enrolled',
      });
      if (enrolledCount >= cls.maxCapacity) {
        return { eligible: false, reason: 'Class has no remaining seats available' };
      }
    }
    return { eligible: true };
  }

  return { eligible: false, reason: 'Invalid targetType' };
}

async function syncCampaignLifecycle(promotions) {
  const now = new Date();
  await Promise.all(
    promotions.map(async (promo) => {
      if (promo.status === 'live' && promo.endsAt && new Date(promo.endsAt) <= now) {
        await Promotion.findByIdAndUpdate(promo._id, { $set: { status: 'expired' } });
        promo.status = 'expired';
        notifyPromotionUpdated(promo, 'expired');
        return;
      }

      if (promo.status === 'live') {
        const check = await checkTargetEligibility(promo.teacherId?._id || promo.teacherId, promo.targetType, promo.targetId);
        if (!check.eligible) {
          const remainingMs = promo.endsAt ? Math.max(0, new Date(promo.endsAt).getTime() - now.getTime()) : 0;
          await Promotion.findByIdAndUpdate(promo._id, {
            $set: {
              status: 'paused',
              eligibilityFrozen: true,
              remainingMsFrozen: remainingMs,
              pauseReason: check.reason,
            },
            $push: {
              pauseHistory: { action: 'auto_freeze', reason: check.reason, by: 'system', at: now },
            },
          });
          promo.status = 'paused';
          promo.eligibilityFrozen = true;
          promo.remainingMsFrozen = remainingMs;
          promo.pauseReason = check.reason;
          notifyPromotionUpdated(promo, 'auto_freeze');
        }
      } else if (promo.status === 'paused' && promo.eligibilityFrozen) {
        const check = await checkTargetEligibility(promo.teacherId?._id || promo.teacherId, promo.targetType, promo.targetId);
        if (check.eligible) {
          const nextEndsAt = new Date(now.getTime() + (promo.remainingMsFrozen || 0));
          await Promotion.findByIdAndUpdate(promo._id, {
            $set: {
              status: 'live',
              eligibilityFrozen: false,
              remainingMsFrozen: 0,
              pauseReason: '',
              endsAt: nextEndsAt,
            },
            $push: {
              pauseHistory: { action: 'auto_resume', reason: 'Eligibility restored', by: 'system', at: now },
            },
          });
          promo.status = 'live';
          promo.eligibilityFrozen = false;
          promo.endsAt = nextEndsAt;
          promo.pauseReason = '';
          notifyPromotionUpdated(promo, 'auto_resume');
        }
      }
    })
  );
}

// Helper for 7-day conversion attribution (deduplicated by booking/enrolment ID)
async function attributePromotionConversion({ targetType, targetId, referenceId }) {
  try {
    if (!targetType || !targetId || !referenceId) return false;
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const promo = await Promotion.findOne({
      targetType,
      targetId: String(targetId),
      lastClickedAt: { $gte: sevenDaysAgo },
      conversionRefs: { $ne: String(referenceId) },
    }).sort({ lastClickedAt: -1 });

    if (!promo) return false;
    await Promotion.findByIdAndUpdate(promo._id, {
      $inc: { conversions: 1 },
      $addToSet: { conversionRefs: String(referenceId) },
    });
    notifyPromotionUpdated(promo, 'conversion');
    return true;
  } catch (e) {
    console.error('[Promotion Conversion Attribution Error]', e);
    return false;
  }
}

const getPromotionPaymentMode = () =>
  String(process.env.PROMOTION_PAYMENT_MODE || 'production').trim().toLowerCase() === 'demo'
    ? 'demo'
    : 'production';

// GET /promotions/plans
router.get('/plans', (req, res) => {
  res.json({
    success: true,
    enabled: isPromotionsEnabled(),
    promotionPaymentMode: getPromotionPaymentMode(),
    plans: PROMOTION_PLANS,
  });
});

// POST /promotions — Create pending promotion order (validated on server)
router.post('/', async (req, res) => {
  try {
    if (!isPromotionsEnabled()) {
      return res.status(403).json({ success: false, message: 'Promotions are currently disabled' });
    }
    const { teacherId, targetType, targetId, targetTitle, targetSubtitle, targetImage, targetCategory, planId, paymentReference } = req.body;
    if (!teacherId || !targetType || !targetId || !planId) {
      return res.status(400).json({ success: false, message: 'teacherId, targetType, targetId, and planId are required' });
    }

    const plan = PROMOTION_PLANS.find((p) => p.id === planId);
    if (!plan) {
      return res.status(400).json({ success: false, message: 'Invalid planId' });
    }

    const eligibility = await checkTargetEligibility(teacherId, targetType, targetId);
    if (!eligibility.eligible) {
      return res.status(400).json({ success: false, message: eligibility.reason });
    }

    // Allow one pending or live campaign per target
    const now = new Date();
    const existing = await Promotion.findOne({
      teacherId: new mongoose.Types.ObjectId(teacherId),
      targetType,
      targetId: String(targetId),
      $or: [
        { status: 'pending', createdAt: { $gt: new Date(now.getTime() - 30 * 60 * 1000) } },
        { status: 'live', endsAt: { $gt: now } },
      ],
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'This listing already has an active or pending promotion campaign.',
      });
    }

    const amountInr = targetType === 'profile' ? plan.profilePriceInr : plan.classPriceInr;
    const amountPaise = amountInr * 100;

    const promo = await Promotion.create({
      teacherId: new mongoose.Types.ObjectId(teacherId),
      targetType,
      targetId: String(targetId),
      targetTitle: targetTitle || '',
      targetSubtitle: targetSubtitle || '',
      targetImage: targetImage || '',
      targetCategory: targetCategory || '',
      planId: plan.id,
      planVersion: plan.version,
      planName: plan.name,
      durationDays: plan.durationDays,
      placements: plan.placements,
      amountInr,
      amountPaise,
      status: 'pending',
      paymentReference: paymentReference || '',
    });

    notifyPromotionUpdated(promo, 'created');
    return res.status(201).json({ success: true, promotion: promo });
  } catch (err) {
    console.error('[Create Promotion Error]', err);
    return res.status(500).json({ success: false, message: err.message || 'Failed to create promotion' });
  }
});

// POST /promotions/:id/demo-activate — Demo activation for testing without real payment
router.post('/:id/demo-activate', async (req, res) => {
  try {
    if (getPromotionPaymentMode() !== 'demo') {
      return res.status(403).json({
        success: false,
        message: 'Demo purchase is disabled in production mode.',
      });
    }
    const promo = await Promotion.findById(req.params.id);
    if (!promo) {
      return res.status(404).json({ success: false, message: 'Promotion not found' });
    }
    if (promo.status === 'live') {
      return res.json({ success: true, promotion: promo });
    }
    const now = new Date();
    promo.status = 'live';
    promo.startsAt = now;
    promo.endsAt = new Date(now.getTime() + Number(promo.durationDays || 7) * 24 * 60 * 60 * 1000);
    promo.paymentReference = `DEMO_TEST_${Date.now()}`;
    await promo.save();
    notifyPromotionUpdated(promo, 'demo_activated');
    return res.json({ success: true, promotion: promo });
  } catch (err) {
    console.error('[Demo Activate Promotion Error]', err);
    return res.status(500).json({ success: false, message: err.message || 'Failed to demo-activate promotion' });
  }
});

// POST /promotions/:id/activate-credits — Activate promotion using Leteski Credits (used on iOS)
router.post('/:id/activate-credits', async (req, res) => {
  try {
    const { userId } = req.body || {};
    const promo = await Promotion.findById(req.params.id);
    if (!promo) {
      return res.status(404).json({ success: false, message: 'Promotion not found' });
    }
    if (promo.status === 'live') {
      return res.json({ success: true, promotion: promo });
    }

    const teacherId = userId || String(promo.teacherId);
    const teacher = await User.findById(teacherId);
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const creditsRequired = Math.max(1, Math.ceil(Number(promo.amountInr || 0)));
    if ((teacher.credits || 0) < creditsRequired) {
      return res.status(400).json({
        success: false,
        message: `Insufficient credits. You need ${creditsRequired} credits to activate this promotion.`,
        creditsRequired,
        availableCredits: teacher.credits || 0,
      });
    }

    teacher.credits = (teacher.credits || 0) - creditsRequired;
    await teacher.save();

    const PointTransaction = require('../../models/PointTransaction');
    await PointTransaction.create({
      userId: teacher._id,
      amount: creditsRequired,
      type: 'redeemed',
      source: 'class_taught',
      description: `Activated ${promo.planName} Promotion (${creditsRequired} credits)`,
    });

    const now = new Date();
    promo.status = 'live';
    promo.startsAt = now;
    promo.endsAt = new Date(now.getTime() + Number(promo.durationDays || 7) * 24 * 60 * 60 * 1000);
    promo.paymentReference = `CREDITS_${Date.now()}`;
    await promo.save();

    notifyPromotionUpdated(promo, 'credits_activated');
    try {
      const { emitToUser } = require('../../socket');
      emitToUser(String(teacher._id), 'credits_updated', { userId: teacher._id, credits: teacher.credits });
    } catch {}

    return res.json({ success: true, promotion: promo, newBalance: teacher.credits });
  } catch (err) {
    console.error('[Credits Activate Promotion Error]', err);
    return res.status(500).json({ success: false, message: err.message || 'Failed to activate promotion with credits' });
  }
});

// GET /promotions/me?teacherId=...
router.get('/me', async (req, res) => {
  try {
    const teacherId = req.query.teacherId;
    if (!teacherId || !mongoose.Types.ObjectId.isValid(String(teacherId))) {
      return res.json({ success: true, promotions: [] });
    }
    const promotions = await Promotion.find({ teacherId: new mongoose.Types.ObjectId(String(teacherId)) })
      .sort({ createdAt: -1 })
      .lean();
    await syncCampaignLifecycle(promotions);
    return res.json({ success: true, enabled: isPromotionsEnabled(), promotions });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to fetch promotions' });
  }
});

// GET /promotions/active?placement=Home|Category|Search&targetType=profile|class
router.get('/active', async (req, res) => {
  try {
    if (!isPromotionsEnabled()) {
      return res.json({ success: true, promotions: [] });
    }
    const now = new Date();
    const activePromoQuery = {
      $or: [
        { status: 'live', endsAt: { $gt: now } },
        { status: 'paused', eligibilityFrozen: true },
      ],
    };
    if (req.query.targetType) activePromoQuery.targetType = String(req.query.targetType);
    if (req.query.placement) activePromoQuery.placements = String(req.query.placement);

    // Round-robin rotation: oldest lastServedAt comes first
    const candidates = await Promotion.find(activePromoQuery).sort({ lastServedAt: 1, createdAt: 1 }).lean();
    await syncCampaignLifecycle(candidates);

    const livePromos = [];
    const seenTargets = new Set();
    for (const p of candidates) {
      if (p.status !== 'live') continue;
      const key = `${p.targetType}:${p.targetId}`;
      if (seenTargets.has(key)) continue;
      seenTargets.add(key);
      livePromos.push(p);
    }

    if (livePromos.length > 0) {
      Promotion.updateMany(
        { _id: { $in: livePromos.map((p) => p._id) } },
        { $set: { lastServedAt: now } }
      ).catch(() => {});
      const teacherIds = [...new Set(livePromos.map((p) => String(p.teacherId)).filter(Boolean))];
      const teachers = await User.find({ _id: { $in: teacherIds } }).select('username').lean();
      const usernameById = new Map(teachers.map((t) => [String(t._id), t.username || '']));
      livePromos.forEach((p) => {
        p.teacherUsername = usernameById.get(String(p.teacherId)) || '';
      });
    }

    return res.json({ success: true, promotions: livePromos });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to fetch active promotions' });
  }
});

// POST /promotions/:id/event — Track impression, click, or conversion
router.post('/:id/event', async (req, res) => {
  try {
    const { type, referenceId } = req.body; // 'impression' | 'click' | 'conversion'
    if (!['impression', 'click', 'conversion'].includes(type)) {
      return res.status(400).json({ success: false, message: 'Invalid event type' });
    }

    const now = new Date();
    let updatedPromo = null;
    if (type === 'impression') {
      updatedPromo = await Promotion.findByIdAndUpdate(req.params.id, { $inc: { impressions: 1 } }, { new: true });
    } else if (type === 'click') {
      updatedPromo = await Promotion.findByIdAndUpdate(
        req.params.id,
        { $inc: { clicks: 1 }, $set: { lastClickedAt: now } },
        { new: true }
      );
    } else if (type === 'conversion') {
      const ref = referenceId ? String(referenceId) : '';
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const promo = await Promotion.findById(req.params.id);
      if (!promo) return res.status(404).json({ success: false, message: 'Promotion not found' });
      if (ref && Array.isArray(promo.conversionRefs) && promo.conversionRefs.includes(ref)) {
        return res.json({ success: true, deduplicated: true });
      }
      if (promo.lastClickedAt && promo.lastClickedAt < sevenDaysAgo) {
        return res.json({ success: true, outsideAttributionWindow: true });
      }
      const update = { $inc: { conversions: 1 } };
      if (ref) update.$addToSet = { conversionRefs: ref };
      updatedPromo = await Promotion.findByIdAndUpdate(req.params.id, update, { new: true });
    }

    if (updatedPromo) notifyPromotionUpdated(updatedPromo, type);
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to record event' });
  }
});

// GET /promotions/admin/all — Admin list of all promotions + refund queue
router.get('/admin/all', async (req, res) => {
  try {
    const promotions = await Promotion.find({})
      .populate('teacherId', 'name email avatarUrl username')
      .sort({ createdAt: -1 })
      .lean();
    await syncCampaignLifecycle(promotions);
    return res.json({ success: true, enabled: isPromotionsEnabled(), promotions });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to load admin promotions' });
  }
});

// PATCH /promotions/:id/admin — Admin pause, resume, cancel, or resolve_refund
router.patch('/:id/admin', async (req, res) => {
  try {
    const { action, reason, adminName } = req.body; // 'pause' | 'resume' | 'cancel' | 'resolve_refund'
    const promo = await Promotion.findById(req.params.id);
    if (!promo) return res.status(404).json({ success: false, message: 'Promotion not found' });

    const now = new Date();
    const actor = adminName || 'admin';
    if (action === 'pause' && promo.status === 'live') {
      promo.remainingMsFrozen = promo.endsAt ? Math.max(0, promo.endsAt.getTime() - now.getTime()) : 0;
      promo.status = 'paused';
      promo.eligibilityFrozen = false;
      promo.pauseReason = reason || 'Paused by admin';
      promo.pauseHistory.push({ action: 'pause', reason: promo.pauseReason, by: actor, at: now });
    } else if (action === 'resume' && promo.status === 'paused') {
      promo.endsAt = new Date(now.getTime() + (promo.remainingMsFrozen || 0));
      promo.remainingMsFrozen = 0;
      promo.eligibilityFrozen = false;
      promo.status = 'live';
      promo.pauseReason = '';
      promo.pauseHistory.push({ action: 'resume', reason: reason || 'Resumed by admin', by: actor, at: now });
    } else if (action === 'cancel') {
      const remainingMs = promo.status === 'live' && promo.endsAt
        ? Math.max(0, promo.endsAt.getTime() - now.getTime())
        : (promo.remainingMsFrozen || 0);
      promo.remainingMsFrozen = remainingMs;
      promo.status = 'cancelled';
      promo.eligibilityFrozen = false;
      promo.pauseReason = reason || 'Cancelled by admin';
      promo.refundReviewQueued = remainingMs > 0;
      promo.refundReason = remainingMs > 0 ? `Unused time queued for manual refund review (${Math.ceil(remainingMs / 3600000)}h left)` : '';
      promo.pauseHistory.push({ action: 'cancel', reason: promo.pauseReason, by: actor, at: now });
    } else if (action === 'resolve_refund') {
      promo.refundReviewQueued = false;
      promo.refundReason = reason || 'Manual refund reviewed by admin';
      promo.pauseHistory.push({ action: 'resolve_refund', reason: promo.refundReason, by: actor, at: now });
    }
    await promo.save();
    notifyPromotionUpdated(promo, `admin_${action}`);
    const tid = String(promo.teacherId || '');
    if (tid && ['pause', 'resume', 'cancel', 'resolve_refund'].includes(action)) {
      const titleMap = {
        pause: 'Promotion Paused by Admin',
        resume: 'Promotion Resumed by Admin',
        cancel: 'Promotion Cancelled by Admin',
        resolve_refund: 'Promotion Refund Reviewed',
      };
      emitToUser(tid, 'new_notification', {
        category: 'promotion',
        title: titleMap[action] || 'Promotion Updated',
        body: `${promo.targetTitle || promo.targetType} (${promo.planName})${promo.pauseReason ? ` — ${promo.pauseReason}` : ''}`,
        metadata: { promotionId: String(promo._id), action, link: '/promotions' },
      });
    }
    return res.json({ success: true, promotion: promo });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to update promotion' });
  }
});

module.exports = router;
module.exports.attributePromotionConversion = attributePromotionConversion;
