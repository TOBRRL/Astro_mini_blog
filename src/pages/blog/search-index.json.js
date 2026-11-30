import {
  buildEpisodeMap,
  buildFrameNumberMap,
  formatFullDate,
  getPublishedNotes,
  getPublishedPosts,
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

  return new Response(JSON.stringify(items), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}
