const { Expo } = require('expo-server-sdk');
const mongoose = require('mongoose');
const User = require('../models/User');

const expo = new Expo();
const recentPushCache = new Map();
const PUSH_DEDUPE_WINDOW_MS = 10000;

function isDuplicateRecentPush(uid, payload) {
  const now = Date.now();
  const targetId = payload.data?.swapId || payload.data?.classId || '';
  const key = `${uid}:${payload.title || ''}:${targetId}:${payload.body || ''}`;
  const lastSent = recentPushCache.get(key);
  if (lastSent && now - lastSent < PUSH_DEDUPE_WINDOW_MS) {
    return true;
  }
  recentPushCache.set(key, now);
  if (recentPushCache.size > 500) {
    for (const [k, ts] of recentPushCache.entries()) {
      if (now - ts >= PUSH_DEDUPE_WINDOW_MS) recentPushCache.delete(k);
    }
  }
  return false;
}

/**
 * Normalize an incoming_call or new_notification socket payload into an Expo push payload.
 */
function extractNotificationPushPayload(event, data) {
  if (!data || typeof data !== 'object') return null;

  if (event === 'incoming_call') {
    const modeLabel = data.mode === 'voice' ? 'Voice' : 'Video';
    const meta = data.metadata || {};
    const targetCallId = data.swapId || data.classId || meta.swapId || meta.classId || '';
    const isClass = Boolean(meta.isClass || data.classId || meta.classId);

    return {
      title: data.title || (isClass ? '🔴 Live Class Started' : `Incoming ${modeLabel} Call`),
      body: data.body || `${data.callerName || 'Someone'} started a call. Tap to join!`,
      channelId: 'calls',
      data: {
        ...meta,
        swapId: targetCallId,
        classId: isClass ? targetCallId : meta.classId,
        type: meta.type || (isClass ? 'class-video-call' : 'video-call'),
        mode: data.mode || meta.mode || 'video',
        isClass,
      },
    };
  }

  if (event === 'new_notification') {
    if (!data.title && !data.body) return null;
    const meta = data.metadata || {};
    const isCallAlert = meta.type === 'class-video-call' || meta.type === 'video-call';

    return {
      title: data.title || 'Leteski Notification',
      body: data.body || '',
      channelId: isCallAlert ? 'calls' : 'default',
      data: {
        ...meta,
        category: data.category || 'system',
      },
    };
  }

  return null;
}

/**
 * Send a remote Expo Push Notification (FCM / APNs) to a user by MongoDB userId.
 * Safe and non-throwing: cleans up DeviceNotRegistered tokens automatically.
 */
async function sendPushToUser(userId, payload) {
  try {
    if (!userId || !payload || (!payload.title && !payload.body)) return;
    const uid = String(userId).trim();
    if (!mongoose.Types.ObjectId.isValid(uid)) return;
    if (isDuplicateRecentPush(uid, payload)) return;

    const user = await User.findById(uid).select('pushToken').lean();
    const token = user?.pushToken;
    if (!token || typeof token !== 'string' || !Expo.isExpoPushToken(token)) {
      console.log(`[Push] Skipping push for user ${uid}: no valid Expo pushToken saved`);
      return;
    }

    const messages = [
      {
        to: token,
        sound: 'default',
        title: String(payload.title || 'Leteski'),
        body: String(payload.body || ''),
        data: payload.data || {},
        priority: 'high',
        ttl: 3600,
        channelId: payload.channelId || 'default',
        mutableContent: true,
        _contentAvailable: true,
      },
    ];

    const receiptIds = [];
    const chunks = expo.chunkPushNotifications(messages);
    for (const chunk of chunks) {
      try {
        const tickets = await expo.sendPushNotificationsAsync(chunk);
        for (const ticket of tickets) {
          if (ticket && ticket.status === 'ok' && ticket.id) {
            receiptIds.push(ticket.id);
          } else if (ticket && ticket.status === 'error') {
            console.warn(`[Push] Expo push ticket error for user ${uid}:`, ticket.message, ticket.details);
            if (ticket.details?.error === 'DeviceNotRegistered') {
              await User.updateOne(
                { _id: uid, pushToken: token },
                { $unset: { pushToken: 1 } }
              ).catch(() => {});
            }
          }
        }
      } catch (chunkErr) {
        console.error(`[Push] Failed sending chunk to user ${uid}:`, chunkErr.message || chunkErr);
      }
    }

    if (receiptIds.length > 0) {
      setTimeout(async () => {
        try {
          const receipts = await expo.getPushNotificationReceiptsAsync(receiptIds);
          for (const [receiptId, receipt] of Object.entries(receipts || {})) {
            if (receipt && receipt.status === 'error') {
              console.error(
                `[Push] Delivery receipt error for user ${uid} (${receiptId}):`,
                receipt.message,
                receipt.details
              );
              if (receipt.details?.error === 'DeviceNotRegistered') {
                await User.updateOne(
                  { _id: uid, pushToken: token },
                  { $unset: { pushToken: 1 } }
                ).catch(() => {});
              }
            }
          }
        } catch (receiptErr) {
          console.warn(`[Push] Receipt check failed for user ${uid}:`, receiptErr.message || receiptErr);
        }
      }, 10000);
    }
  } catch (err) {
    console.error('[Push] sendPushToUser error:', err.message || err);
  }
}

module.exports = {
  sendPushToUser,
  extractNotificationPushPayload,
};
