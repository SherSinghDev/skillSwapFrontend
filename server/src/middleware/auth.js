const jwt = require('jsonwebtoken');
const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');

function getAdminJwtSecret() {
  const secret = process.env.ADMIN_JWT_SECRET || process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET environment variable is required');
  return secret;
}

function extractToken(req) {
  const authHeader = req.headers?.authorization || '';
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const headerToken = req.headers?.['x-auth-token'] || req.headers?.['x-admin-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  const queryToken = req.query?.token;
  if (typeof queryToken === 'string' && queryToken.trim()) {
    return queryToken.trim();
  }
  return '';
}

function verifyAdminToken(token) {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, getAdminJwtSecret());
    if (
      decoded &&
      decoded.isAdmin === true &&
      (decoded.role === 'superadmin' || decoded.role === 'blog_manager')
    ) {
      return decoded;
    }
  } catch {
    return null;
  }
  return null;
}

async function resolveAuthContext(req) {
  if (req._authResolved) return;
  req._authResolved = true;

  const token = extractToken(req);
  if (!token) return;

  // 1. Check Admin JWT first
  const adminDecoded = verifyAdminToken(token);
  if (adminDecoded) {
    req.admin = adminDecoded;
    req.isAdmin = true;
    return;
  }

  // 2. Check User JWT
  try {
    const decoded = verifyToken(token);
    if (decoded && decoded.userId) {
      const user = await User.findById(decoded.userId)
        .select('_id name email role banStatus isDemo')
        .lean();
      if (user) {
        req.userId = String(user._id);
        req.user = user;
        if (user.role === 'admin') {
          req.isAdmin = true;
        }
      }
    }
  } catch {
    // Invalid or expired token — leave req.userId / req.isAdmin unset
  }
}

async function requireAuth(req, res, next) {
  await resolveAuthContext(req);
  if (!req.userId && !req.isAdmin) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  return next();
}

async function optionalAuth(req, res, next) {
  await resolveAuthContext(req);
  return next();
}

async function requireAdminAuth(req, res, next) {
  await resolveAuthContext(req);
  if (!req.userId && !req.isAdmin) {
    return res.status(401).json({ message: 'Admin authentication required', error: 'Authentication required' });
  }
  if (!req.isAdmin) {
    return res.status(403).json({ message: 'Admin access required', error: 'Forbidden' });
  }
  return next();
}

/**
 * Strict allowlist sanitizer for user objects.
 * Strips passwordHash, email, phone, Aadhaar/identity flags, documentUri,
 * pushToken, blockedUsers, ban/report/review internal data, and credits
 * unless the viewer is the account owner or an admin.
 */
function sanitizeSkillForPublic(skillObj) {
  if (!skillObj || typeof skillObj !== 'object') return skillObj;
  const s = skillObj.toObject ? skillObj.toObject() : { ...skillObj };
  return {
    id: s.id || s._id,
    _id: s._id || s.id,
    title: s.title,
    category: s.category,
    subCategory: s.subCategory || '',
    description: s.description,
    level: s.level,
    pricingModel: s.pricingModel,
    pricePerSession: s.pricePerSession,
    monthlyPrice: s.monthlyPrice,
    promoted: Boolean(s.promoted),
    promoTagline: s.promoTagline,
    certificateStatus: s.certificateStatus,
    userId: s.userId,
    imageUrl: s.imageUrl,
  };
}

function sanitizeUserForViewer(userObj, viewerId, isAdmin = false) {
  if (!userObj) return userObj;
  const plain = userObj.toObject ? userObj.toObject() : { ...userObj };
  const uid = String(plain._id || plain.id || '');
  const isOwner = Boolean(viewerId && uid && String(viewerId) === uid);

  delete plain.passwordHash;
  delete plain.pushToken;
  delete plain.pushTokens;
  delete plain.fcmTokens;

  if (isOwner || isAdmin) {
    return plain;
  }

  // Strict allowlist for public / non-owner viewers
  const publicUser = {
    id: plain.id || plain._id,
    _id: plain._id || plain.id,
    name: plain.name,
    username: plain.username,
    avatarUrl: plain.avatarUrl,
    bio: plain.bio,
    location: plain.location,
    skillsOffered: Array.isArray(plain.skillsOffered)
      ? plain.skillsOffered.map(sanitizeSkillForPublic)
      : [],
    skillsWanted: Array.isArray(plain.skillsWanted) ? plain.skillsWanted : [],
    rating: plain.rating,
    reviewCount: plain.reviewCount,
    totalSwaps: plain.totalSwaps,
    joinedDate: plain.joinedDate,
    premiumTier: plain.premiumTier,
  };

  if (plain.teacherProfile && typeof plain.teacherProfile === 'object') {
    const tp = plain.teacherProfile;
    publicUser.teacherProfile = {
      languages: Array.isArray(tp.languages) ? tp.languages : [],
      qualifications: Array.isArray(tp.qualifications) ? tp.qualifications : [],
      isCertified: Boolean(tp.isCertified),
      yearsTeaching: tp.yearsTeaching,
      careerHistory: tp.careerHistory,
      privateTuition: tp.privateTuition,
      certifications: Array.isArray(tp.certifications)
        ? tp.certifications.map((c) => ({
            id: c.id || c._id,
            title: c.title,
            status: c.status,
          }))
        : [],
    };
  }

  return publicUser;
}

module.exports = {
  extractToken,
  verifyAdminToken,
  resolveAuthContext,
  requireAuth,
  optionalAuth,
  requireAdminAuth,
  sanitizeUserForViewer,
};
