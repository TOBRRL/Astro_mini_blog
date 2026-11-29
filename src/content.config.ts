import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const blog = defineCollection({
  loader: glob({ base: "./src/content/blog", pattern: "**/[^_]*.{md,mdx}" }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      date: z.coerce.date(),
      updated: z.coerce.date().optional(),
      draft: z.boolean().optional().default(false),
      tags: z.array(z.string()).optional().default([]),
      image: z.optional(image()),
      // Optional fields for 「酱料女皇」 weekly cooking notes
      episode: z.string().optional(),
      cookTime: z.string().optional(),
      cookware: z.string().optional(),
      tip: z.string().optional(),
      ingredients: z.array(z.string()).optional().default([]),
      sauce: z.array(z.string()).optional().default([]),
      review: z.string().optional(),
    }),
});

const notes = defineCollection({
  loader: glob({ base: "./src/content/notes", pattern: "**/[^_]*.{md,mdx}" }),
  schema: z.object({
    date: z.coerce.date(),
    draft: z.boolean().optional().default(false),
  }),
});

const me = defineCollection({
  loader: glob({ base: "./src/content/me", pattern: "*.{md,mdx}" }),
  schema: z.object({
    title: z.string().optional(),
    subtitle: z.string().optional(),
    description: z.string().optional(),
    updated: z.coerce.date().optional(),
  }),
});

export const collections = { blog, notes, me };
