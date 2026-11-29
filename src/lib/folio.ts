import { type CollectionEntry, getCollection } from "astro:content";

export type BlogEntry = CollectionEntry<"blog">;
export type NoteEntry = CollectionEntry<"notes">;

/**
 * Extract calendar { y, m, d } safely for both ISO "YYYY-MM-DD" (UTC midnight)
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

export async function getPublishedPosts(): Promise<BlogEntry[]> {
  const all = await getCollection("blog", ({ data }) => !data.draft);
  return sortPostsDesc(all);
}

export function sortNotesDesc(notes: NoteEntry[]): NoteEntry[] {
  return [...notes].sort((a, b) => {
    const ka = formatFullDate(a.data.date);
    const kb = formatFullDate(b.data.date);
    if (ka !== kb) return kb.localeCompare(ka);
    const diff = b.data.date.valueOf() - a.data.date.valueOf();
    if (diff !== 0) return diff;
    return b.id.localeCompare(a.id, "zh-CN");
  });
}

export async function getPublishedNotes(): Promise<NoteEntry[]> {
  const all = await getCollection("notes", ({ data }) => !data.draft);
  return sortNotesDesc(all);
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

/**
 * Build a map from post.id to episode code (EP.01 .. EP.XX) for 「酱料女皇」 recipes.
 */
export function buildEpisodeMap(posts: BlogEntry[]): Map<string, string> {
  const recipes = sortPostsDesc(posts.filter((p) => p.data.tags.includes("酱料女皇")));
  const total = recipes.length;
  const map = new Map<string, string>();
  recipes.forEach((post, index) => {
    const num = total - index;
    const autoEp = `EP.${String(num).padStart(2, "0")}`;
    map.set(post.id, post.data.episode || autoEp);
  });
  return map;
}

/**
 * Parse "生抽 | 1.5 勺" into { name: "生抽", amount: "1.5 勺" }.
 */
export function parseIngredientLine(line: string): { name: string; amount: string } {
  const idx = line.indexOf("|");
  if (idx === -1) return { name: line.trim(), amount: "" };
  return {
    name: line.slice(0, idx).trim(),
    amount: line.slice(idx + 1).trim(),
  };
}

export function formatFullDate(date: Date): string {
  const { y, m, d } = dateParts(date);
  return `${y}.${m}.${d}`;
}

export function formatShortDate(date: Date): string {
  const { m, d } = dateParts(date);
  return `${m}.${d}`;
}

export function formatYearMonth(date: Date): string {
  const { y, m } = dateParts(date);
  return `${y}.${m}`;
}

export function formatYear(date: Date): string {
  return String(dateParts(date).y);
}
