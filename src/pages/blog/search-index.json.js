import { getEntry } from "astro:content";
import {
  buildEpisodeMap,
  buildFrameNumberMap,
  formatFullDate,
  getPublishedNotes,
  getPublishedPosts,
  parseBookmarksMarkdown,
  parseGoodsMarkdown,
  parseMediaArchiveMarkdown,
} from "../../lib/folio";

function stripMarkdown(md = "") {
  return md
    .replace(/^---[\s\S]*?---/, "")
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```\w*/g, " "))
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^#{1,6}\s*\+?\s*/gm, "")
    .replace(/[>*_~|#]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function GET() {
  const posts = await getPublishedPosts();
  const notes = await getPublishedNotes();
  const frameMap = buildFrameNumberMap(posts);
  const epMap = buildEpisodeMap(posts);

  const items = [];

  for (const post of posts) {
    const isRecipe = post.data.tags.includes("酱料女皇");
    const code = isRecipe
      ? epMap.get(post.id) || "EP.01"
      : frameMap.get(post.id) || "#01";
    const category = post.data.tags[0] || "文章";
    const extraRecipeText = [
      post.data.tip || "",
      ...(post.data.ingredients || []),
      ...(post.data.sauce || []),
      post.data.review || "",
    ]
      .join(" ")
      .replace(/\|/g, " ");

    const cleanBody = stripMarkdown(`${extraRecipeText} ${post.body || ""}`);

    items.push({
      id: `post:${post.id}`,
      code,
      title: post.data.title,
      category,
      date: formatFullDate(post.data.date),
      url: `/blog/${post.id}/`,
      content: `${post.data.description || ""} ${cleanBody}`.trim(),
    });
  }

  const totalNotes = notes.length;
  notes.forEach((note, idx) => {
    const num = totalNotes - idx;
    const code = `N.${String(num).padStart(2, "0")}`;
    const dateStr = formatFullDate(note.data.date);
    const cleanBody = stripMarkdown(note.body || "");
    items.push({
      id: `note:${note.id}`,
      code,
      title: `${dateStr} 手记`,
      category: "手记",
      date: dateStr,
      url: `/blog/notes/#note-${note.id}`,
      content: cleanBody,
    });
  });

  // Index ME archives (媒体 / 器物 / 书签) so Ctrl+K searches across them too
  const mediaEntry = await getEntry("me", "media");
  if (mediaEntry?.body) {
    const parsedMedia = parseMediaArchiveMarkdown(mediaEntry.body);
    for (const g of parsedMedia.overviewGroups) {
      for (const it of g.items) {
        items.push({
          id: `media:ov:${g.category}:${it.title}`,
          code: "ME",
          title: it.title,
          category: `媒体 · ${it.meta || g.category}`,
          date: "",
          url: "/blog/me/media/",
          content: `${g.category} ${it.sub} ${it.note}`.trim(),
        });
      }
    }
    for (const cat of parsedMedia.categories) {
      for (const yr of cat.years) {
        for (const it of yr.items) {
          items.push({
            id: `media:${cat.category}:${yr.year}:${it.title}`,
            code: yr.year,
            title: it.title,
            category: `媒体 · ${cat.category}`,
            date: yr.year,
            url: `/blog/me/media/?tab=${encodeURIComponent(cat.category)}`,
            content: `${it.creator} ${it.note}`.trim(),
          });
        }
      }
    }
  }

  const usesEntry = await getEntry("me", "uses");
  if (usesEntry?.body) {
    for (const g of parseGoodsMarkdown(usesEntry.body)) {
      for (const it of g.items) {
        items.push({
          id: `uses:${g.category}:${it.title}`,
          code: "ME",
          title: it.title,
          category: `器物 · ${g.category}`,
          date: it.price || "",
          url: "/blog/me/uses/",
          content: `${it.price} ${it.note}`.trim(),
        });
      }
    }
  }

  const linksEntry = await getEntry("me", "links");
  if (linksEntry?.body) {
    for (const g of parseBookmarksMarkdown(linksEntry.body)) {
      for (const it of g.items) {
        items.push({
          id: `link:${g.category}:${it.title}`,
          code: "ME",
          title: it.title,
          category: `书签 · ${g.category}`,
          date: it.domain,
          url: "/blog/me/links/",
          content: `${it.domain} ${it.note}`.trim(),
        });
      }
    }
  }

  return new Response(JSON.stringify(items), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}
