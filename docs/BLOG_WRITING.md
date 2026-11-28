# 博客写作与配图

文章放在 `src/content/blog/`，标签使用：健身、杂学、酱料女皇。分类索引配置在 `src/tags.ts`。

## 普通 Markdown 图片

推荐将图片按文章整理在 `src/assets/blog/<文章名>/`，例如 `src/assets/blog/training/squat.jpg`。
在文章中使用相对路径，Astro 会在构建时处理本地图片并生成尺寸信息：

```md
![深蹲动作的侧面示意](../../assets/blog/training/squat.jpg)
```

说明文字填写图片实际内容。图片自动适配手机，点击可放大，按 Esc 或点击关闭可退出。
已经用 Markdown 链接包裹的图片保留原来的链接行为。

## 带图注的 MDX

文章使用 `.mdx` 扩展名，frontmatter 与 Markdown 相同。在 frontmatter 后写：

```mdx
import BlogFigure from '../../components/BlogFigure.astro';
import squat from '../../assets/blog/training/squat.jpg';

<BlogFigure src={squat} alt="深蹲动作侧视图" caption="记录拍摄日期或图片来源。" />
```

`alt` 必填；图注可选。图片由 Astro 处理，默认延迟加载。
外部图床图片也可用标准 Markdown 链接，但依赖外站可用性，本地图片更适合长期归档。

不需要另建上传后台：保存图片、写 Markdown，然后在网站目录运行 `npm run build`，提交并推送后由 Vercel 发布。
