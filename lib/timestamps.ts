/**
 * Safely extracts a comparable timestamp (in milliseconds) from any item:
 * Skill, User, Class, or Swap request.
 *
 * Supports:
 * - createdAt / updatedAt / joinedDate ISO strings or timestamps
 * - Custom ID formats containing timestamp digits (e.g. skill-1732..., class-1732...)
 * - MongoDB 24-character hexadecimal ObjectIds (first 4 bytes = Unix seconds)
 * - Numeric IDs
 */
export function getItemTimestamp(item: any): number {
  if (!item) return 0;

  // 1. Explicit timestamp fields
  if (item.createdAt) {
    const t = new Date(item.createdAt).getTime();
    if (!isNaN(t) && t > 0) return t;
  }
  if (item.updatedAt) {
    const t = new Date(item.updatedAt).getTime();
    if (!isNaN(t) && t > 0) return t;
  }
  if (item.joinedDate) {
    const t = new Date(item.joinedDate).getTime();
    if (!isNaN(t) && t > 0) return t;
  }

  // 2. String ID pattern matching timestamps e.g. skill-1732...
  const rawId = String(item.id || item._id || '');
  const tsMatch = rawId.match(/(?:skill-|class-|user-)?(\d{10,13})/);
  if (tsMatch && tsMatch[1]) {
    const val = Number(tsMatch[1]);
    if (!isNaN(val) && val > 0) {
      return val < 10000000000 ? val * 1000 : val;
    }
  }

  // 3. MongoDB 24-character hex ObjectId (first 8 hex chars = 32-bit Unix seconds)
  if (/^[0-9a-fA-F]{24}$/.test(rawId)) {
    const hex = rawId.substring(0, 8);
    const sec = parseInt(hex, 16);
    if (!isNaN(sec) && sec > 0) {
      return sec * 1000;
    }
  }

  // 4. Pure numeric ID
  const num = Number(rawId);
  if (!isNaN(num) && num > 0) {
    return num;
  }

  return 0;
}

/**
 * Sorts any list of items by newest/latest first based on timestamp and ID.
 */
export function sortByNewestFirst<T>(items: T[]): T[] {
  if (!Array.isArray(items)) return [];
  return [...items].sort((a, b) => getItemTimestamp(b) - getItemTimestamp(a));
}
