import url from '@/constants/backurl';

export const DEFAULT_MOCK_AVATAR = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150';
export const MOCK_USER_AVATAR = DEFAULT_MOCK_AVATAR;

const INVALID_VALUES = new Set([
  'null',
  'undefined',
  '[object object]',
  'none',
  'false',
  '0',
  'nan',
  'void',
]);

/**
 * Resolves an image URL to a fully-qualified URI.
 *
 * - If the path starts with `http://`, `https://`, `data:`, `file://`, or `blob:`, return as-is.
 * - If the path starts with `/uploads` or `uploads/` or relative path, prepends the API base URL.
 * - Handles Windows backslashes and whitespace.
 * - If the path is falsy or invalid ('null', 'undefined', etc.), returns the provided fallback or DEFAULT_MOCK_AVATAR.
 */
export function resolveImageUrl(
  path: string | null | undefined,
  fallback?: string,
): string | undefined {
  const defaultFallback = fallback || DEFAULT_MOCK_AVATAR;

  if (!path || typeof path !== 'string') {
    return defaultFallback;
  }

  const trimmed = path.trim();
  if (!trimmed || INVALID_VALUES.has(trimmed.toLowerCase())) {
    return defaultFallback;
  }

  let cleanPath = trimmed.replace(/\\/g, '/');

  // Strip accidental localhost / 127.0.0.1 saved in DB URLs so mobile clients don't hang/timeout
  cleanPath = cleanPath.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?/, '/');

  const lower = cleanPath.toLowerCase();
  if (
    lower === '/null' ||
    lower === '/undefined' ||
    lower.endsWith('/null') ||
    lower.endsWith('/undefined')
  ) {
    return defaultFallback;
  }

  // Already a full external URL, data URI, blob, or file URI
  if (
    cleanPath.startsWith('http://') ||
    cleanPath.startsWith('https://') ||
    cleanPath.startsWith('data:') ||
    cleanPath.startsWith('file://') ||
    cleanPath.startsWith('blob:')
  ) {
    return cleanPath;
  }

  // Prepend API base URL for server uploads or relative paths
  if (cleanPath.startsWith('/uploads')) {
    return `${url}${cleanPath}`;
  }

  if (cleanPath.startsWith('uploads/')) {
    return `${url}/${cleanPath}`;
  }

  if (cleanPath.startsWith('/')) {
    return `${url}${cleanPath}`;
  }

  return `${url}/${cleanPath}`;
}
