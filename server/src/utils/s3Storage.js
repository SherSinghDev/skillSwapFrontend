const path = require('path');
const multer = require('multer');
const {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const ALLOWED_UPLOAD_FOLDERS = new Set([
  'avatars',
  'certificates',
  'classes',
  'courses',
  'attachments',
  'verifications',
]);

let cachedClient = null;
let cachedClientSignature = '';

function getS3Config() {
  const bucket = (
    process.env.AWS_S3_BUCKET ||
    process.env.S3_BUCKET ||
    'leteski-storage-prod'
  ).trim();

  const region = (
    process.env.AWS_S3_REGION ||
    process.env.S3_REGION ||
    process.env.AWS_REGION ||
    process.env.AWS_DEFAULT_REGION ||
    'us-east-1'
  ).trim();

  const accessKeyId = (
    process.env.AWS_S3_ACCESS_KEY_ID ||
    process.env.AWS_ACCESS_KEY_ID ||
    ''
  ).trim();

  const secretAccessKey = (
    process.env.AWS_S3_SECRET_ACCESS_KEY ||
    process.env.AWS_SECRET_ACCESS_KEY ||
    ''
  ).trim();

  return { bucket, region, accessKeyId, secretAccessKey };
}

/**
 * Returns a shared S3Client configured with explicit env keys if provided,
 * or EC2 IAM Instance Profile credentials automatically when keys are omitted.
 */
function getS3Client() {
  const { region, accessKeyId, secretAccessKey } = getS3Config();
  const signature = `${region}:${accessKeyId ? 'key' : 'iam'}`;

  if (!cachedClient || cachedClientSignature !== signature) {
    const clientConfig = { region };
    if (accessKeyId && secretAccessKey) {
      clientConfig.credentials = { accessKeyId, secretAccessKey };
    }
    cachedClient = new S3Client(clientConfig);
    cachedClientSignature = signature;
  }

  return cachedClient;
}

/**
 * Create a Multer middleware storing uploaded files in memory for direct S3 upload.
 */
function createMemoryUpload({ maxSizeBytes = 15 * 1024 * 1024, fileFilter } = {}) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxSizeBytes },
    ...(typeof fileFilter === 'function' ? { fileFilter } : {}),
  });
}

function buildUploadFilename(originalname, prefix = 'file', fallbackExt = '') {
  const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
  const rawExt = originalname ? path.extname(originalname) : '';
  const safeExt = (rawExt || fallbackExt || '').replace(/[^a-zA-Z0-9.]/g, '');
  return `${prefix}-${uniqueSuffix}${safeExt}`;
}

/**
 * Upload a Multer memory-buffer file to AWS S3 under uploads/<folder>/<filename>.
 * Returns the relative /uploads/<folder>/<filename> path expected by the frontend.
 */
async function uploadMulterFileToS3(file, { folder, prefix = 'file', fallbackExt = '' }) {
  if (!file || !file.buffer) {
    throw new Error('Uploaded file buffer is missing');
  }
  if (!ALLOWED_UPLOAD_FOLDERS.has(folder)) {
    throw new Error(`Invalid upload folder: ${folder}`);
  }

  const { bucket } = getS3Config();
  const client = getS3Client();
  const filename = buildUploadFilename(file.originalname, prefix, fallbackExt);
  const key = `uploads/${folder}/${filename}`;

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype || 'application/octet-stream',
    })
  );

  return {
    bucket,
    key,
    filename,
    url: `/uploads/${folder}/${filename}`,
  };
}

/**
 * Express middleware mounted on /uploads (after express.static for legacy local files)
 * that redirects /uploads/<folder>/<filename> to a short-lived pre-signed S3 URL.
 */
async function s3UploadServeMiddleware(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next();
  }

  const match = req.path.match(/^\/([a-zA-Z0-9_-]+)\/([^/]+)$/);
  if (!match) {
    return next();
  }

  const [, folder, rawFilename] = match;
  if (!ALLOWED_UPLOAD_FOLDERS.has(folder) || rawFilename.includes('..')) {
    return next();
  }

  const filename = decodeURIComponent(rawFilename);
  const { bucket } = getS3Config();
  const client = getS3Client();
  const key = `uploads/${folder}/${filename}`;

  try {
    await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    const signedUrl = await getSignedUrl(
      client,
      new GetObjectCommand({ Bucket: bucket, Key: key }),
      { expiresIn: 3600 }
    );
    return res.redirect(302, signedUrl);
  } catch (err) {
    const status = err?.$metadata?.httpStatusCode;
    if (status === 404 || err?.name === 'NotFound' || err?.name === 'NoSuchKey') {
      return next();
    }
    console.warn(`[S3 Serve] Failed to serve ${key}:`, err?.message || err);
    return next();
  }
}

/**
 * Generate a direct-to-S3 Presigned PUT URL for large course videos/PDFs/thumbnails.
 */
async function createPresignedUploadUrl({
  folder = 'courses',
  filename = 'upload.bin',
  contentType = 'application/octet-stream',
  prefix = 'course',
  expiresIn = 900,
} = {}) {
  if (!ALLOWED_UPLOAD_FOLDERS.has(folder)) {
    throw new Error(`Invalid upload folder: ${folder}`);
  }
  const { bucket } = getS3Config();
  const client = getS3Client();
  const safeName = buildUploadFilename(filename, prefix);
  const key = `uploads/${folder}/${safeName}`;

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType || 'application/octet-stream',
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn });
  return {
    bucket,
    key,
    filename: safeName,
    uploadUrl,
    publicPath: `/uploads/${folder}/${safeName}`,
  };
}

/**
 * Generate a short-lived Presigned GET URL for protected course video/resource streaming.
 */
async function createPresignedGetUrl(key, expiresIn = 7200) {
  if (!key) return '';
  const { bucket } = getS3Config();
  const client = getS3Client();
  const normalizedKey = String(key).replace(/^\/+/, '');
  return getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: bucket, Key: normalizedKey }),
    { expiresIn }
  );
}

/**
 * Stream an S3 object directly (supports HTTP Range requests for video seeking).
 */
async function getS3ObjectStream(key, rangeHeader) {
  const { bucket } = getS3Config();
  const client = getS3Client();
  const normalizedKey = String(key).replace(/^\/+/, '');
  const params = {
    Bucket: bucket,
    Key: normalizedKey,
  };
  if (rangeHeader) {
    params.Range = rangeHeader;
  }
  return client.send(new GetObjectCommand(params));
}

module.exports = {
  ALLOWED_UPLOAD_FOLDERS,
  getS3Config,
  getS3Client,
  createMemoryUpload,
  uploadMulterFileToS3,
  s3UploadServeMiddleware,
  createPresignedUploadUrl,
  createPresignedGetUrl,
  getS3ObjectStream,
};
