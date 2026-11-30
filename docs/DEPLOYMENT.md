# 部署架构与配置参考

> 想一步步照着部署，请看根目录的 **[搭建教程.md](../搭建教程.md)**。
> 本文说明当前版本的架构、配置项含义、构建流程和关键文件，适合排查问题或做定制时使用。

---

## 1. 架构一览

| 模块 | 技术 | 位置 / 绑定 |
|---|---|---|
| 前台页面 + API | Next.js 16（App Router）| Cloudflare Workers |
| 后台管理 | Vue 3 + Vite + Element Plus | 构建产物 `public/admin/`，由 Worker 托管 |
| 数据库 | Cloudflare D1（SQLite）| binding 名 `DB`，见 `wrangler.jsonc` |
| 对象存储 | Cloudflare R2 | 公网域名 `R2_PUBLIC_URL` |
| 认证 | GitHub OAuth + JWT（jose）| 白名单 `ADMIN_GITHUB_USERS` |
| 代码同步 | GitHub 仓库 | 本地 `git push` → `cf:build` → `cf:deploy` |

不再使用的旧组件：**Vercel、Neon/PostgreSQL、Resend、独立服务器、Nginx**。相关旧文档见 `SERVER_DEPLOY.md`（历史存档）。

---

## 2. 构建流程（重要）

项目有两条构建命令，**用途不同**：

| 命令 | 用途 | 产物 |
|---|---|---|
| `npm run build` | 本地 / 旧 Vercel 流程 | `.next/` |
| `npm run cf:build` | **部署 Workers 用这个** | `.open-next/` |

`cf:build` 内部会先跑 `npm run build`（其中构建 admin 前端到 `public/admin/`），再由 OpenNext 转成 Worker 格式。

```
npm run cf:build
  └─ npm run build
       ├─ rm -rf public/admin
       ├─ npm --prefix admin install --include=dev
       ├─ npm run cf:clean-symlink     # 清理 admin/node_modules/Kirameku 自引用符号链接
       ├─ npm --prefix admin run build # 生成 public/admin/
       ├─ prisma generate
       └─ next build --webpack         # 必须 --webpack，Turbopack 会 panic
  └─ opennextjs-cloudflare build       # → .open-next/worker.js + server-functions/
```

部署：

```bash
npm run cf:deploy
```

CI / 无浏览器环境用 API Key 认证：

```bash
export CLOUDFLARE_API_KEY=<Global API Key>
export CLOUDFLARE_EMAIL=<账号邮箱>
npm run cf:build && npm run cf:deploy
```

> `.open-next/worker.js` 只有几 KB 是正常的——它只是入口加载器，真正逻辑在 `.open-next/server-functions/`。

---

## 3. 环境变量

代码实际读取的变量（见 `.env.example`），分三类：

### 3.1 D1（不需配置连接串）

数据库通过 `wrangler.jsonc` 的 `d1_databases` 绑定，binding 名 `DB`，运行时由 `getCloudflareContext().env.DB` 注入。

`prisma/schema.prisma` 里的 `url = env("DATABASE_URL")` 只是 Prisma CLI 生成迁移时的占位符，**线上运行不需要也不应该设置 `DATABASE_URL`**。

### 3.2 Worker Secrets（敏感值）

用 `npx wrangler secret put <NAME>` 写入，不落盘：

| 变量 | 说明 |
|---|---|
| `SECRET_KEY` | JWT 签名密钥，32 字节随机十六进制 |
| `GITHUB_CLIENT_ID` | OAuth App ID |
| `GITHUB_CLIENT_SECRET` | OAuth App Secret |
| `R2_ACCOUNT_ID` | Cloudflare 账户 ID |
| `R2_ACCESS_KEY_ID` | R2 S3 Access Key |
| `R2_SECRET_ACCESS_KEY` | R2 S3 Secret Key |

改 secret 后要重新 `npm run cf:deploy` 才生效。

### 3.3 普通变量（写进 wrangler.jsonc 的 `vars`）

| 变量 | 示例值 | 说明 |
|---|---|---|
| `R2_BUCKET_NAME` | `ddmer-blog-files` | 桶名 |
| `R2_PUBLIC_URL` | `https://img.ajcd.cc.cd` | 图片外链前缀 |
| `ADMIN_GITHUB_USERS` | `ajie4979` | 后台白名单，多个用逗号分隔 |
| `FRONTEND_ORIGIN` | `https://www.ajcd.cc.cd` | OAuth 回调前缀，末尾无 `/` |
| `NEXT_PUBLIC_API_URL` | 留空 | API 走同源 `/api` |
| `NEXT_PUBLIC_NOVEL_API_URL` | 留空 | 联网搜书未启用 |

> `FRONTEND_ORIGIN` 必须和 GitHub OAuth 的 callback URL 域名完全一致，否则 `redirect_uri mismatch`。

---

## 4. 数据库初始化与变更

首次部署：

```bash
npm run d1:migrate
# 等价于 wrangler d1 execute ddmer-blog-db --remote --file=migrations/0001_init.sql
```

表结构改动的正确流程：

1. 编辑 `prisma/schema.prisma`
2. `npm run db:migrate:gen` 重新生成 `migrations/0001_init.sql`
3. `npm run d1:migrate` 导入线上 D1

新增表（如 `music_favorite`）用单独的迁移文件：

```bash
npx wrangler d1 execute ddmer-blog-db --remote --file=migrations/0002_music_favorite.sql
```

> D1 不支持交互式事务。`app/lib/prisma.ts` 的 Proxy 客户端会把 `$transaction` 回调降级为顺序执行，
> 语义一致但没有原子性——个人博客场景影响很小。

---

## 5. 文件上传

所有上传走 R2，且必须加 `--remote`，否则只进本地 bucket：

```bash
npx wrangler r2 object put ddmer-blog-files/uploads/demo.webp \
  --file=./demo.webp --content-type="image/webp" --remote
```

后台上传（图片 / 音乐 / 图书）由 `app/api/upload/*` 完成，底层用 `app/lib/r2.ts` 里的 S3 客户端。

> R2 默认无 CORS 头。普通 `<img>` 不受影响，但 epubjs 用 fetch + Range 读电子书会被浏览器拦截。
> 项目通过同源代理 `/api/books/[id]/[...file]` 转发，规避 CORS。

---

## 6. 关键文件速查

| 文件 | 作用 |
|---|---|
| `wrangler.jsonc` | Worker 名称、`main` 入口、D1 绑定、域名路由 |
| `package.json` | 构建 / 部署 / 迁移脚本 |
| `next.config.ts` | Next.js + OpenNext 配置，`/admin` 静态托管 |
| `middleware.ts` | CSP、安全头、API 缓存策略 |
| `open-next.config.ts` | OpenNext 适配配置 |
| `prisma/schema.prisma` | 26 张表结构 |
| `app/lib/prisma.ts` | D1 Prisma 客户端（懒加载 + 事务降级）|
| `app/lib/auth.ts` | JWT、当前用户、管理员判断 |
| `app/lib/r2.ts` | R2 上传 / 删除 |
| `app/lib/netease.ts` | 音乐音源与搜索 |
| `app/api/auth/github/*` | OAuth 登录入口与回调 |
| `app/api/books/[id]/[...file]` | 图书同源代理（Range + CORS 规避）|
| `app/api/upload/*` | 图片 / 音乐 / 图书上传 |
| `scripts/demo-data/` | ID 9000 段示例内容 |
| `scripts/real-content/` | 当前站点真实内容 + 全表备份 |

---

## 7. 部署验证清单

| 检查项 | 方法 | 期望 |
|---|---|---|
| 首页 | 访问 `/` | 正常渲染，无报错 |
| API | 访问 `/api/posts?limit=5` | 返回文章数组 |
| 文章详情 | 访问 `/posts/deploy-blog-to-cloudflare` | 正文正常显示 |
| 图书阅读 | 打开任意 epub / pdf / txt | 能进入阅读界面 |
| 后台 | 访问 `/admin` → GitHub 登录 | 白名单账号能进 |
| 图片 | 检查浏览器 Network | 图片 200，无 CORS 错误 |
| 域名 | 主域名和 www 都访问一次 | 都能打开 |

---

## 8. 版本回滚

```bash
npx wrangler deployments list
npx wrangler rollback <version-id>
```

> 注意：回滚只影响 Worker 代码，D1 数据不会回滚。数据备份见 `scripts/real-content/backup/`。
