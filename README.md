# 阿杰の小站（Ajie_grkj）

基于 [Starhiro](https://github.com/Xinghongia) 开源博客项目二次开发的个人博客，**已整体迁移到 Cloudflare 全家桶，零成本运行**。

线上站点：<https://ajcd.cc.cd>

## 部署架构

整套服务只依赖 Cloudflare + GitHub，没有服务器、没有外部数据库：

| 模块 | 技术 | 说明 |
|---|---|---|
| 应用运行时 | **Cloudflare Workers** | Next.js 16 通过 `@opennextjs/cloudflare` 适配 |
| 数据库 | **Cloudflare D1** | SQLite 内核，26 张表，通过 binding `DB` 注入 |
| 对象存储 | **Cloudflare R2** | 图片、音乐、epub/txt/pdf 电子书 |
| 后台管理 | Vue 3 + Vite | 构建产物放在 `public/admin/`，随站点一起发布 |
| 认证 | GitHub OAuth | 白名单账号（`ADMIN_GITHUB_USERS`）才能进后台 |
| 代码同步 | GitHub 仓库 | 本地 `git push` 后手动构建部署 Worker |

> 部署教程见 **[搭建教程.md](./搭建教程.md)**（从零开始的完整步骤）
> 架构细节与已配置项见 **[CLOUDFLARE_DEPLOY.md](./CLOUDFLARE_DEPLOY.md)**
> 踩坑记录见 **[DEPLOY_NOTES.md](./DEPLOY_NOTES.md)**

## 技术栈

- **框架：** Next.js 16（App Router）+ React 19 + TypeScript
- **样式：** Tailwind CSS 4
- **UI：** shadcn/ui + Framer Motion，Glassmorphism 玻璃拟态
- **后端：** Next.js API Routes + Prisma（D1 adapter）
- **数据库：** Cloudflare D1（SQLite），schema 见 `prisma/schema.prisma`
- **存储：** Cloudflare R2，公网域名 `img.ajcd.cc.cd`
- **认证：** GitHub OAuth + JWT（jose）
- **后台：** Vue 3 + Element Plus + Vite
- **构建：** OpenNext for Cloudflare + Wrangler

## 功能特性

**内容**
- 文章发布与管理（Markdown 编辑器，代码高亮）
- 说说 / 动态、照片墙与相册
- 留言板（GitHub 登录 + 匿名留言）、文章评论
- 友链、项目展示、收藏夹（书签导航）
- 图书馆：EPUB / TXT / PDF 在线阅读，阅读进度与笔记
- 音乐：全网搜索、歌词同步、**站点公开收藏歌单**（所有人可听，仅站主可编辑）

**个性化**
- 站点配置后台（标题、头像、背景、社交链接等）
- 阅读设置（主题、字号、行距、宽度三档）
- Live2D 看板娘、点击特效、背景音乐、RSS 订阅
- 访客统计、登录日志、萌 ICP 备案

## 本地开发

```bash
npm install

# 本地 D1 建表（可选，需要 wrangler 登录）
npx wrangler login
npm run d1:migrate:local

# 启动开发服务器
npm run dev

# 带 CF binding 的本地预览（更接近线上）
npm run cf:preview
```

> 纯前端调试直接 `npm run dev` 即可；查库接口若报 binding 未配置属正常。
> 本地环境变量名见 [`.env.example`](./.env.example)，**不要把真实密钥写进仓库**。

## 构建与部署

```bash
# 1. 构建（内部会先构建 admin，再 OpenNext 转成 Worker 格式）
npm run cf:build

# 2. 部署到 Cloudflare
npm run cf:deploy
```

如果 CI 环境用 API Key 认证（而非 `wrangler login`）：

```bash
export CLOUDFLARE_API_KEY=<你的 Global API Key>
export CLOUDFLARE_EMAIL=<你的 CF 账号邮箱>
npm run cf:build && npm run cf:deploy
```

`npm run build` 是本地/Vercel 用的旧入口，**部署 Workers 请用 `cf:build`**。

## 数据库变更

D1 不支持交互式事务，schema 变更按以下流程：

```bash
# 1. 改 prisma/schema.prisma 后生成迁移 SQL
npm run db:migrate:gen

# 2. 导入线上 D1
npm run d1:migrate
```

运行时通过 `app/lib/prisma.ts` 的 Proxy 客户端访问 D1，`$transaction` 回调会自动降级为顺序执行。

## 示例数据

`scripts/demo-data/` 提供带【示例】标记的一次性内容（ID 9000 段），可一键清除。
`scripts/real-content/` 是当前站点的真实内容种子（ID 1000 段），含全表备份与重新导入脚本。
详见各自目录的 README。

## 相关链接

- **原项目作者：** [github.com/Xinghongia](https://github.com/Xinghongia)
- **原项目主页：** [Starhiro の小站](https://hiromu.top)

> 基于开源，致敬原创。
