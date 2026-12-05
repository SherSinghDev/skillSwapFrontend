let HMS = null;
try {
  HMS = require('@100mslive/server-sdk');
} catch (e) {
  // SDK optional if not installed
}

function getHmsClient() {
  if (!HMS || !process.env.HMS_ACCESS_KEY || !process.env.HMS_SECRET) {
    return null;
  }
  return new HMS.SDK(process.env.HMS_ACCESS_KEY, process.env.HMS_SECRET);
}

/**
 * Normalize an S3 URL or s3://bucket/path string to its object key path (without bucket or query params).
 */
function extractS3ObjectKey(urlOrPath) {
  if (!urlOrPath || typeof urlOrPath !== 'string') return '';
  const cleaned = urlOrPath.split('?')[0].trim();
  if (!cleaned) return '';

  if (cleaned.startsWith('s3://')) {
    const withoutProto = cleaned.slice(5);
    const firstSlash = withoutProto.indexOf('/');
    return firstSlash >= 0 ? withoutProto.slice(firstSlash + 1).replace(/^\/+/, '') : withoutProto;
  }

  try {
    const parsed = new URL(cleaned);
    return parsed.pathname.replace(/^\/+/, '');
  } catch {
    return cleaned.replace(/^\/+/, '');
  }
}

function extractFilename(urlOrPath) {
  const key = extractS3ObjectKey(urlOrPath);
  if (!key) return '';
  const parts = key.split('/');
  return parts[parts.length - 1] || '';
}

/**
 * Check whether a URL is a directly playable HTTP(S) URL.
 */
function isHttpUrl(rawUrl) {
  return typeof rawUrl === 'string' && /^https?:\/\//i.test(rawUrl.trim());
}

/**
 * Determine whether a stored recording URL needs a fresh pre-signed HTTPS URL
 * (either not an HTTP(S) URL such as s3://..., or an expired pre-signed URL).
 */
function needsPresignedRefresh(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  return !isHttpUrl(rawUrl) || isPresignedUrlExpired(rawUrl);
}

/**
 * Optional env-driven custom S3 upload configuration for hms.rooms.create.
 * Returns undefined when env vars are not set so 100ms Dashboard template settings apply.
 */
function buildRoomRecordingInfo() {
  const bucket = (
    process.env.HMS_RECORDING_S3_BUCKET ||
    process.env.AWS_S3_BUCKET ||
    process.env.S3_BUCKET ||
    'leteski-storage-prod'
  ).trim();
  const accessKey = (
    process.env.HMS_RECORDING_S3_ACCESS_KEY ||
    process.env.AWS_S3_ACCESS_KEY_ID ||
    process.env.AWS_ACCESS_KEY_ID ||
    ''
  ).trim();
  const secretKey = (
    process.env.HMS_RECORDING_S3_SECRET_KEY ||
    process.env.AWS_S3_SECRET_ACCESS_KEY ||
    process.env.AWS_SECRET_ACCESS_KEY ||
    ''
  ).trim();

  if (!bucket || !accessKey || !secretKey) {
    return undefined;
  }

  const region = (
    process.env.HMS_RECORDING_S3_REGION ||
    process.env.AWS_S3_REGION ||
    process.env.AWS_REGION ||
    'us-east-1'
  ).trim();
  const prefix = (process.env.HMS_RECORDING_S3_PREFIX || 'recordings').trim();

  return {
    enabled: true,
    upload_info: {
      type: 's3',
      location: bucket,
      ...(prefix ? { prefix } : {}),
      options: { region },
      credentials: {
        key: accessKey,
        secret: secretKey,
      },
    },
  };
}

/**
 * Determine whether an AWS S3 pre-signed URL has expired (or will expire within 60 seconds).
 */
function isPresignedUrlExpired(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    const amzDate = parsed.searchParams.get('X-Amz-Date');
    const amzExpires = parsed.searchParams.get('X-Amz-Expires');

    if (amzDate && amzExpires) {
      // Format: YYYYMMDDTHHMMSSZ
      const match = amzDate.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
      if (match) {
        const [, y, m, d, hh, mm, ss] = match;
        const signedAtMs = Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss));
        const expiresInMs = Number(amzExpires) * 1000;
        if (!isNaN(signedAtMs) && !isNaN(expiresInMs)) {
          return Date.now() >= signedAtMs + expiresInMs - 60000;
        }
      }
    }

    const legacyExpires = parsed.searchParams.get('Expires');
    if (legacyExpires) {
      const expMs = Number(legacyExpires) * 1000;
      if (!isNaN(expMs)) {
        return Date.now() >= expMs - 60000;
      }
    }
  } catch {
    // Non-URL strings are treated as non-expiring
  }
  return false;
}

/**
 * Match a stored recording against 100ms recording assets for the same room.
 */
function findMatchingAsset(assets, rec) {
  if (!Array.isArray(assets) || assets.length === 0) return null;
  const completedVideoAssets = assets.filter(
    (a) => a && a.type !== 'chat' && (a.status === 'completed' || !a.status)
  );
  if (completedVideoAssets.length === 0) return null;

  if (rec.assetId) {
    const byId = completedVideoAssets.find((a) => a.id === rec.assetId);
    if (byId) return byId;
  }

  const targetKey = extractS3ObjectKey(rec.url);
  const targetFile = extractFilename(rec.url);

  if (targetKey) {
    const byKey = completedVideoAssets.find((a) => {
      const aKey = extractS3ObjectKey(a.path || a.url || '');
      return aKey && (aKey === targetKey || aKey.endsWith(targetKey) || targetKey.endsWith(aKey));
    });
    if (byKey) return byKey;
  }

  if (targetFile) {
    const byFile = completedVideoAssets.find((a) => {
      const aFile = extractFilename(a.path || a.url || '');
      return aFile && aFile === targetFile;
    });
    if (byFile) return byFile;
  }

  // Fallback if only one composite video exists in the room
  const compositeAssets = completedVideoAssets.filter((a) => a.type === 'room-composite' || a.type === 'room-vod');
  if (compositeAssets.length === 1) return compositeAssets[0];
  if (completedVideoAssets.length === 1) return completedVideoAssets[0];

  return null;
}

/**
 * Resolve a fresh pre-signed URL for a single recording entry on a class or swap document.
 * Optionally forces regeneration even if not yet expired.
 */
async function resolveFreshRecordingUrl(hmsRoomId, rec, { force = false, presignDuration = 86400, cachedRoomAssets = null } = {}) {
  if (!rec || !rec.url) {
    return { url: rec?.url || '', assetId: rec?.assetId || '', refreshed: false };
  }

  if (!force && !needsPresignedRefresh(rec.url)) {
    return { url: rec.url, assetId: rec.assetId || '', refreshed: false };
  }

  const hms = getHmsClient();
  if (!hms) {
    return { url: rec.url, assetId: rec.assetId || '', refreshed: false };
  }

  try {
    let targetAssetId = rec.assetId || '';

    if (!targetAssetId && hmsRoomId) {
      let assets = cachedRoomAssets;
      if (!assets) {
        assets = [];
        for await (const asset of hms.recordingAssets.list({ room_id: hmsRoomId })) {
          assets.push(asset);
        }
      }
      const matched = findMatchingAsset(assets, rec);
      if (matched && matched.id) {
        targetAssetId = matched.id;
      }
    }

    if (targetAssetId) {
      const presigned = await hms.recordingAssets.generatePreSignedURL(targetAssetId, presignDuration);
      if (presigned && presigned.url) {
        return {
          url: presigned.url,
          assetId: targetAssetId,
          refreshed: true,
        };
      }
    }
  } catch (err) {
    console.warn(`[HMS Recording Refresh] Failed for room ${hmsRoomId}:`, err.message);
  }

  return { url: rec.url, assetId: rec.assetId || '', refreshed: false };
}

/**
 * Refresh any expired pre-signed recording URLs in a Mongoose document (or array of docs)
 * and persist updated URLs/assetIds back to MongoDB.
 */
async function refreshExpiredRecordingsOnDocs(docs, Model) {
  if (!Array.isArray(docs) || docs.length === 0) return;
  const hms = getHmsClient();
  if (!hms) return;

  const roomAssetsCache = new Map();

  for (const doc of docs) {
    if (!doc || !Array.isArray(doc.recordings) || doc.recordings.length === 0) continue;
    const hmsRoomId = doc.hmsRoomId || '';
    const hasExpired = doc.recordings.some((r) => r && r.url && needsPresignedRefresh(r.url));
    if (!hasExpired) continue;

    if (hmsRoomId && !roomAssetsCache.has(hmsRoomId)) {
      const needsLookup = doc.recordings.some((r) => r && needsPresignedRefresh(r.url) && !r.assetId);
      if (needsLookup) {
        try {
          const assets = [];
          for await (const asset of hms.recordingAssets.list({ room_id: hmsRoomId })) {
            assets.push(asset);
          }
          roomAssetsCache.set(hmsRoomId, assets);
        } catch (err) {
          console.warn(`[HMS Recording List] Failed for room ${hmsRoomId}:`, err.message);
          roomAssetsCache.set(hmsRoomId, []);
        }
      }
    }

    const cachedAssets = hmsRoomId ? roomAssetsCache.get(hmsRoomId) || null : null;
    let changed = false;

    for (const rec of doc.recordings) {
      if (!rec || !rec.url || !needsPresignedRefresh(rec.url)) continue;
      const result = await resolveFreshRecordingUrl(hmsRoomId, rec, {
        force: true,
        presignDuration: 86400,
        cachedRoomAssets: cachedAssets,
      });
      if (result.refreshed && result.url) {
        rec.url = result.url;
        if (result.assetId) rec.assetId = result.assetId;
        changed = true;
      }
    }

    if (changed && Model && doc._id) {
      await Model.updateOne({ _id: doc._id }, { $set: { recordings: doc.recordings } }).catch((err) =>
        console.warn('[HMS Recording DB Update] Error:', err.message)
      );
    }
  }
}

/**
 * Check if a recording URL actually exists in S3/GCS storage using a byte-range GET.
 * (AWS S3 pre-signed URLs for GetObject reject HEAD with 403, whereas Range GET returns 206.)
 */
async function verifyRecordingUrlExists(targetUrl) {
  if (!targetUrl) return { exists: false, status: 400 };
  try {
    const resp = await fetch(targetUrl, {
      method: 'GET',
      headers: { Range: 'bytes=0-1' },
    });
    return {
      exists: resp.status === 200 || resp.status === 206,
      status: resp.status,
    };
  } catch (err) {
    console.warn('[HMS Recording Verify] Range check failed:', err.message);
    // Network issue during probe: allow redirect attempt rather than blocking
    return { exists: true, status: 0 };
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderRecordingUnavailableHtml({ title, recordedAt, hmsRoomId, keyHint, status }) {
  const safeTitle = escapeHtml(title || 'Call Recording');
  const safeDate = recordedAt ? escapeHtml(new Date(recordedAt).toLocaleString()) : 'Unknown';
  const safeRoom = escapeHtml(hmsRoomId || 'N/A');
  const safeKey = escapeHtml(keyHint || '');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Recording Unavailable - Leteski</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 16px; max-width: 560px; width: 100%; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.4); }
    .badge { display: inline-block; background: rgba(239,68,68,0.18); color: #fca5a5; font-size: 12px; font-weight: 700; padding: 5px 10px; border-radius: 999px; margin-bottom: 14px; }
    h1 { font-size: 20px; margin: 0 0 10px; color: #fff; }
    p { font-size: 14px; line-height: 1.6; color: #cbd5e1; margin: 0 0 14px; }
    .meta { background: #0f172a; border: 1px solid #334155; border-radius: 10px; padding: 12px 14px; font-size: 12.5px; color: #94a3b8; word-break: break-all; margin-bottom: 16px; }
    .meta div { margin-bottom: 6px; }
    .meta div:last-child { margin-bottom: 0; }
    strong { color: #e2e8f0; }
    .tip { background: rgba(99,102,241,0.14); border: 1px solid rgba(99,102,241,0.35); border-radius: 10px; padding: 12px 14px; font-size: 13px; color: #c7d2fe; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">Storage Retention Expired (HTTP ${escapeHtml(status || 404)})</span>
    <h1>Recording File No Longer Available</h1>
    <p>This recording link was refreshed through 100ms, but the underlying video/audio file has already been purged from 100ms&apos;s temporary storage bucket due to retention expiry.</p>
    <div class="meta">
      <div><strong>Session:</strong> ${safeTitle}</div>
      <div><strong>Recorded At:</strong> ${safeDate}</div>
      <div><strong>100ms Room ID:</strong> ${safeRoom}</div>
      ${safeKey ? `<div><strong>Storage Object:</strong> ${safeKey}</div>` : ''}
    </div>
    <div class="tip">
      <strong>Tip:</strong> Recent recordings (within 100ms&apos;s retention window) play normally. To keep recordings permanently without expiry, connect your own AWS S3 or GCS bucket in your 100ms Template Storage settings.
    </div>
  </div>
</body>
</html>`;
}

module.exports = {
  getHmsClient,
  isHttpUrl,
  needsPresignedRefresh,
  buildRoomRecordingInfo,
  extractS3ObjectKey,
  extractFilename,
  isPresignedUrlExpired,
  findMatchingAsset,
  resolveFreshRecordingUrl,
  refreshExpiredRecordingsOnDocs,
  verifyRecordingUrlExists,
  renderRecordingUnavailableHtml,
};
