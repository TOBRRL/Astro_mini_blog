import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const source = path.resolve(root, "../../integrations/aos_body");
const destination = path.join(root, "public/aosbody");
const files = ["index.html", "manifest.webmanifest", "sw.js", "pos-health.js", "pos-health.css", "icons/icon-192.png", "icons/icon-512.png"];
// Hosting only has this repository: use the committed public snapshot there.
try {
  await access(source);
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  for (const name of files) await access(path.join(destination, name));
  console.log("A-OS Body: using the committed web snapshot (POS source unavailable).");
  process.exit(0);
}
// Read the entire allow-list before changing any destination files.
const assets = new Map(await Promise.all(files.map(async name => [name, await readFile(path.join(source, name))])));
const hash = createHash("sha256");
for (const [name, bytes] of assets) hash.update(name).update(bytes);
const version = hash.digest("hex").slice(0, 16);
const returnLink = '<a href="/" aria-label="返回 ACCIRE 总览" style="display:block;text-align:center;padding:8px;font:14px sans-serif;color:inherit;text-decoration:none">ACCIRE / 返回总览</a>';
let html = assets.get("index.html").toString("utf8");
if (!/<body(?:\s[^>]*)?>/i.test(html)) throw new Error("A-OS Body source has no body element");
html = html.replace(/<body(?:\s[^>]*)?>/i, match => `${match}\n${returnLink}`);
assets.set("index.html", Buffer.from(html));
const manifest = JSON.parse(assets.get("manifest.webmanifest").toString("utf8"));
manifest.start_url = "/aosbody/";
manifest.scope = "/aosbody/";
assets.set("manifest.webmanifest", Buffer.from(JSON.stringify(manifest, null, 2) + "\n"));
let worker = assets.get("sw.js").toString("utf8");
if (!/const CACHE = '[^']+';/.test(worker) || !worker.includes("if (event.request.method !== 'GET') return;")) {
  throw new Error("A-OS Body worker format changed; review web adaptation");
}
worker = worker.replace(/const CACHE = '[^']+';/, `const CACHE = 'accire-aosbody-${version}';`)
  .replace("if (event.request.method !== 'GET') return;", "if (event.request.method !== 'GET') return;\n  if (!event.request.url.startsWith(self.registration.scope)) return;");
assets.set("sw.js", Buffer.from(worker));
let changed = 0;
for (const [name, bytes] of assets) {
  const target = path.join(destination, name);
  let current;
  try { current = await readFile(target); } catch (error) { if (error.code !== "ENOENT") throw error; }
  if (!current?.equals(bytes)) {
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, bytes);
    changed++;
  }
}
console.log(`A-OS Body: synced ${files.length} publish assets, ${changed} changed (${version}).`);
