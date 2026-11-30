import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const usesMdPath = path.join(rootDir, "src", "content", "me", "uses.md");
const cachePath = path.join(rootDir, "src", "content", "me", "goods-cache.json");

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const BLOCKED_DOMAINS =
  /googleusercontent|youtube|blogspot|zdmimg|hdslb|taobao|tmall|pddpic|1688|dealmoon/i;

async function findCleanProductPng(title) {
  for (const transparentOnly of [true, false]) {
    const filter = transparentOnly ? "&qft=+filterui:photo-transparent" : "";
    const q = transparentOnly ? `${title} png` : `${title} 产品图`;
    const searchUrl = `https://cn.bing.com/images/search?q=${encodeURIComponent(q)}${filter}&form=HDRSC2`;

    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 7000);
      const res = await fetch(searchUrl, {
        headers: {
          "User-Agent": UA,
          "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
          Cookie: "SRCHHPGUSR=ADLT=OFF",
        },
        signal: ctrl.signal,
      });
      clearTimeout(t);
      if (!res.ok) continue;
      const html = await res.text();
      const candidates = [...html.matchAll(/murl&quot;:&quot;(https?:\/\/[^&]+?)&quot;/g)]
        .map((m) => m[1].replace(/\\u0026/g, "&"))
        .filter((u) => !BLOCKED_DOMAINS.test(u));

      for (const candidate of candidates.slice(0, 8)) {
        try {
          const ic = new AbortController();
          const it = setTimeout(() => ic.abort(), 5000);
          const ir = await fetch(candidate, {
            headers: { "User-Agent": UA, Referer: "" },
            signal: ic.signal,
          });
          clearTimeout(it);
          const ct = ir.headers.get("content-type") || "";
          if (!ir.ok || !ct.startsWith("image/")) continue;
          const buf = await ir.arrayBuffer();
          if (buf.byteLength >= 4500 && buf.byteLength <= 1800000) {
            return candidate;
          }
        } catch {}
      }
    } catch {}
  }
  return "";
}

async function main() {
  if (!fs.existsSync(usesMdPath)) return;

  let cache = {};
  if (fs.existsSync(cachePath)) {
    try {
      cache = JSON.parse(fs.readFileSync(cachePath, "utf8"));
    } catch {
      cache = {};
    }
  }

  const raw = fs
    .readFileSync(usesMdPath, "utf8")
    .replace(/^---[\s\S]*?---/, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  const tasks = [];
  for (const rawLine of raw.split(/\r?\n/)) {
    // 跳过缩进的组合子部件行（如 "  - CPU | AMD 7950X | 2024.09.16"）
    if (/^\s{2,}[-*]\s+/.test(rawLine)) continue;
    const line = rawLine.trim();
    if (!line.startsWith("- ") && !line.startsWith("* ")) continue;

    const parts = line
      .slice(2)
      .split("|")
      .map((s) => s.trim())
      .map((s) => (s === "—" || s === "-" ? "" : s));

    const rawFirst = parts[0] || "";
    const mdLink = rawFirst.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    const title = mdLink ? mdLink[1].trim() : rawFirst;
    if (!title || title.startsWith("待补充")) continue;

    const hasAmountCol = parts.length >= 5 || /^[¥￥]/.test(parts[2] || "");
    const explicitImg = hasAmountCol ? (parts[4] || "") : (parts[3] || "");
    if (explicitImg) continue;

    if (cache[title]) continue;
    tasks.push(title);
  }

  if (!tasks.length) return;

  let updated = false;
  for (const title of tasks) {
    const found = await findCleanProductPng(title);
    if (found) {
      cache[title] = found;
      updated = true;
      console.log(`[goods] ✓ ${title} -> ${found}`);
    } else {
      console.log(`[goods] - ${title} (no clean match, using fallback card)`);
    }
  }

  if (updated) {
    fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2) + "\n", "utf8");
  }
}

main();
