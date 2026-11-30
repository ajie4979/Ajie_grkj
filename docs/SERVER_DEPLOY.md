# 服务器自建部署（历史存档 · 当前版本不适用）

> ⚠️ **本文已过时，仅供了解项目历史。当前版本不再支持服务器部署。**
>
> 项目已整体迁移到 Cloudflare Workers + D1 + R2，运行环境依赖 Cloudflare 的 binding 机制
> （`getCloudflareContext().env.DB` 注入 D1），不再使用 Node 服务器 + PostgreSQL。
>
> **当前请按 [搭建教程.md](../搭建教程.md) 部署。**

---

## 为什么不再用服务器方案

旧版本（`Next.js 14/15 + PostgreSQL + Docker/PM2 + Nginx`）存在这些问题：

1. **成本**：一台 2 核 4G 服务器每月要付费，还有域名、证书续期等维护成本
2. **可用性**：服务器重启 / 进程崩溃需要人工干预，个人博客做不到 7×24 照看
3. **运维复杂**：要装 PostgreSQL、配 Nginx 反代、certbot 证书、缓存策略、swap 分区……
4. **代码已不兼容**：现在的应用依赖 Workers 特有的 binding，直接 `next start` 会因 `env.DB` 未定义而报错

迁移到 Cloudflare 后：零成本、免运维、全球加速，且前台 / API / 后台 / 数据库 / 文件全在同一平台。

---

## 历史方案索引（不要再照着做）

以下内容是旧版本的做法，保留仅为存档：

<details>
<summary>展开查看旧方案要点</summary>

- **数据库**：Neon / 自建 PostgreSQL，通过 `DATABASE_URL` 连接（现已被 D1 binding 取代）
- **运行时**：Docker Compose 或 PM2 + `next start`（现为 Workers）
- **反代**：Nginx `location /` → `127.0.0.1:3000`，需手动关缓存、配 HTTPS（现由 CF 自动处理）
- **文件**：R2 S3 API + 本地 `public/uploads` 兜底（现全部走 R2）
- **构建**：`npm run build`（现为 `npm run cf:build`）

旧文档里提到的 `deploy.sh`、`docker-compose.yml`、`.env` 里的 `DATABASE_URL` / `SITE_*` 等变量，
在当前代码中已不存在或不再生效。

</details>

---

## 如果你确实想自建服务器

需要回到项目早期 tag（fork 原项目 [Starhiro](https://github.com/Xinghongia) 的旧版本），
并且自行处理所有"Cloudflare binding → Node 环境变量"的适配工作。这不在当前版本的维护范围内。

**建议**：直接按 [搭建教程.md](../搭建教程.md) 用 Cloudflare 部署，30 分钟即可完成，且长期免运维。
