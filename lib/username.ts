import type { User } from '@/types';

/**
 * Format a user's canonical @username consistently across the entire platform.
 * Cross-references `allUsers` by user ID if a nested user object is missing `username`.
 */
export function formatUsername(
  user?: { id?: string; _id?: string; username?: string | null; name?: string | null } | null,
  allUsers?: Pick<User, 'id' | 'username' | 'name'>[],
  fallback = '@user'
): string {
  if (!user) return fallback;

  let rawUsername = typeof user.username === 'string' ? user.username.trim() : '';

  if (!rawUsername && Array.isArray(allUsers) && allUsers.length > 0) {
    const uid = String(user.id || user._id || '');
    if (uid) {
      const matched = allUsers.find((u) => String(u.id || (u as any)._id || '') === uid);
      if (matched?.username) {
        rawUsername = String(matched.username).trim();
      }
    }
  }

  if (rawUsername) {
    return rawUsername.startsWith('@') ? rawUsername : `@${rawUsername}`;
  }

  if (user.name && typeof user.name === 'string' && user.name.trim()) {
    return `@${user.name.trim().toLowerCase().replace(/\s+/g, '')}`;
  }

  return fallback;
}
