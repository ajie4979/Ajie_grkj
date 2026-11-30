## 写在前面

这个博客前前后后折腾了挺久，最早照着开源项目在服务器上用 Docker 跑，后来又改成 Vercel + Neon 数据库。最后发现：对一个流量不大的个人站点来说，**最省心的方案就是全部交给 Cloudflare**——Workers 跑应用、D1 存数据、R2 放文件，不用管服务器、不用续费、访问还更快。

这篇把现在的部署流程完整写一遍。文章里的域名、账号都是占位示例，替换成你自己的就行。仓库里也放了详细的 [搭建教程.md](https://github.com/ajie4979/Ajie_grkj/blob/main/搭建教程.md)，可以对照着看。

## 一、这套方案用了什么

| 服务 | 干什么 | 免费额度 |
|---|---|---|
| Cloudflare Workers | 跑 Next.js 应用（OpenNext 适配） | 10 万请求/天 |
| Cloudflare D1 | SQLite 数据库，存文章/评论/配置 | 5GB |
| Cloudflare R2 | 图片、音乐、epub 电子书 | 10GB |
| GitHub | 代码托管 + 后台 OAuth 登录 | 免费 |

访客访问 `https://你的域名`，请求进 Worker，Worker 再去读写 D1 和 R2。站主从 `/admin` 走 GitHub OAuth 登录后台。没有独立服务器，也没有 PostgreSQL。

## 二、Fork 仓库并登录 Wrangler

先把仓库 fork 到自己账号下，克隆到本地：

```bash
git clone https://github.com/<你的用户名>/<仓库名>.git
cd <仓库名>
npm install
```

环境要求是 **Node.js 22**（低版本构建会失败）。然后登录 Wrangler，后面建库、导 SQL、部署都要用它：

```bash
npx wrangler login
```

如果是 CI 这种没浏览器的环境，用环境变量认证：

```bash
export CLOUDFLARE_API_KEY=<Global API Key>
export CLOUDFLARE_EMAIL=<CF 账号邮箱>
```

## 三、建 D1 数据库并导表

### 3.1 创建数据库

CF 控制台 → **Workers & Pages** → **D1 Database** → **Create Database**，名字填 `ddmer-blog-db`，创建后复制 **Database ID**（一串 UUID）。

把 ID 写进项目：

```bash
npm run d1:set-id -- 你复制的DatabaseID
```

这个脚本会自动改 `wrangler.jsonc` 里的 `database_id`。ID 不是密钥，可以提交到仓库。

### 3.2 建表

```bash
npm run d1:migrate
```

本质是把 `migrations/0001_init.sql` 导入线上 D1，建出 26 张表。如果后续加了新表（比如音乐收藏 `music_favorite`），再单独导入增量 SQL：

```bash
npx wrangler d1 execute ddmer-blog-db --remote --file=migrations/0002_music_favorite.sql
```

> 有个坑要提前说：D1 不支持交互式事务。项目里用 Prisma Proxy 把 `$transaction` 降级成顺序执行了，否则删文章这类级联操作会直接报错。这个适配已经写好在 `app/lib/prisma.ts`，不用你管。

## 四、建 R2 桶

CF 控制台 → **R2 Object Storage** → 首次用要绑支付方式（有免费额度，不扣钱）→ **Create bucket**，桶名比如 `ddmer-blog-files`。

进桶 → **Settings** → **Public access**，绑一个自己的域名（如 `img.你的域名`）或开 `r2.dev` 临时域名，得到公网地址 `https://img.your-domain.com`。

然后 R2 页面左侧 → **Manage R2 API Tokens** → 建一个 **Object Read & Write** 权限的 token，限定到这个桶。创建后立刻复制 Access Key ID 和 Secret Access Key（Secret 只显示这一次）。

需要记下来的 5 个值：

| 值 | 环境变量 |
|---|---|
| Cloudflare Account ID | `R2_ACCOUNT_ID` |
| 桶名 | `R2_BUCKET_NAME` |
| Access Key ID | `R2_ACCESS_KEY_ID` |
| Secret Access Key | `R2_SECRET_ACCESS_KEY` |
| 公网域名 | `R2_PUBLIC_URL` |

> 用 CF API Token 派生 S3 凭证时注意：Access Key ID 是 token 的 `id`，Secret Access Key 是 token `value` 的 SHA-256 十六进制值，不是 `cfat_...` 字符串本身。

## 五、注册 GitHub OAuth

GitHub → Settings → Developer settings → **OAuth Apps** → **New OAuth App**：

- Homepage URL 先填 `http://localhost:3000`
- Authorization callback URL 填 `http://localhost:3000/api/auth/github/callback`

拿到 Client ID 和 Client Secret。等部署完、域名定下来之后，回调 URL 要改成 `https://你的域名/api/auth/github/callback`。

> 这里最容易踩坑：回调地址填在 **Authorization callback URL** 输入框，不是 Application description 描述框。而且必须和环境变量 `FRONTEND_ORIGIN` 的域名完全一致（含不含 www、协议、末尾斜杠都要对），否则登录后会报 `redirect_uri mismatch`。

## 六、配置环境变量

敏感值用 Wrangler 写成 Secret，不落盘、不进仓库：

```bash
echo "值" | npx wrangler secret put SECRET_KEY
echo "值" | npx wrangler secret put GITHUB_CLIENT_ID
echo "值" | npx wrangler secret put GITHUB_CLIENT_SECRET
echo "值" | npx wrangler secret put R2_ACCOUNT_ID
echo "值" | npx wrangler secret put R2_ACCESS_KEY_ID
echo "值" | npx wrangler secret put R2_SECRET_ACCESS_KEY
```

`SECRET_KEY` 是 JWT 签名密钥，用这个命令生成：

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

非敏感变量写进 `wrangler.jsonc` 的 `vars` 段：

```jsonc
"vars": {
  "R2_BUCKET_NAME": "ddmer-blog-files",
  "R2_PUBLIC_URL": "https://img.your-domain.com",
  "ADMIN_GITHUB_USERS": "你的GitHub用户名",
  "FRONTEND_ORIGIN": "https://www.your-domain.com"
}
```

`ADMIN_GITHUB_USERS` 是后台白名单，只有这个账号能进后台、改收藏歌单；访客用自己的 GitHub 账号登录也没用，权限校验在服务端接口里。多个用户名用英文逗号分隔。

> 注意**没有 `DATABASE_URL`**：数据库通过 D1 binding 自动注入。schema 里那个 `env("DATABASE_URL")` 只是 Prisma CLI 的占位，线上不用配。`NEXT_PUBLIC_API_URL` 也留空，API 走同源 `/api`。

## 七、构建并部署

```bash
npm run cf:build
npm run cf:deploy
```

两个命令的分工：

- `cf:build`：先构建 Vue 后台到 `public/admin/`，再用 OpenNext 把 Next.js 转成 Worker 格式，产物在 `.open-next/`
- `cf:deploy`：通过 Wrangler 发布到 Cloudflare

看到 `Deployed ...` 就成了，记下输出的 **Version ID**，出问题可以回滚：

```bash
npx wrangler rollback <version-id>
```

> 两个小提醒：一是部署后有 1~2 分钟滚动期，期间偶发 500/503 属正常，等几秒再测；二是 `.open-next/worker.js` 只有几 KB 是正常的，它只是加载器，主逻辑在 `server-functions/` 里。

## 八、绑域名与首次登录

Worker 项目 → **Settings** → **Domains & Routes** → **Add Custom Domain**，填你的域名完成 DNS 验证。然后回到 GitHub OAuth App，把 Homepage URL 和 Callback URL 改成正式域名，同步改 `FRONTEND_ORIGIN`，重新 `npm run cf:deploy`。

访问 `https://你的域名` 能看到首页就成功了。用白名单里的 GitHub 账号访问 `/admin` 登录，系统会自动创建用户并进后台，在「站点配置」里改标题、头像、简介、社交链接。

## 九、那些花时间才有解的坑

按痛感排一下，都是实际撞上的：

1. **epub 一直"加载中"**：R2 默认没 CORS 头，epubjs 用 fetch + Range 读 zip 被浏览器拦截。curl 测全是 200，浏览器里却卡死。项目改成同源代理 `/api/books/{id}/file` 转发解决。

2. **epub 还是卡**：epubjs 的 `determineType()` 看 URL 扩展名，无扩展名就当目录去拼 `META-INF/container.xml`。把 URL 改成带 `.epub` 后缀，路由改成 catch-all 兼容。

3. **PDF 报"拒绝连接"、epub 白屏**：安全加固时给全站加了 `X-Frame-Options: DENY` 和 `frame-ancestors 'none'`，结果 PDF 的 iframe 和 epubjs 内部章节 iframe 全被拒。改成 `SAMEORIGIN` / `'self'`，并放行 `frame-src blob:`。

4. **D1 事务报错**：见第三节，Prisma Proxy 降级已处理。

5. **Turbopack panic**：构建脚本固定加 `--webpack`，别去掉。

6. **PDF 一直 404**：刚上传时的一次 404 被 CDN 缓存了，给 URL 加 `?v=2` 绕开。

7. **登录偶发 1102**：Workers 免费版单请求 CPU 10ms，bcrypt 哈希偶发超限，升 $5/月套餐即可。免费版不支持 `limits.cpu_ms` 配置，别往配置里加。

## 十、日常更新

改完代码就推仓库、重新构建部署：

```bash
git add . && git commit -m "说明" && git push
npm run cf:build && npm run cf:deploy
```

如果只是改文章内容，可以只导 D1 数据，不必重新构建 Worker：

```bash
npx wrangler d1 execute ddmer-blog-db --remote --file=你的SQL.sql
```

## 写在最后

搬完之后最直观的变化是：不用再管服务器、不用续费，访问速度还比原来快。对个人站点来说，这套组合几乎是目前最省心的方案。

如果你也在犹豫要不要折腾，建议**先建一个 D1、一个 R2，把最简单的静态页面 deploy 上去跑通**，再一点点搬功能。别像我一样一次性全迁，出问题的时候很难定位是哪一环。

完整的配置项说明和关键文件速查都在仓库的 `docs/DEPLOYMENT.md` 里，踩坑细节在 `DEPLOY_NOTES.md`。遇到问题可以先翻翻这两份。
