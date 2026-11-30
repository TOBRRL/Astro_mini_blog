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

/**
 * Merge preset tags (preserving pinned order & 0-count tags like 酱料女皇)
 * with any new tags discovered dynamically in published posts.
 */
export function collectAllTags(
  posts: BlogEntry[],
  presetNames: readonly string[],
): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const name of presetNames) {
    counts.set(name, 0);
  }
  for (const post of posts) {
    for (const t of post.data.tags ?? []) {
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }
  }

  const presetSet = new Set(presetNames);
  const presetItems = presetNames.map((name) => ({
    name,
    count: counts.get(name) ?? 0,
  }));

  const extraItems = Array.from(counts.entries())
    .filter(([name]) => !presetSet.has(name))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"))
    .map(([name, count]) => ({ name, count }));

  return [...presetItems, ...extraItems];
}

/**
 * Calculate CJK char + English word count and estimated reading minutes (~360 units/min).
 */
export function estimateReadingStats(rawBody = ""): { words: number; minutes: number } {
  const cleaned = rawBody
    .replace(/^---[\s\S]*?---/, "")
    .replace(/```[\s\S]*?```/g, (b) => b.replace(/```\w*/g, " "))
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#>*_~`|\\-]/g, " ");

  const cjk = (cleaned.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length;
  const latin = (
    cleaned
      .replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, " ")
      .match(/[A-Za-z0-9]+/g) || []
  ).length;

  const words = cjk + latin;
  const minutes = Math.max(1, Math.round(words / 360));
  return { words, minutes };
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

export interface CatalogItem {
  title: string;
  meta: string;
  sub: string;
  note: string;
}

export interface CatalogGroup {
  category: string;
  items: CatalogItem[];
}

/**
 * Parse pipe-separated Markdown lists grouped by `## Category`:
 * - For media.md: `- 作品名 | 状态/年份 | 作者/导演/歌手(可省) | 备注(可省)`
 * - For uses.md:  `- 物品名 | 规格/型号(可省) | 用途说明(可省)`
 */
export function parseCatalogMarkdown(
  rawBody = "",
  mode: "media" | "uses" = "media",
): CatalogGroup[] {
  const cleaned = rawBody
    .replace(/^---[\s\S]*?---/, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  const groups: CatalogGroup[] = [];
  let current: CatalogGroup | null = null;

  for (const rawLine of cleaned.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) {
      current = { category: h2[1].trim(), items: [] };
      groups.push(current);
      continue;
    }

    const bullet = line.match(/^[-*]\s+(.+)$/);
    if (bullet) {
      if (!current) {
        current = { category: "归档", items: [] };
        groups.push(current);
      }
      const parts = bullet[1]
        .split("|")
        .map((s) => s.trim())
        .map((s) => (s === "—" || s === "-" ? "" : s));

      const title = parts[0] ?? "";
      if (!title) continue;

      if (mode === "media") {
        // 4 cols: title | meta(status/year) | sub(creator) | note
        // 3 cols: title | meta(status/year) | note
        // 2 cols: title | meta(status/year)
        const meta = parts[1] ?? "";
        const sub = parts.length >= 4 ? (parts[2] ?? "") : "";
        const note = parts.length >= 4 ? (parts[3] ?? "") : (parts[2] ?? "");
        current.items.push({ title, meta, sub, note });
      } else {
        // uses mode:
        // 3+ cols: title | sub(spec) | note
        // 2 cols:  title | note
        const sub = parts.length >= 3 ? (parts[1] ?? "") : "";
        const note = parts.length >= 3 ? (parts[2] ?? "") : (parts[1] ?? "");
        current.items.push({ title, meta: "", sub, note });
      }
    }
  }

  return groups;
}

export interface BookmarkItem {
  title: string;
  url: string;
  domain: string;
  note: string;
}

export interface BookmarkGroup {
  category: string;
  items: BookmarkItem[];
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return url.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0] || url;
  }
}

/**
 * Parse Markdown bookmarks grouped by `## Category`:
 * Supports `- [站点名称](https://...) | 备注` or `- 站点名称 | https://... | 备注`
 */
export function parseBookmarksMarkdown(rawBody = ""): BookmarkGroup[] {
  const cleaned = rawBody
    .replace(/^---[\s\S]*?---/, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  const groups: BookmarkGroup[] = [];
  let current: BookmarkGroup | null = null;

  for (const rawLine of cleaned.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) {
      current = { category: h2[1].trim(), items: [] };
      groups.push(current);
      continue;
    }

    const bullet = line.match(/^[-*]\s+(.+)$/);
    if (!bullet) continue;

    if (!current) {
      current = { category: "常用", items: [] };
      groups.push(current);
    }

    const rawContent = bullet[1].trim();
    const mdLink = rawContent.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)\s*(?:\|\s*(.*))?$/);
    if (mdLink) {
      const title = mdLink[1].trim();
      const url = mdLink[2].trim();
      const note = (mdLink[3] ?? "").trim();
      current.items.push({ title, url, domain: extractDomain(url), note });
      continue;
    }

    const parts = rawContent.split("|").map((s) => s.trim());
    if (parts.length >= 2 && /^https?:\/\//i.test(parts[1])) {
      const title = parts[0];
      const url = parts[1];
      const note = parts[2] ?? "";
      current.items.push({ title, url, domain: extractDomain(url), note });
    }
  }

  return groups;
}

export interface MediaCoverItem {
  title: string;
  creator: string;
  cover: string;
  note: string;
}

export interface MediaYearGroup {
  year: string;
  items: MediaCoverItem[];
}

export interface MediaArchiveCategory {
  category: string;
  unit: string;
  aspect: "poster" | "book" | "square" | "game";
  stamp: string;
  total: number;
  years: MediaYearGroup[];
}

export interface ParsedMediaArchive {
  overviewGroups: CatalogGroup[];
  overviewTotal: number;
  categories: MediaArchiveCategory[];
}

function resolveCoverPath(raw: string): string {
  const s = raw.trim();
  if (!s || s === "-" || s === "—") return "";
  if (/^(https?:\/\/|\/)/i.test(s)) return s;
  return `/covers/${s}`;
}

function inferMediaSpec(cat: string): {
  unit: string;
  aspect: "poster" | "book" | "square" | "game";
  stamp: string;
} {
  if (cat.includes("电影") || cat.includes("影视") || cat.includes("番") || cat.includes("剧")) {
    return { unit: "部", aspect: "poster", stamp: "FILM" };
  }
  if (cat.includes("书") || cat.includes("阅读") || cat.includes("漫")) {
    return { unit: "本", aspect: "book", stamp: "BOOK" };
  }
  if (cat.includes("音乐剧") || cat.includes("舞台")) {
    return { unit: "部", aspect: "square", stamp: "MUSICAL" };
  }
  if (cat.includes("音") || cat.includes("歌") || cat.includes("专") || cat.includes("播客")) {
    return { unit: "张", aspect: "square", stamp: "ALBUM" };
  }
  if (cat.includes("游")) {
    return { unit: "款", aspect: "game", stamp: "GAME" };
  }
  return { unit: "条", aspect: "poster", stamp: "ARCHIVE" };
}

/**
 * Parse `src/content/me/media.md`:
 * - `## 正在进行` -> `overviewGroups` (grouped by medium for the `总览` tab)
 *   Format: `- 分类 | 作品名 | 状态词(在看/在读/在听/在玩) | 作者/导演/歌手(可省) | 备注(可省)`
 * - `## 电影` / `## 书籍` / `## 音乐` / `## 游戏` -> `categories` grouped by `### 2026` / `### 2025`
 *   Format: `- 作品名 | 作者/导演/歌手(可填 -) | 短评备注(可省) | 手动封面链接或编号(可省，默认自动抓取)`
 */
export function parseMediaArchiveMarkdown(
  rawBody = "",
  coverCache: Record<string, string> = {},
): ParsedMediaArchive {
  const cleaned = rawBody
    .replace(/^---[\s\S]*?---/, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  const overviewMap = new Map<string, CatalogItem[]>();
  const rawCats: { category: string; yearMap: Map<string, MediaCoverItem[]> }[] = [];

  let sectionMode: "none" | "overview" | "category" = "none";
  let activeCat: { category: string; yearMap: Map<string, MediaCoverItem[]> } | null = null;
  let activeYear = "归档";

  for (const rawLine of cleaned.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) {
      const heading = h2[1].trim();
      if (heading === "正在进行" || heading === "总览") {
        sectionMode = "overview";
        activeCat = null;
      } else {
        sectionMode = "category";
        activeCat = { category: heading, yearMap: new Map() };
        rawCats.push(activeCat);
        activeYear = "未分年";
      }
      continue;
    }

    const h3 = line.match(/^###\s+(.+)$/);
    if (h3 && sectionMode === "category") {
      activeYear = h3[1].trim();
      if (activeCat && !activeCat.yearMap.has(activeYear)) {
        activeCat.yearMap.set(activeYear, []);
      }
      continue;
    }

    const bullet = line.match(/^[-*]\s+(.+)$/);
    if (!bullet) continue;

    const parts = bullet[1]
      .split("|")
      .map((s) => s.trim())
      .map((s) => (s === "—" || s === "-" ? "" : s));

    if (sectionMode === "overview") {
      // - 分类 | 作品名 | 状态(在看/在读/在听/在玩) | 创作者(可省) | 备注(可省)
      const groupName = parts[0] || "其他";
      const title = parts[1] || "";
      if (!title) continue;
      const meta = parts[2] || "";
      const sub = parts.length >= 5 ? (parts[3] ?? "") : "";
      const note = parts.length >= 5 ? (parts[4] ?? "") : (parts[3] ?? "");
      if (!overviewMap.has(groupName)) overviewMap.set(groupName, []);
      overviewMap.get(groupName)!.push({ title, meta, sub, note });
    } else if (sectionMode === "category" && activeCat) {
      // Standard 3-col: `- 作品名 | 创作者(可省) | 短评备注(可省)`
      // Optional 4th col (or 3rd col if URL/ID): `| https://...` or `| tt0816692` or `| 413150`
      const title = parts[0] || "";
      if (!title) continue;
      const creator = parts[1] || "";
      const col3 = parts[2] || "";
      const col4 = parts[3] || "";

      const col3IsHint = /^(https?:\/\/|\/|tt\d{6,10}$|\d{3,10}$)/i.test(col3);
      const col4IsHint = /^(https?:\/\/|\/|tt\d{6,10}$|\d{3,10}$)/i.test(col4);
      const manualField = col3IsHint ? col3 : col4IsHint ? col4 : "";
      const note = col3IsHint ? col4 : col3;

      const cacheKey = `${activeCat.category}::${title}::${creator}::${manualField}`;
      const cover = /^(https?:\/\/|\/)/i.test(manualField)
        ? resolveCoverPath(manualField)
        : (coverCache[cacheKey] || "");

      if (!activeCat.yearMap.has(activeYear)) {
        activeCat.yearMap.set(activeYear, []);
      }
      activeCat.yearMap.get(activeYear)!.push({ title, creator, cover, note });
    }
  }

  const overviewGroups: CatalogGroup[] = Array.from(overviewMap.entries()).map(
    ([category, items]) => ({ category, items }),
  );
  const overviewTotal = overviewGroups.reduce((sum, g) => sum + g.items.length, 0);

  const categories: MediaArchiveCategory[] = rawCats.map((c) => {
    const spec = inferMediaSpec(c.category);
    // 年份从新到旧排列（2026 → 2025 → 2024）；每年内部由于 Markdown 按从早到晚记录，展示时反转为从晚到早（最新在最前）
    const yearNum = (y: string) => {
      const n = Number.parseInt(y, 10);
      return Number.isFinite(n) ? n : -1;
    };
    const years: MediaYearGroup[] = Array.from(c.yearMap.entries())
      .filter(([, items]) => items.length > 0)
      .sort(([a], [b]) => yearNum(b) - yearNum(a))
      .map(([year, items]) => ({ year, items: [...items].reverse() }));
    const total = years.reduce((sum, y) => sum + y.items.length, 0);
    return {
      category: c.category,
      unit: spec.unit,
      aspect: spec.aspect,
      stamp: spec.stamp,
      total,
      years,
    };
  });

  return { overviewGroups, overviewTotal, categories };
}

export interface GoodsPart {
  role: string;
  model: string;
  date: string;
  amount: string;
}

export interface GoodsItem {
  title: string;
  url: string;
  date: string;
  amount: string;
  note: string;
  image: string;
  parts: GoodsPart[];
}

export interface GoodsGroup {
  category: string;
  items: GoodsItem[];
}

/**
 * Parse `src/content/me/uses.md` in `immmmm.com/goods/` showcase format:
 * `- 物品名(或 [物品名](https://...)) | 购买日期 | 购买金额 | 一句话体验短评 | 商品图网址(可填 -)`
 * (Also supports 4-col format without amount: `- 物品名 | 购买日期 | 短评 | 商品图网址`)
 * Optional nested 2-space indented bullets define composite sub-components:
 * `  - 部件名 | 型号/说明 | 购买日期(可省) | 购买金额(可省)`
 */
export function parseGoodsMarkdown(
  rawBody = "",
  goodsCache: Record<string, string> = {},
): GoodsGroup[] {
  const cleaned = rawBody
    .replace(/^---[\s\S]*?---/, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  const groups: GoodsGroup[] = [];
  let current: GoodsGroup | null = null;
  let lastItem: GoodsItem | null = null;

  for (const rawLine of cleaned.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith(">")) continue;

    const h2 = trimmed.match(/^##\s+(.+)$/);
    if (h2) {
      current = { category: h2[1].trim(), items: [] };
      groups.push(current);
      lastItem = null;
      continue;
    }

    // Indented sub-bullet -> composite component belonging to `lastItem`
    const subBullet = rawLine.match(/^\s{2,}[-*]\s+(.+)$/);
    if (subBullet && lastItem) {
      const sp = subBullet[1]
        .split("|")
        .map((s) => s.trim())
        .map((s) => (s === "—" || s === "-" ? "" : s));
      const role = sp[0] || "";
      const model = sp[1] || "";
      const date = sp[2] || "";
      const amount = sp[3] || "";
      if (role || model) {
        lastItem.parts.push({ role, model, date, amount });
      }
      continue;
    }

    const bullet = trimmed.match(/^[-*]\s+(.+)$/);
    if (!bullet) continue;

    if (!current) {
      current = { category: "好物", items: [] };
      groups.push(current);
    }

    const parts = bullet[1]
      .split("|")
      .map((s) => s.trim())
      .map((s) => (s === "—" || s === "-" ? "" : s));

    const rawFirst = parts[0] || "";
    if (!rawFirst) continue;

    const mdLink = rawFirst.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    const title = mdLink ? mdLink[1].trim() : rawFirst;
    const url = mdLink ? mdLink[2].trim() : "";

    const date = parts[1] || "";
    const hasAmountCol = parts.length >= 5 || /^[¥￥]/.test(parts[2] || "");
    const amount = hasAmountCol ? (parts[2] || "") : "";
    const note = hasAmountCol ? (parts[3] || "") : (parts[2] || "");
    const rawImg = hasAmountCol ? (parts[4] || "") : (parts[3] || "");
    const image = rawImg ? resolveCoverPath(rawImg) : (goodsCache[title] || "");

    lastItem = { title, url, date, amount, note, image, parts: [] };
    current.items.push(lastItem);
  }

  return groups.filter((g) => g.items.length > 0);
}
