var searchIndexCache = null;
var activeIdx = 0;
var currentMatches = [];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function highlightText(text, terms) {
  if (!terms.length) return escapeHtml(text);
  var pattern = terms
    .map(function (t) {
      return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("|");
  var re = new RegExp("(" + pattern + ")", "gi");
  return escapeHtml(text).replace(re, "<mark>$1</mark>");
}

function buildSnippet(content, terms) {
  if (!content) return "";
  if (!terms.length) {
    return escapeHtml(content.slice(0, 68)) + (content.length > 68 ? "…" : "");
  }
  var lower = content.toLowerCase();
  var pos = -1;
  for (var i = 0; i < terms.length; i++) {
    pos = lower.indexOf(terms[i].toLowerCase());
    if (pos !== -1) break;
  }
  if (pos === -1) pos = 0;
  var start = Math.max(0, pos - 22);
  var end = Math.min(content.length, start + 72);
  var slice = (start > 0 ? "…" : "") + content.slice(start, end) + (end < content.length ? "…" : "");
  return highlightText(slice, terms);
}

async function loadSearchIndex() {
  if (searchIndexCache) return searchIndexCache;
  try {
    var res = await fetch("/blog/search-index.json");
    if (!res.ok) return [];
    searchIndexCache = await res.json();
    return searchIndexCache;
  } catch (_) {
    return [];
  }
}

function bindHeaderControls() {
  // 1. Theme toggle
  document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
    if (btn.dataset.bound === "1") return;
    btn.dataset.bound = "1";
    btn.addEventListener("click", function () {
      var nextDark = !document.documentElement.classList.contains("dark");
      document.documentElement.classList.toggle("dark", nextDark);
      try {
        localStorage.setItem("accire-blog-theme", nextDark ? "dark" : "light");
      } catch (_) {}
      var meta = document.getElementById("folio-theme-color");
      if (meta) meta.setAttribute("content", nextDark ? "#10100F" : "#F5F3EF");
    });
  });

  // 2. Search modal
  var dialog = document.querySelector("[data-search-dialog]");
  var input = document.querySelector("[data-search-input]");
  var listEl = document.querySelector("[data-search-results]");
  var closeBtn = document.querySelector("[data-search-close]");
  if (!dialog || !input || !listEl) return;

  function updateSelectionUI() {
    var rows = listEl.querySelectorAll("li[data-idx]");
    rows.forEach(function (li, i) {
      var sel = i === activeIdx;
      li.classList.toggle("is-selected", sel);
      if (sel) li.scrollIntoView({ block: "nearest" });
    });
  }

  function renderResults(query, items) {
    var terms = query
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    if (!terms.length) {
      currentMatches = items.slice(0, 6);
    } else {
      currentMatches = items
        .map(function (item) {
          var hayTitle = (item.title + " " + item.category + " " + item.code).toLowerCase();
          var hayBody = (item.content || "").toLowerCase();
          var score = 0;
          for (var i = 0; i < terms.length; i++) {
            var t = terms[i].toLowerCase();
            var inTitle = hayTitle.indexOf(t) !== -1;
            var inBody = hayBody.indexOf(t) !== -1;
            if (!inTitle && !inBody) return null;
            if (inTitle) score += 10;
            if (inBody) score += 3;
          }
          return { item: item, score: score };
        })
        .filter(Boolean)
        .sort(function (a, b) {
          return b.score - a.score;
        })
        .slice(0, 8)
        .map(function (r) {
          return r.item;
        });
    }

    activeIdx = 0;
    if (!currentMatches.length) {
      listEl.innerHTML = '<li class="search-empty">未找到匹配内容</li>';
      return;
    }

    listEl.innerHTML = currentMatches
      .map(function (it, idx) {
        return (
          '<li data-idx="' +
          idx +
          '" class="' +
          (idx === 0 ? "is-selected" : "") +
          '">' +
          '<a href="' +
          escapeHtml(it.url) +
          '" class="search-item-link">' +
          '<div class="search-item-top">' +
          '<span class="search-item-code">' +
          escapeHtml(it.code) +
          "</span>" +
          '<span class="search-item-title">' +
          highlightText(it.title, terms) +
          "</span>" +
          '<span class="search-item-cat">' +
          escapeHtml(it.category) +
          "</span>" +
          "</div>" +
          '<p class="search-item-snip">' +
          buildSnippet(it.content, terms) +
          "</p>" +
          "</a>" +
          "</li>"
        );
      })
      .join("");

    listEl.querySelectorAll("li[data-idx]").forEach(function (li) {
      li.addEventListener("mouseenter", function () {
        activeIdx = Number(li.getAttribute("data-idx") || 0);
        updateSelectionUI();
      });
      li.addEventListener("click", function () {
        dialog.close();
      });
    });
  }

  async function openSearch() {
    if (!dialog.open) dialog.showModal();
    input.focus();
    input.select();
    var data = await loadSearchIndex();
    renderResults(input.value, data);
  }

  document.querySelectorAll("[data-search-open]").forEach(function (btn) {
    if (btn.dataset.bound === "1") return;
    btn.dataset.bound = "1";
    btn.addEventListener("click", openSearch);
  });

  if (dialog.dataset.bound !== "1") {
    dialog.dataset.bound = "1";
    input.addEventListener("input", async function () {
      var data = await loadSearchIndex();
      renderResults(input.value, data);
    });

    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (currentMatches.length) {
          activeIdx = (activeIdx + 1) % currentMatches.length;
          updateSelectionUI();
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (currentMatches.length) {
          activeIdx = (activeIdx - 1 + currentMatches.length) % currentMatches.length;
          updateSelectionUI();
        }
      } else if (e.key === "Enter") {
        if (currentMatches[activeIdx]) {
          e.preventDefault();
          var targetUrl = currentMatches[activeIdx].url;
          dialog.close();
          window.location.href = targetUrl;
        }
      }
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        dialog.close();
      });
    }

    dialog.addEventListener("click", function (e) {
      if (e.target === dialog) dialog.close();
    });
  }

  if (!window.__accireSearchKeyBound) {
    window.__accireSearchKeyBound = true;
    window.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        var dlg = document.querySelector("[data-search-dialog]");
        if (dlg && dlg.open) {
          dlg.close();
        } else {
          openSearch();
        }
      }
    });
  }
}

bindHeaderControls();
document.addEventListener("astro:page-load", bindHeaderControls);
