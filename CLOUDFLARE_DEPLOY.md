# 部署到 Cloudflare（全栈只用 CF）

本仓库已改造为**完全运行在 Cloudflare 一家平台**：

- 应用：Cloudflare Workers（Next.js via OpenNext）
- 数据库：Cloudflare D1（SQLite，内置）
- 文件存储：Cloudflare R2
- 代码部署：本地 `git push` 同步仓库后，执行 `npm run cf:build && npm run cf:deploy`

不需要 Neon、不需要外部 PostgreSQL、不需要服务器。除了 GitHub OAuth 需要在 GitHub 注册一下，其余全在 CF 控制台。

> **文档索引**
> - 从零开始的完整步骤：[搭建教程.md](./搭建教程.md)
> - 架构与配置项说明：[docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)
> - 踩坑记录：[DEPLOY_NOTES.md](./DEPLOY_NOTES.md)
> - 本文件：已配置实例的速查与适配说明

---

## 一、部署流程总览

```
① CF 控制台创建 D1 数据库 → 拿到 database_id
② 本地填 database_id → push 到 GitHub
③ CF 控制台连 GitHub 仓库 → 填环境变量 → 自动构建部署
④ 导入建表 SQL 到 D1 → 绑定域名 → 完成
```

之后每次更新内容，只要 `git push`，CF 自动重新构建部署，**只维护一个平台**。

---

## 二、创建 D1 数据库（在 CF 控制台）

1. 打开 https://dash.cloudflare.com → **Workers & Pages** → **D1** → **Create database**
2. 数据库名填 `ddmer-blog-db`（和 `wrangler.jsonc` 里保持一致）
3. 区域随便选一个（D1 会自动做全球读复制，选哪个都行）
4. 创建完成后，进入数据库详情页，复制 **Database ID**（一长串 UUID）

### 把 ID 填进项目

在你自己电脑上，进入项目根目录执行：

```bash
npm run d1:set-id -- 你复制的DatabaseID
```

例如：
```bash
npm run d1:set-id -- 8f3c2a1e-4b5d-6c7e-8f9a-0b1c2d3e4f5a
```

脚本会自动把 `wrangler.jsonc` 里的占位符替换成你的真实 ID。然后把改动提交推送：

```bash
git add wrangler.jsonc && git commit -m "配置 D1 database_id" && git push
```

> database_id 不是密钥，可以直接提交到仓库。
> 也可以登录 CF 后执行 `npx wrangler d1 info ddmer-blog-db` 查看 ID。

---

## 三、导入建表 SQL

数据库是空的，需要先建表。仓库里的 `migrations/0001_init.sql` 是由 Prisma schema 自动生成的 26 张表结构。

在你自己电脑上（需先 `npm install`，并登录 CF：`npx wrangler login`）：

```bash
npm run d1:migrate
```

这会执行 `wrangler d1 execute ddmer-blog-db --remote --file=migrations/0001_init.sql`，
把表建到线上的 D1 数据库。

如果后续新增了表（例如 `music_favorite`），还要导入对应的增量迁移：

```bash
npx wrangler d1 execute ddmer-blog-db --remote --file=migrations/0002_music_favorite.sql
```

> 这一步只在第一次部署时做一次。以后 schema 有变更，用 `npm run db:migrate:gen` 重新生成 SQL 再导入。
> 如果不想装 wrangler，也可以把 SQL 内容粘贴到 CF 控制台 D1 → **Console** 里执行。

---

## 四、准备外部服务的密钥

只有两样是 CF 之外的东西。

### 1. Cloudflare R2（图片/文件上传）

> 本项目**已配置完成**，实际值见下方「已配置的 R2 实例」。这段是重建时的操作说明。

1. CF 控制台 → **R2 Object Storage** → 首次使用需绑定支付方式（免费额度 10GB/月，不扣钱）→ Create bucket
2. R2 页面 → **Manage R2 API Tokens** → Create API token，权限选 **Object Read & Write**，并限定到该桶。
   创建后立刻复制 **Access Key ID** 和 **Secret Access Key**（Secret 只显示这一次）
3. 桶 → **Settings** → 绑自定义域名（如 `img.你的域名`）或开 `r2.dev` 公开访问 → 得到 `R2_PUBLIC_URL`
4. 五个值：账户 ID、桶名、上一步的 Access Key ID / Secret Key、公开域名

> R2 也是 CF 自己的服务，和 D1/Workers 在同一个控制台、同一张账单。
> 用 API 创建 token 时，S3 凭证不由 `cfat_...` 字符串直接充当：
> Access Key ID 是 token 的 `id`，Secret Access Key 是 token `value` 的 SHA-256 十六进制值。

#### 已配置的 R2 实例（当前项目）

| 变量 | 值 |
|---|---|
| `R2_ACCOUNT_ID` | `924dbf0e0ccfee7712adf7799f3944d5` |
| `R2_BUCKET_NAME` | `ddmer-blog-files` |
| `R2_PUBLIC_URL` | `https://img.ajcd.cc.cd` |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | 已写入 Worker Secrets（不落盘，避免泄露） |

写入方式（密钥不要提交到仓库）：
```bash
echo "值" | npx wrangler secret put R2_ACCESS_KEY_ID
```
改完 secret 后需重新 `npx wrangler deploy` 才生效。

### 2. GitHub OAuth（评论/留言登录）

> 本项目**已配置完成**，实际值见下方。

1. GitHub → Settings → Developer settings → **OAuth Apps** → New OAuth App
2. Application name 随便填；Homepage URL 填 `https://www.ajcd.cc.cd`
3. Authorization callback URL 填 **`https://www.ajcd.cc.cd/api/auth/github/callback`**
   （注意是填在 Redirect URI 框，不是 Application description 框；三个复选框都不用勾）
4. 注册后得到 `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`
5. 你的 GitHub 用户名 → `ADMIN_GITHUB_USERS`（只有这个号能进后台）
6. `FRONTEND_ORIGIN` 固定填 `https://www.ajcd.cc.cd`，且**必须和回调 URL 的域名一致**——
   代码里发登录和换 token 分别用这两个值拼地址，不一致会报 `redirect_uri mismatch`。
   所以登录统一走 www 域名，别从主域名 `ajcd.cc.cd` 点登录。
7. `SECRET_KEY` 是 JWT 签名密钥，生成 32 字节随机十六进制串即可：
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

#### 已配置（当前项目）

| 变量 | 说明 |
|---|---|
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | 已写入 Worker Secrets |
| `ADMIN_GITHUB_USERS` | `ajie4979`（后台 GitHub 登录白名单） |
| `FRONTEND_ORIGIN` | `https://www.ajcd.cc.cd` |
| `SECRET_KEY` | 已写入 Worker Secrets（随机值，不落盘） |

验证方式：访问 `https://www.ajcd.cc.cd/api/auth/github/login?state=admin`
应返回 307 跳转到 `github.com/login/oauth/authorize`，且 `redirect_uri` 与上面一致。

---

## 五、连接 GitHub 仓库自动部署

1. CF 控制台 → **Workers & Pages** → **Create** → **Workers** → **Connect to Git**
2. 首次会要求授权 Cloudflare 的 GitHub App，按提示授权并选中本仓库
3. 配置页按下面填：

| 配置项 | 填什么 |
|---|---|
| Repository | 你的 `Ajie_grkj` 仓库 |
| Branch | `main`（或你的默认分支） |
| **Build command** | `npm run cf:build` |
| **Deploy command** | `npm run cf:deploy` |
| Root directory | `/`（默认，不要改） |
| Node.js version | `22` |

> 构建命令必须是 `npm run cf:build`，它内部会用 OpenNext 把 Next.js 转成 Worker 格式。
> 不要用 `npm run build`（那是本地/Vercel 用的）。
> Workers Builds 会读取仓库里的 `wrangler.jsonc`，所以 D1 绑定配置会自动生效。

4. 点 **Save and Deploy**，第一次构建可能因为还没填环境变量而失败，正常。

---

## 六、填写环境变量

Worker 项目 → **Settings** → **Variables**，把下面这些加上。敏感值（🔒）勾选 **Encrypt**。

| 变量名 | 值 | 说明 |
|---|---|---|
| `SECRET_KEY` 🔒 | 至少 32 位随机字符串 | JWT 签名密钥 |
| `GITHUB_CLIENT_ID` 🔒 | OAuth App ID | 登录用 |
| `GITHUB_CLIENT_SECRET` 🔒 | OAuth App Secret | 登录用 |
| `ADMIN_GITHUB_USERS` | 你的 GitHub 用户名 | 管理员白名单 |
| `R2_ACCOUNT_ID` 🔒 | Cloudflare 账户 ID | 文件存储 |
| `R2_ACCESS_KEY_ID` 🔒 | R2 API Access Key | 文件存储 |
| `R2_SECRET_ACCESS_KEY` 🔒 | R2 API Secret Key | 文件存储 |
| `R2_BUCKET_NAME` | 桶名 | 文件存储 |
| `R2_PUBLIC_URL` | 桶的公开访问域名 | 图片外链地址 |
| `FRONTEND_ORIGIN` | `https://你的域名` | **必填**：GitHub 登录回调地址前缀，见第四节 |
| `NEXT_PUBLIC_API_URL` | 留空 | 同源 `/api`，不要填 |
| `NEXT_PUBLIC_NOVEL_API_URL` | 留空 | 联网搜书源，当前站点未启用，保持留空 |

> 注意：**没有 `DATABASE_URL` 了**。数据库通过 D1 binding 自动注入，不用配连接串。
>
> 关于联网搜书：代码里 `NEXT_PUBLIC_NOVEL_API_URL` 对应的是开源项目
> [hectorqin/reader](https://github.com/hectorqin/reader)（阅读3服务器版，接口前缀 `/reader3/*`）
> 提供的服务。它是一个 Java/Docker 应用，**不能跑在 Cloudflare Workers 上**，
> 需要单独一台服务器运行，因此本站默认不启用。本地书城 `/novel` 用 D1 + R2 存 epub，
> 不依赖它。若日后要启用，在服务器跑 `docker run -d -p 8080:8080 hectorqin/reader`，
> 再把地址填入该变量即可（原项目主线已重构，需从旧 tag 或 fork 取 `/reader3/*` 接口）。

填完后 Settings → Builds → **Retry deployment** 重新部署。

---

## 七、绑定域名

Worker 项目 → **Settings** → **Domains & Routes** → **Add** → **Custom Domain**，
填入域名并按提示完成 DNS 验证。

> GitHub OAuth 的 callback URL 要和这里域名一致，否则登录失败。

---

## 八、后台管理员账号

D1 是空的，没有用户。首次登录用 GitHub OAuth：用 `ADMIN_GITHUB_USERS` 里填的那个 GitHub 账号，
访问 `https://你的域名/admin`，会自动创建用户并进后台。

如需灌入初始站点配置或示例内容：

```bash
npm run d1:migrate   # 建表（已做过可跳过）
```

仓库里的内容种子脚本：

- `scripts/demo-data/`：带【示例】标记的内容（ID 9000 段），可一键清除
- `scripts/real-content/`：当前站点真实内容（ID 1000 段），含改动前的全表备份

导入方式：`npx wrangler d1 execute ddmer-blog-db --remote --file=<某个SQL>`，
详见对应目录的说明。注意示例段里混有真实数据（如 book 9005、站主 GitHub 账号），
清除时务必用精确脚本，不要用宽泛的 `DELETE WHERE id>=9000`。

---

## 九、已做好的适配（不用你管）

- `app/lib/prisma.ts`：改用 CF 自带 D1（`PrismaD1` adapter + `getCloudflareContext` 拿 binding），
  懒加载 Proxy 避免构建期报错，不依赖任何外部数据库
- `prisma/schema.prisma`：`provider` 改为 `sqlite`；26 个模型都是标准关系型，无 PG 专有类型
- `migrations/0001_init.sql`：由 schema 自动生成的 SQLite 建表语句
- `app/api/dashboard/{stats,welcome}/route.ts`：原生 SQL 去掉 PG 专有的 `::timestamp` cast
- `next.config.ts`：开启 `initOpenNextCloudflareForDev()`，关闭 `next/image` 运行时优化
- `wrangler.jsonc`：新增 `d1_databases` 绑定（binding 名 `DB`）
- `package.json`：Next 16.x + OpenNext 1.20.x，构建用 `next build --webpack`，
  新增 `d1:migrate` / `d1:set-id` / `db:migrate:gen` 等脚本
- `scripts/set-d1-id.mjs`：一键把 database_id 写进 wrangler.jsonc
- `cf:clean-symlink`：构建前清理 `admin/node_modules/Kirameku` 自引用符号链接
  （会让 Turbopack 扫 CSS 时死循环 panic）

---

## 十、已知限制

- **D1 不支持事务**：项目里 5 处 `$transaction`（文章/相册的级联删除）已在 `app/lib/prisma.ts`
  的 Proxy 层统一降级成顺序执行（D1 本就无原子性，语义一致）。个人博客场景影响很小——
  极端情况（删文章中途出错）可能留下孤立数据，正常操作不会遇到
- **D1 免费版单库上限 500MB**，付费版（$5/月 Workers）10GB；个人博客远远用不完
- **音乐元数据自动解析**：Workers 上 `music-metadata` 可能不可用，上传音乐时标题/封面/歌词
  不会自动提取，但上传本身正常，可手动填写
- **免费版 CPU 限额** 10ms/请求，登录 bcrypt 哈希偶发超限（1102 错误）时升级 $5/月套餐即可。
  注：Workers 免费版不支持 `limits.cpu_ms` 配置，之前的该配置已移除，不要再手动加回去
- **`dev.db`**：根目录和 `prisma/` 下的 SQLite 文件是早期遗留，和实际数据库无关，可删

---

## 十一、本地开发（可选）

D1 binding 在本地需要通过 wrangler 提供：

```bash
npm install
npx wrangler login
npm run d1:migrate:local    # 建本地 D1 表
npm run cf:preview          # OpenNext 本地预览（带 CF binding）
```

浏览器打开提示的地址，管理后台在 `/admin`。
纯前端开发不想连数据库的话，直接 `npm run dev` 也能起（查库接口会报 binding 未配置，属正常）。
