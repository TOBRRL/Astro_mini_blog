import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const mediaMdPath = path.join(rootDir, "src", "content", "me", "media.md");
const cachePath = path.join(rootDir, "src", "content", "me", "cover-cache.json");

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const WIKI_UA = "AccirePersonalBlog/1.0 (https://accire.cn)";

async function fetchJson(url, customHeaders = {}, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8", ...customHeaders },
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function headOk(url, timeoutMs = 5000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: "HEAD", signal: ctrl.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function optimizeImdbImage(url) {
  if (!url) return "";
  return url.replace(/\._V1_.*?\.jpg$/i, "._V1_QL80_UX320_.jpg");
}

function optimizeMaoyanImage(url) {
  if (!url) return "";
  const clean = url.replace("/w.h/", "/").split("?")[0];
  return `${clean}?imageMogr2/thumbnail/360x540%3E/quality/82`;
}

async function fetchImdbByTt(ttId) {
  const clean = ttId.trim().toLowerCase();
  const data = await fetchJson(`https://v3.sg.media-imdb.com/suggestion/t/${clean}.json`, {
    "User-Agent": BROWSER_UA,
  });
  const hit = data?.d?.find((x) => x.id === clean) || data?.d?.[0];
  return optimizeImdbImage(hit?.i?.imageUrl || "");
}

async function searchImdbByEnglishQuery(enTitle, targetYear = null) {
  const clean = enTitle
    .replace(/[！!？?：:，,]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  if (!clean) return "";
  const firstChar = /^[a-z0-9]/.test(clean) ? clean[0] : "x";
  const sug = await fetchJson(
    `https://v3.sg.media-imdb.com/suggestion/${firstChar}/${encodeURIComponent(clean)}.json`,
    { "User-Agent": BROWSER_UA },
  );
  const list = (sug?.d || []).filter((d) => d?.i?.imageUrl && /^tt\d+$/i.test(d.id || ""));
  if (!list.length) return "";

  if (targetYear) {
    const exactYr = list.find(
      (d) =>
        d.l?.toLowerCase().replace(/[^a-z0-9]/g, "") === clean.replace(/[^a-z0-9]/g, "") &&
        Math.abs(Number(d.y || 0) - targetYear) <= 2,
    );
    if (exactYr) return optimizeImdbImage(exactYr.i.imageUrl);

    const nearYr = list.find((d) => Math.abs(Number(d.y || 0) - targetYear) <= 2);
    if (nearYr) return optimizeImdbImage(nearYr.i.imageUrl);
  }

  const exactName = list.find(
    (d) => d.l?.toLowerCase().replace(/[^a-z0-9]/g, "") === clean.replace(/[^a-z0-9]/g, ""),
  );
  if (exactName) return optimizeImdbImage(exactName.i.imageUrl);

  return optimizeImdbImage(list[0].i.imageUrl);
}

/**
 * 1. Movies -> IMDb (via manual tt-ID, Maoyan English-title bridge -> IMDb, Wikidata P345 -> IMDb, or Maoyan CDN fallback)
 */
async function resolveMovieCover(title, creator, manualHint) {
  if (/^tt\d{6,10}$/i.test(manualHint)) {
    return await fetchImdbByTt(manualHint);
  }

  const hasCjk = /[\u4e00-\u9fff]/.test(title);
  let maoyanFallbackImg = "";

  // Bridge A: Exact-label Wikidata -> P345 (IMDb ID) first (prevents Mainland re-release years on classics like 幽灵公主 from matching wrong year)
  if (hasCjk) {
    const searchData = await fetchJson(
      `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(title)}&language=zh&limit=6&format=json`,
      { "User-Agent": WIKI_UA },
    );
    const exactHits = (searchData?.search || []).filter(
      (s) => (s.label || "").trim() === title || (s.match?.text || "").trim() === title,
    );
    const ids = exactHits.map((s) => s.id);
    if (ids.length > 0) {
      const entData = await fetchJson(
        `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${ids.join("|")}&props=claims&format=json`,
        { "User-Agent": WIKI_UA },
      );
      for (const qid of ids) {
        const claims = entData?.entities?.[qid]?.claims;
        // Ensure P31 (instance of) is a film / animated film, not an ancient myth or historical event
        const p345 = claims?.P345?.[0]?.mainsnak?.datavalue?.value;
        if (p345 && /^tt\d+$/i.test(String(p345))) {
          const poster = await fetchImdbByTt(String(p345));
          if (poster) return poster;
        }
      }
    }
  }

  // Bridge B: Maoyan public search gives exact director match + official English title (`enm`) + release year -> IMDb!
  const myData = await fetchJson(
    `https://m.maoyan.com/ajax/search?kw=${encodeURIComponent(title)}&cityId=1&stype=-1`,
    { "User-Agent": BROWSER_UA, Referer: "https://m.maoyan.com/" },
  );
  const myMovies = myData?.movies?.list || [];
  if (myMovies.length > 0) {
    const dirTokens = (creator || "")
      .split(/[/、,，\s]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);

    let best =
      myMovies.find(
        (m) =>
          dirTokens.length > 0 &&
          dirTokens.some((tok) => (m.dir || "").toLowerCase().includes(tok.toLowerCase())),
      ) ||
      myMovies.find((m) => m.nm === title) ||
      myMovies[0];

    if (best?.img) {
      maoyanFallbackImg = optimizeMaoyanImage(best.img);
    }

    const enm = (best?.enm || "").trim();
    const yrMatch = (best?.pubDesc || "").match(/\b(19\d{2}|20\d{2})\b/);
    const pubYr = yrMatch ? Number(yrMatch[1]) : null;

    if (enm && /[a-z0-9]/i.test(enm)) {
      // For classic re-releases (e.g. Memento / Princess Mononoke), try exact English title without re-release year constraint too
      const byEnYr = await searchImdbByEnglishQuery(enm, pubYr);
      if (byEnYr) return byEnYr;
      const byEnAny = await searchImdbByEnglishQuery(enm, null);
      if (byEnAny) return byEnAny;
    }
  }

  // Bridge B: Wikidata -> P345 (IMDb ID)
  if (hasCjk || /^\d+$/.test(title)) {
    const searchData = await fetchJson(
      `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(title)}&language=zh&limit=6&format=json`,
      { "User-Agent": WIKI_UA },
    );
    const ids = (searchData?.search || []).map((s) => s.id);
    if (ids.length > 0) {
      const entData = await fetchJson(
        `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${ids.join("|")}&props=claims&format=json`,
        { "User-Agent": WIKI_UA },
      );
      for (const qid of ids) {
        const tt = entData?.entities?.[qid]?.claims?.P345?.[0]?.mainsnak?.datavalue?.value;
        if (tt && /^tt\d+$/i.test(String(tt))) {
          const poster = await fetchImdbByTt(String(tt));
          if (poster) return poster;
        }
      }
    }
  }

  // Bridge C: Direct IMDb suggestion for ASCII / numeric titles (e.g. "731", "Alien Romulus")
  if (!hasCjk) {
    const byDirect = await searchImdbByEnglishQuery(`${title} ${creator || ""}`.trim(), null);
    if (byDirect) return byDirect;
  }

  // Fallback D: Maoyan theatrical poster CDN (`p0.pipi.cn`, supports empty Referer) if IMDb has no entry yet
  return maoyanFallbackImg;
}

/**
 * 2. Books -> WeRead (微信读书公开搜索接口 + /t6_ 高清封面升级)
 */
async function resolveBookCover(title, creator) {
  const kw = title.trim();
  const data = await fetchJson(
    `https://weread.qq.com/web/search/global?keyword=${encodeURIComponent(kw)}&maxIdx=0&fragmentSize=120&count=8`,
    { "User-Agent": BROWSER_UA },
  );
  const books = (data?.books || []).map((b) => b?.bookInfo).filter((b) => b?.cover);
  if (!books.length) return "";

  let chosen = books[0];
  if (creator) {
    const cLower = creator.toLowerCase();
    const byAuthor = books.find((b) => (b.author || "").toLowerCase().includes(cLower));
    if (byAuthor) chosen = byAuthor;
  }

  const rawCover = String(chosen.cover);
  const hdCover = rawCover.replace(/\/s_([^/]+)$/, "/t6_$1");
  if (hdCover !== rawCover && (await headOk(hdCover))) {
    return hdCover;
  }
  return rawCover;
}

/**
 * 3. Games -> Steam (Store Search API + Wikidata P1733 Steam AppID bridge for Chinese aliases)
 */
async function buildSteamCoverFromAppId(appId) {
  // Newer Steam apps store their 600x900 portrait capsule under a hashed path; ask the official
  // IStoreBrowseService for the exact asset filename (localized schinese art when available).
  const input = {
    ids: [{ appid: Number(appId) }],
    context: { language: "schinese", country_code: "CN" },
    data_request: { include_assets: true },
  };
  const data = await fetchJson(
    `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`,
    { "User-Agent": BROWSER_UA },
  );
  const assets = data?.response?.store_items?.[0]?.assets;
  if (assets?.asset_url_format && assets?.library_capsule) {
    return `https://shared.fastly.steamstatic.com/store_item_assets/${assets.asset_url_format.replace("${FILENAME}", assets.library_capsule)}`;
  }

  const vertical = `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/library_600x900.jpg`;
  if (await headOk(vertical)) return vertical;
  return `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`;
}

async function resolveGameCover(title, creator, manualHint) {
  if (/^\d{3,10}$/.test(manualHint)) {
    return await buildSteamCoverFromAppId(manualHint);
  }

  // 1) Try Wikidata P1733 first for pure Chinese nicknames whose Steam store title is English-only (e.g. 传说之下 -> Undertale 391540, 小丑牌 -> Balatro 2379780)
  const hasCjk = /[\u4e00-\u9fff]/.test(title);
  if (hasCjk) {
    const searchData = await fetchJson(
      `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(title)}&language=zh&limit=5&format=json`,
      { "User-Agent": WIKI_UA },
    );
    const ids = (searchData?.search || []).map((s) => s.id);
    if (ids.length > 0) {
      const entData = await fetchJson(
        `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${ids.join("|")}&props=claims|labels&languages=en|zh&format=json`,
        { "User-Agent": WIKI_UA },
      );
      for (const qid of ids) {
        const ent = entData?.entities?.[qid];
        const steamId = ent?.claims?.P1733?.[0]?.mainsnak?.datavalue?.value;
        if (steamId && /^\d+$/.test(String(steamId))) {
          return await buildSteamCoverFromAppId(String(steamId));
        }
      }
    }
  }

  // 2) Direct Steam Store Search (works great for Steam Chinese titles like 阴暗森林, 米塔, 中国式相亲)
  const direct = await fetchJson(
    `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(title)}&l=schinese&cc=CN`,
    { "User-Agent": BROWSER_UA },
  );
  if (direct?.items?.[0]?.id) {
    return await buildSteamCoverFromAppId(direct.items[0].id);
  }

  // 3) Fallback: Steam Store Search with creator included
  if (creator) {
    const withCreator = await fetchJson(
      `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(`${title} ${creator}`)}&l=schinese&cc=CN`,
      { "User-Agent": BROWSER_UA },
    );
    if (withCreator?.items?.[0]?.id) {
      return await buildSteamCoverFromAppId(withCreator.items[0].id);
    }
  }

  return "";
}

/**
 * 4. Music -> Apple Music (iTunes Search API HK/TW/US/JP -> 600x600bb mzstatic CDN)
 */
async function resolveMusicCover(title, creator) {
  const term = `${title} ${creator || ""}`.trim();
  for (const country of ["hk", "tw", "us", "jp"]) {
    for (const entity of ["album", "song"]) {
      const data = await fetchJson(
        `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=${country}&entity=${entity}&limit=8`,
        { "User-Agent": BROWSER_UA },
      );
      const list = (data?.results || []).filter((r) => r?.artworkUrl100);
      if (!list.length) continue;
      // Prefer full studio albums over "- Single" / "Live" / "Reimagined" when searching albums
      const preferred =
        entity === "album"
          ? list.find((r) => !/\b(single|live|reimagined|karaoke|instrumental)\b/i.test(r.collectionName || "")) ||
            list[0]
          : list[0];
      if (preferred?.artworkUrl100) {
        return String(preferred.artworkUrl100).replace(/\/\d+x\d+bb\./, "/600x600bb.");
      }
    }
  }
  return "";
}

function classifyKind(category) {
  if (category.includes("电影") || category.includes("影视") || category.includes("剧") || category.includes("番")) {
    return "movie";
  }
  if (category.includes("书") || category.includes("阅读")) {
    return "book";
  }
  if (category.includes("音") || category.includes("歌") || category.includes("专")) {
    return "music";
  }
  if (category.includes("游")) {
    return "game";
  }
  return "movie";
}

async function main() {
  if (!fs.existsSync(mediaMdPath)) return;

  let cache = {};
  if (fs.existsSync(cachePath)) {
    try {
      cache = JSON.parse(fs.readFileSync(cachePath, "utf8"));
    } catch {
      cache = {};
    }
  }

  const raw = fs
    .readFileSync(mediaMdPath, "utf8")
    .replace(/^---[\s\S]*?---/, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  let sectionMode = "none";
  let currentCat = "";
  const tasks = [];
  const activeKeys = new Set();

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) {
      const name = h2[1].trim();
      if (name === "正在进行" || name === "总览") {
        sectionMode = "overview";
      } else {
        sectionMode = "category";
        currentCat = name;
      }
      continue;
    }

    if (line.startsWith("### ") || sectionMode !== "category") continue;

    const bullet = line.match(/^[-*]\s+(.+)$/);
    if (!bullet) continue;

    const parts = bullet[1]
      .split("|")
      .map((s) => s.trim())
      .map((s) => (s === "—" || s === "-" ? "" : s));

    const title = parts[0] || "";
    if (!title || title.startsWith("待补充")) continue;

    const creator = parts[1] || "";
    const col3 = parts[2] || "";
    const col4 = parts[3] || "";
    const manualField =
      /^(https?:\/\/|\/|tt\d{6,10}$|\d{3,10}$)/i.test(col3)
        ? col3
        : /^(https?:\/\/|\/|tt\d{6,10}$|\d{3,10}$)/i.test(col4)
          ? col4
          : "";

    if (/^(https?:\/\/|\/)/i.test(manualField)) {
      continue;
    }

    const cacheKey = `${currentCat}::${title}::${creator}::${manualField}`;
    activeKeys.add(cacheKey);
    if (cache[cacheKey]) continue;

    tasks.push({ cacheKey, category: currentCat, title, creator, manualField });
  }

  // Prune removed sample entries from cache so cover-cache.json stays lean
  let updated = false;
  for (const k of Object.keys(cache)) {
    if (!activeKeys.has(k)) {
      delete cache[k];
      updated = true;
    }
  }

  for (const t of tasks) {
    const kind = classifyKind(t.category);
    let url = "";
    if (kind === "movie") url = await resolveMovieCover(t.title, t.creator, t.manualField);
    else if (kind === "book") url = await resolveBookCover(t.title, t.creator);
    else if (kind === "game") url = await resolveGameCover(t.title, t.creator, t.manualField);
    else if (kind === "music") url = await resolveMusicCover(t.title, t.creator);

    if (url) {
      cache[t.cacheKey] = url;
      updated = true;
      console.log(`[covers] ✓ ${t.category} · ${t.title} -> ${url}`);
    } else {
      console.log(`[covers] - ${t.category} · ${t.title} (no match, using typographic cover)`);
    }
  }

  if (updated) {
    fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2) + "\n", "utf8");
  }
}

main();
