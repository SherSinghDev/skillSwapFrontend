const jwt = require('jsonwebtoken');
const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');

function getAdminJwtSecret() {
  return process.env.ADMIN_JWT_SECRET || process.env.JWT_SECRET || 'leteski-secret-key';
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
 * Strips private fields (email, phone, credits, document URIs, etc.)
 * unless the viewer is the account owner or an admin.
 */
function sanitizeUserForViewer(userObj, viewerId, isAdmin = false) {
  if (!userObj) return userObj;
  const uid = String(userObj._id || userObj.id || '');
  const isOwner = Boolean(viewerId && uid && String(viewerId) === uid);

  const sanitized = { ...userObj };
  delete sanitized.passwordHash;
  delete sanitized.pushToken;
  delete sanitized.pushTokens;
  delete sanitized.fcmTokens;

  if (isOwner || isAdmin) {
    return sanitized;
  }

  // Strip sensitive personal & financial fields from public/peer responses
  delete sanitized.email;
  delete sanitized.phone;
  delete sanitized.credits;
  delete sanitized.premiumExpiresAt;
  delete sanitized.isEmailVerified;
  delete sanitized.isPhoneVerified;
  delete sanitized.banStatus;
  delete sanitized.suspendedUntil;
  delete sanitized.banReason;
  delete sanitized.reportCount;

  if (sanitized.teacherProfile && Array.isArray(sanitized.teacherProfile.certifications)) {
    sanitized.teacherProfile = {
      ...sanitized.teacherProfile,
      certifications: sanitized.teacherProfile.certifications.map((c) => {
        const certCopy = { ...c };
        delete certCopy.documentUri;
        delete certCopy.documentUrl;
        return certCopy;
      }),
    };
  }

  return sanitized;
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
