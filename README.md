# POS · ACCIRE 联网站点

这是 POS（Personal OS）的联网展示与发布工程，基于 Astro 6。accire.cn 是 POS 的统一网站入口，博客、健身和后续页面是 POS 模块，并非独立产品。

POS 主工程位于 `C:/PersonalOS`；此仓库因历史博客部署保留在 `C:/PersonalOS/sites/accire`，A-OS Body 发布资源在本地启动与构建时自动同步主工程。首页是模块总览，各模块拥有独立路径。

## 本地开发

需要 Node.js >= 22.12.0，使用仓库 package-lock.json：

```sh
npm ci
npm run dev
npm run build
npm run preview
```

## 路由

- `/`：项目总览，使用独立的 `SiteLayout.astro`。
- `/blog/`：文章列表；`/blog/<slug>/`：文章。
- `/blog/tags/`、`/blog/tags/<tag>/`：标签。
- `/blog/rss.xml`：博客订阅。
- `/aosbody/`：独立静态健身应用。
- 旧 `/tags/`、`/tags/<tag>/`、`/rss.xml` 保留跳转。

博客文章继续放在 `src/content/blog/`，博客专用布局为 `src/layouts/Layout.astro`。
根域名配置在 `src/consts.ts`；博客标题与订阅信息仍保持独立。

## 增加项目

1. 在 `src/pages/<项目名>/` 创建 Astro 页面，或在 `public/<项目名>/` 放独立静态应用。
2. 在 `src/projects.ts` 添加入口，首页会自动显示。
3. 独立应用的资源、PWA start_url / scope 和 service worker 应限制到自己的项目路径。
4. 运行构建并检查新入口及原有项目。

## A-OS Body

当前界面来自本机 `C:/PersonalOS/integrations/aos_body`。修改该源目录后，`npm run dev`、`npm run build` 或 `npm run sync:aosbody` 会自动同步七项允许发布的静态资源，注入返回总览入口，并适配 PWA 路径与缓存版本。

托管平台没有 POS 主工程时，构建使用仓库中已同步并提交的静态副本。每次发布前在本机执行构建并提交 public/aosbody 的变更。不会复制凭据或健康快照。
浏览器本地记录、JSON 导入导出及已有界面功能保留；没有复制私人健康数据或本机后端。
迁移到新域名后，原域名的浏览器本地记录不会自动带过来，需要在旧站导出 JSON，再在新站导入。
健康数据桥接目前仍是 PersonalOS 的本机服务，公网版本未接入该后端。
PWA 仅控制 `/aosbody/`，不会接管博客和总览。

## 部署

沿用该仓库的现有静态部署方式，构建命令 `npm run build`，产物目录 `dist`。
`vercel.json` 统一补全尾斜杠，并为旧标签和 RSS 配置永久跳转。
Astro 为旧标签生成静态跳转页；旧 RSS 在其他静态托管环境继续返回订阅内容。
推送 main 后由现有托管集成构建发布；线上状态应以部署结果为准。
