// @ts-check

import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import { defineConfig, fontProviders } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import { SITE_URL } from "./src/consts";

// https://astro.build/config
export default defineConfig({
  site: SITE_URL,
  trailingSlash: "ignore",
  redirects: {
    "/blog/tags/markdown": "/blog/tags/杂学/",
    "/blog/tags/身材管理": "/blog/tags/健身/",
    "/blog/tags/健身管理": "/blog/tags/健身/",
    "/blog/now": "/blog/me/",
    "/blog/colophon": "/blog/me/",
    "/tags": "/blog/tags/",
    "/tags/[tag]": "/blog/tags/[tag]",
  },
  integrations: [mdx(), sitemap({ customPages: [new URL("aosbody/", SITE_URL).href] })],
  vite: {
    plugins: [tailwindcss()],
    build: {
      // A prefetched menu document should already contain its small page styles.
      // Larger shared stylesheets and the blog UI script can be cached across pages.
      assetsInlineLimit(file, content) {
        if (file.endsWith(".css")) return content.length <= 9 * 1024;
      },
    },
  },
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: "IBM Plex Sans",
      cssVariable: "--font-sans",
      weights: [400, 500, 600],
      styles: ["normal"],
      subsets: ["latin"],
    },
    {
      provider: fontProviders.fontsource(),
      name: "IBM Plex Mono",
      cssVariable: "--font-mono",
      weights: [400, 600],
      styles: ["normal"],
      subsets: ["latin"],
    },
    {
      provider: fontProviders.fontsource(),
      name: "IBM Plex Serif",
      cssVariable: "--font-serif",
      weights: [400, 600],
      styles: ["normal"],
      subsets: ["latin"],
    },
  ],
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
    shikiConfig: {
      themes: {
        light: "vitesse-light",
        dark: "vitesse-dark",
      },
      defaultColor: false,
    },
  },
});
