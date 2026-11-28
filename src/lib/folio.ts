import type { CollectionEntry } from "astro:content";

export type BlogEntry = CollectionEntry<"blog">;

/**
 * Extract calendar { year, month, day } safely for both ISO "YYYY-MM-DD" (UTC midnight)
 * and natural date strings like "Apr 15 2026" (local midnight) across all timezones.
 */
function dateParts(date: Date): { y: number; m: string; d: string } {
  const isUtcMidnight =
    date.getUTCHours() === 0 &&
    date.getUTCMinutes() === 0 &&
    date.getUTCSeconds() === 0;
  const y = isUtcMidnight ? date.getUTCFullYear() : date.getFullYear();
  const m = String((isUtcMidnight ? date.getUTCMonth() : date.getMonth()) + 1).padStart(2, "0");
  const d = String(isUtcMidnight ? date.getUTCDate() : date.getDate()).padStart(2, "0");
  return { y, m, d };
}

/**
 * Sort blog posts newest-first with deterministic tie-breaker.
 */
export function sortPostsDesc(posts: BlogEntry[]): BlogEntry[] {
  return [...posts].sort((a, b) => {
    const ka = formatFullDate(a.data.date);
    const kb = formatFullDate(b.data.date);
    if (ka !== kb) return kb.localeCompare(ka);
    const diff = b.data.date.valueOf() - a.data.date.valueOf();
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id, "zh-CN");
  });
}

/**
 * Build a map from post.id to canonical contact-sheet frame number (#04 .. #01).
 */
export function buildFrameNumberMap(posts: BlogEntry[]): Map<string, string> {
  const sorted = sortPostsDesc(posts);
  const total = sorted.length;
  const map = new Map<string, string>();
  sorted.forEach((post, index) => {
    const num = total - index;
    map.set(post.id, `#${String(num).padStart(2, "0")}`);
  });
  return map;
}

export function formatFullDate(date: Date): string {
  const { y, m, d } = dateParts(date);
  return `${y}.${m}.${d}`;
}

export function formatShortDate(date: Date): string {
  const { m, d } = dateParts(date);
  return `${m}.${d}`;
}

export function formatYear(date: Date): string {
  return String(dateParts(date).y);
}
