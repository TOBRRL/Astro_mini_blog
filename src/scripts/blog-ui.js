import "./blog-header.js";

const backButton = document.querySelector("[data-backtop]");
const readProgress = document.querySelector("[data-read-progress]");
const buttonProgress = document.querySelector("[data-backtop-progress]");
const expMeter = document.querySelector("[data-exp-meter]");
const expCode = document.querySelector("[data-exp-code]");
const expRem = document.querySelector("[data-exp-rem]");
const totalMin = Number(expMeter?.getAttribute("data-total-min") || "1");
let scrollFramePending = false;

function updateScrollState() {
  scrollFramePending = false;
  const top = window.scrollY;
  const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
  const ratio = height > 40 ? Math.min(1, Math.max(0, top / height)) : 0;
  const progress = (ratio * 100).toFixed(1) + "%";
  if (readProgress) readProgress.style.width = height > 120 ? progress : "0%";
  if (buttonProgress) buttonProgress.style.width = progress;
  backButton?.classList.toggle("is-visible", top > 280);

  if (expMeter && expCode && expRem) {
    const isFin = height <= 40 || ratio >= 0.98;
    expMeter.classList.toggle("is-fin", isFin);
    if (isFin) {
      expCode.textContent = "读毕";
      expRem.textContent = "全文完";
    } else {
      const pct = String(Math.round(ratio * 100)).padStart(2, "0");
      const leftMin = Math.max(1, Math.ceil(totalMin * (1 - ratio)));
      expCode.textContent = `读至 ${pct}%`;
      expRem.textContent = `剩 ${leftMin} min`;
    }
  }
}

function scheduleScrollUpdate() {
  if (scrollFramePending) return;
  scrollFramePending = true;
  requestAnimationFrame(updateScrollState);
}

for (const button of document.querySelectorAll("[data-backtop], [data-scroll-top]")) {
  button.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
}
window.addEventListener("scroll", scheduleScrollUpdate, { passive: true });
window.addEventListener("resize", scheduleScrollUpdate);
document.addEventListener("visibilitychange", () => {
  document.documentElement.classList.toggle("is-tab-hidden", document.hidden);
});
updateScrollState();

// Only warm the documents offered by the current menus. Images and other page
// resources load normally when the reader actually follows the link.
function prefetchMenus() {
  const connection = navigator.connection;
  if (document.hidden || !navigator.onLine || connection?.saveData || /2g/.test(connection?.effectiveType)) return;

  const seen = new Set([location.href.split("#")[0]]);
  const supportsPrefetch = document.createElement("link").relList.supports("prefetch");
  for (const anchor of document.querySelectorAll(".folio-header a[href], .me-mob-tabs a[href], .me-rail-nav a[href]")) {
    if (anchor.origin !== location.origin || seen.has(anchor.href)) continue;
    seen.add(anchor.href);
    if (supportsPrefetch) {
      const link = document.createElement("link");
      link.rel = "prefetch";
      link.href = anchor.href;
      document.head.append(link);
    } else {
      fetch(anchor.href, { priority: "low" }).catch(() => {});
    }
  }
}

if ("requestIdleCallback" in window) {
  window.requestIdleCallback(prefetchMenus, { timeout: 1200 });
} else {
  setTimeout(prefetchMenus, 0);
}

// Auto-expand folded <details> sections when printing / saving PDF, then restore
let closedBeforePrint = [];
window.addEventListener("beforeprint", () => {
  closedBeforePrint = Array.from(document.querySelectorAll(".folio-prose details:not([open])"));
  for (const d of closedBeforePrint) d.open = true;
});
window.addEventListener("afterprint", () => {
  for (const d of closedBeforePrint) d.open = false;
  closedBeforePrint = [];
});
