import url from '@/constants/backurl';

export const DEFAULT_MOCK_AVATAR = 'data:image/jpeg;base64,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';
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
