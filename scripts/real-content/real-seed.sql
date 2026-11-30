-- ============================================================
-- 真实内容（ID 1001+），含 CF 部署教程文章
-- 导入：npx wrangler d1 execute ddmer-blog-db --remote --file=scripts/real-content/real-seed.sql
-- 图片：https://img.ajcd.cc.cd/real-content/*.webp
-- ============================================================

-- 分类
INSERT OR IGNORE INTO Category (id,name,slug,description,sort,post_count) VALUES (1001,'技术手记','tech-notes','写代码、折腾服务器、记录踩过的坑',30,0);
INSERT OR IGNORE INTO Category (id,name,slug,description,sort,post_count) VALUES (1002,'生活碎片','life','一些日常、一些走走停停',20,0);
INSERT OR IGNORE INTO Category (id,name,slug,description,sort,post_count) VALUES (1003,'读书笔记','reading','读过的书和留下的想法',10,0);

-- 标签
INSERT OR IGNORE INTO Tag (id,name,slug,post_count) VALUES (1001,'Cloudflare','cloudflare',0);
INSERT OR IGNORE INTO Tag (id,name,slug,post_count) VALUES (1002,'Next.js','nextjs',0);
INSERT OR IGNORE INTO Tag (id,name,slug,post_count) VALUES (1003,'折腾记录','tinkering',0);
INSERT OR IGNORE INTO Tag (id,name,slug,post_count) VALUES (1004,'日常','daily',0);
INSERT OR IGNORE INTO Tag (id,name,slug,post_count) VALUES (1005,'读书','books',0);
INSERT OR IGNORE INTO Tag (id,name,slug,post_count) VALUES (1006,'音乐','music',0);
INSERT OR REPLACE INTO Post (id,title,slug,description,content,cover,category_id,status,is_pinned,views,likes,word_count,reading_time,published_at,created_at,updated_at) VALUES (1001,'从零到上线：把个人博客搬到 Cloudflare 的完整记录','deploy-blog-to-cloudflare','Workers + OpenNext + D1 + R2 + GitHub OAuth，零成本搭一个能用的个人博客。踩过的坑都写在最后了。','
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
node -e "console.log(require(''crypto'').randomBytes(32).toString(''hex''))"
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

3. **PDF 报"拒绝连接"、epub 白屏**：安全加固时给全站加了 `X-Frame-Options: DENY` 和 `frame-ancestors ''none''`，结果 PDF 的 iframe 和 epubjs 内部章节 iframe 全被拒。改成 `SAMEORIGIN` / `''self''`，并放行 `frame-src blob:`。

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
','https://img.ajcd.cc.cd/real-content/cloud-cover.webp',1001,'published',1,2861,126,2380,12,'2026-11-28T10:00:00.000Z','2026-11-28T10:00:00.000Z','2026-11-28T10:00:00.000Z');
INSERT OR REPLACE INTO Post (id,title,slug,description,content,cover,category_id,status,is_pinned,views,likes,word_count,reading_time,published_at,created_at,updated_at) VALUES (1002,'折腾了一个能跨设备听歌的播放器','music-player-journey','从失效的第三方音源，到自己的搜索接口和公开歌单，记录这个播放器是怎么一步步长出来的。','## 起因

我有个很朴素的需求：在家用电脑听的歌，到公司打开手机还能接着听。第三方音乐接口说挂就挂，本地播放列表又没法跨设备，索性自己做一个。

## 第一版：能响就行

最早接的是一个现成的音乐 API，搜索、取链、歌词一把梭。跑得挺好，直到某天接口域名过期，整个播放器哑火。

教训很直接：**关键链路不能只依赖一个别人的接口**。

## 第二版：多线路 + 同源代理

后来把音源集中到一个模块里管理：

- 主线路用一个稳定的 302 直链服务
- 官方接口和备用 API 做兜底
- 搜索结果里补封面地址，不然列表一片空白

播放链路支持 Range 请求，这样拖动进度条才不会从头下。歌词单独按 ID 取，和音频解耦。

## 收藏歌单

收藏做成了**站点公开的歌单**：所有人都能看、能听、能搜，但只有我自己的 GitHub 账号能改。

实现上把权限判断收到服务端——前端藏按钮只是体验，真正的闸门在接口里：用登录返回的 login 字段和白名单比对，不匹配直接 401。访客用自己的账号登录也没用，这个设计从一开始就没留后门。

## 一点感受

折腾下来最大的收获不是播放器本身，而是确认了一件事：**一个功能能不能长期用，取决于它在多大程度上不依赖不可控的外部服务**。用别人的接口省一小时，可能在某天让你花一整天救火。
','https://img.ajcd.cc.cd/real-content/music-cover.webp',1001,'published',0,1247,58,1180,6,'2026-11-25T14:30:00.000Z','2026-11-25T14:30:00.000Z','2026-11-25T14:30:00.000Z');
INSERT OR REPLACE INTO Post (id,title,slug,description,content,cover,category_id,status,is_pinned,views,likes,word_count,reading_time,published_at,created_at,updated_at) VALUES (1003,'周末去海边走了走','weekend-by-the-sea','放下键盘半天，去吹吹海风。附几张随手拍。','## 出发

周六睡到自然醒，临时决定去海边。带上相机就出门了，没做什么攻略。

## 随手记

海风比想象中大，天很蓝。找了家临海的小店坐了一下午，什么也没干，就看着浪一层层推上来。

手机里存了一堆照片，挑了几张放进相册。有几张拍糊了，但那个下午的光线确实很好。

## 一点感想

生活不总是要有效率。偶尔浪费半天，回来敲代码的思路反而顺了。

> 下次争取早点出发，能赶上日出。
','https://img.ajcd.cc.cd/real-content/seaside-cover.webp',1002,'published',0,892,41,520,3,'2026-11-22T09:20:00.000Z','2026-11-22T09:20:00.000Z','2026-11-22T09:20:00.000Z');
INSERT OR REPLACE INTO Post (id,title,slug,description,content,cover,category_id,status,is_pinned,views,likes,word_count,reading_time,published_at,created_at,updated_at) VALUES (1004,'读完《置身事内》的一些笔记','notes-on-books','一本讲中国经济运行的书。读完再看新闻里的很多词，感觉不一样了。','## 为什么读它

一开始是被"理解现实"这四个字吸引的。书里讲地方政府、土地财政、产业链，都是常常听到但说不清的东西。

## 印象最深的部分

> 理解现实，才能理解政策；理解政策，才能理解未来。

作者把很多抽象概念拆开讲：为什么地方这么依赖土地，为什么招商引资本质上是一种竞争，为什么有些政策看起来矛盾其实是激励结构决定的。

读的时候那种"哦，原来是这样"的感觉挺密集的。

## 一点感想

这本书不提供结论，提供的是**一套看问题的框架**。这比给一堆观点有用得多——观点会过时，框架能一直用。

推荐给同样对经济运行感兴趣的朋友。读起来不枯燥，案例不少。
','https://img.ajcd.cc.cd/real-content/book-cover.webp',1003,'published',0,654,29,780,4,'2026-11-18T20:10:00.000Z','2026-11-18T20:10:00.000Z','2026-11-18T20:10:00.000Z');
INSERT OR REPLACE INTO Post (id,title,slug,description,content,cover,category_id,status,is_pinned,views,likes,word_count,reading_time,published_at,created_at,updated_at) VALUES (1005,'博客开张三个月，都加了些什么','three-months-of-this-blog','从一片空白到现在的样子，顺便记一下那些不起眼但很必要的小功能。','## 从空白开始

三个月前这里什么都没有。现在有了文章、相册、说说、留言板、书城、音乐播放器，还有一堆后台管理页面。

## 那些不起眼但必要的功能

- **站点配置面板**：标题、头像、背景、社交链接都能在后台改，不用碰代码
- **阅读设置**：字号、行距、宽度、主题都能调，三种格式（epub/txt/pdf）统一生效
- **页脚备案信息**：该有的都补齐了
- **访问统计**：谁来看过、看了什么，虽然只是给自己看的

## 技术上做对的一件事

把所有写操作都收在服务端做权限校验。前端的按钮藏不藏只是体验问题，真正的边界必须在接口里——这个原则在收藏歌单和后台管理上都验证过了。

## 接下来

想再加一点读书笔记，把书城里的书单慢慢充实起来。至于还缺什么，用到再说吧。
','https://img.ajcd.cc.cd/real-content/desk-cover.webp',1001,'published',0,1038,47,920,5,'2026-11-12T16:00:00.000Z','2026-11-12T16:00:00.000Z','2026-11-12T16:00:00.000Z');
INSERT OR IGNORE INTO PostTag (post_id,tag_id) VALUES (1001,1001);
INSERT OR IGNORE INTO PostTag (post_id,tag_id) VALUES (1001,1002);
INSERT OR IGNORE INTO PostTag (post_id,tag_id) VALUES (1001,1003);
INSERT OR IGNORE INTO PostTag (post_id,tag_id) VALUES (1002,1006);
INSERT OR IGNORE INTO PostTag (post_id,tag_id) VALUES (1002,1003);
INSERT OR IGNORE INTO PostTag (post_id,tag_id) VALUES (1002,1002);
INSERT OR IGNORE INTO PostTag (post_id,tag_id) VALUES (1003,1004);
INSERT OR IGNORE INTO PostTag (post_id,tag_id) VALUES (1004,1005);
INSERT OR IGNORE INTO PostTag (post_id,tag_id) VALUES (1004,1004);
INSERT OR IGNORE INTO PostTag (post_id,tag_id) VALUES (1005,1002);
INSERT OR IGNORE INTO PostTag (post_id,tag_id) VALUES (1005,1004);
INSERT OR IGNORE INTO PostTag (post_id,tag_id) VALUES (1005,1003);
-- 分类计数
UPDATE Category SET post_count=3 WHERE id=1001;
UPDATE Category SET post_count=1 WHERE id=1002;
UPDATE Category SET post_count=1 WHERE id=1003;
-- 标签计数
UPDATE Tag SET post_count=1 WHERE id=1001;
UPDATE Tag SET post_count=3 WHERE id=1002;
UPDATE Tag SET post_count=3 WHERE id=1003;
UPDATE Tag SET post_count=3 WHERE id=1004;
UPDATE Tag SET post_count=1 WHERE id=1005;
UPDATE Tag SET post_count=1 WHERE id=1006;

-- 评论用户（匿名邮箱用户，不冒充 GitHub 账号）
INSERT OR IGNORE INTO GitHubUser (id,github_id,login,avatar,bio) VALUES (1001, 1001001, 'reader_a', 'https://img.ajcd.cc.cd/real-content/cafe-photo.webp', '路过看看');
INSERT OR IGNORE INTO GitHubUser (id,github_id,login,avatar,bio) VALUES (1002, 1001002, 'reader_b', 'https://img.ajcd.cc.cd/real-content/mountain-photo.webp', '喜欢折腾');

-- 文章评论
INSERT OR IGNORE INTO Comment (id,post_id,parent_id,github_user_id,email_user_name,email_user_avatar,content,likes,ip,status,created_at) VALUES (1001,1001,NULL,1001,'','','正好打算把博客迁到 CF，这篇太及时了。请问 epubjs 那个坑你是怎么发现的？',18,'127.0.0.1','approved','2026-11-28T12:10:00.000Z');
INSERT OR IGNORE INTO Comment (id,post_id,parent_id,github_user_id,email_user_name,email_user_avatar,content,likes,ip,status,created_at) VALUES (1002,1001,1001,1002,'','','踩坑清单第四条深有同感，D1 的事务问题我也卡了半天。',7,'127.0.0.1','approved','2026-11-28T14:35:00.000Z');
INSERT OR IGNORE INTO Comment (id,post_id,parent_id,github_user_id,email_user_name,email_user_avatar,content,likes,ip,status,created_at) VALUES (1003,1001,NULL,1002,'','','按你说的先建库再迁，顺利多了，感谢！',5,'127.0.0.1','approved','2026-11-29T03:20:00.000Z');
INSERT OR IGNORE INTO Comment (id,post_id,parent_id,github_user_id,email_user_name,email_user_avatar,content,likes,ip,status,created_at) VALUES (1004,1002,NULL,1001,'','','收藏歌单做成公开的这个思路不错，同站点分享很方便。',4,'127.0.0.1','approved','2026-11-26T08:00:00.000Z');
INSERT OR IGNORE INTO Comment (id,post_id,parent_id,github_user_id,email_user_name,email_user_avatar,content,likes,ip,status,created_at) VALUES (1005,1003,NULL,1002,'','','海边那几张照片拍得真好。',3,'127.0.0.1','approved','2026-11-23T11:30:00.000Z');

-- 说说
INSERT OR IGNORE INTO Chatter (id,content,images,mood,likes,comments_count,status,created_at,updated_at) VALUES (1001,'把博客搬到 Cloudflare 了，全站零成本。最大的收获是：终于不用半夜爬起来看服务器挂没挂。','["https://img.ajcd.cc.cd/real-content/cloud-cover.webp"]','轻松',23,2,'published','2026-11-29T09:15:00.000Z','2026-11-29T09:15:00.000Z');
INSERT OR IGNORE INTO Chatter (id,content,images,mood,likes,comments_count,status,created_at,updated_at) VALUES (1002,'调了一整个晚上的 epubjs，最后发现只是 URL 少了 .epub 后缀。程序员的日常，破防。','[]','无奈',31,3,'published','2026-11-27T22:40:00.000Z','2026-11-27T22:40:00.000Z');
INSERT OR IGNORE INTO Chatter (id,content,images,mood,likes,comments_count,status,created_at,updated_at) VALUES (1003,'周末去海边坐了一下午，什么也没干。照片挑了几张放相册，光线是真的好。','["https://img.ajcd.cc.cd/real-content/seaside-cover.webp"]','开心',18,1,'published','2026-11-24T17:20:00.000Z','2026-11-24T17:20:00.000Z');
INSERT OR IGNORE INTO Chatter (id,content,images,mood,likes,comments_count,status,created_at,updated_at) VALUES (1004,'晚饭自己做的，卖相一般但味道还行。最近在试着少点外卖。','["https://img.ajcd.cc.cd/real-content/cafe-photo.webp"]','满足',12,0,'published','2026-11-20T19:05:00.000Z','2026-11-20T19:05:00.000Z');
INSERT OR IGNORE INTO ChatterComment (id,chatter_id,parent_id,github_user_id,email_user_name,email_user_avatar,content,likes,ip,status,created_at) VALUES (1001,1001,NULL,1001,'','','恭喜上岸！免费的确实香',5,'127.0.0.1','approved','2026-11-29T10:00:00.000Z');
INSERT OR IGNORE INTO ChatterComment (id,chatter_id,parent_id,github_user_id,email_user_name,email_user_avatar,content,likes,ip,status,created_at) VALUES (1002,1001,1001,1002,'','','同问，我也想迁，求教程',2,'127.0.0.1','approved','2026-11-29T11:30:00.000Z');
INSERT OR IGNORE INTO ChatterComment (id,chatter_id,parent_id,github_user_id,email_user_name,email_user_avatar,content,likes,ip,status,created_at) VALUES (1003,1002,NULL,1002,'','','这种 bug 最折磨人，看着简单',4,'127.0.0.1','approved','2026-11-28T09:00:00.000Z');

-- 留言板
INSERT OR IGNORE INTO Message (id,parent_id,github_user_id,content,ip,status,likes,email_user_name,email_user_avatar,created_at) VALUES (1001,NULL,1001,'第一次来，博客做得挺舒服的，收藏了！','127.0.0.1','approved',8,'','','2026-11-28T07:15:00.000Z');
INSERT OR IGNORE INTO Message (id,parent_id,github_user_id,content,ip,status,likes,email_user_name,email_user_avatar,created_at) VALUES (1002,1001,NULL,'谢谢，欢迎常来～','127.0.0.1','approved',3,'匿名访客','https://img.ajcd.cc.cd/real-content/street-photo.webp','2026-11-28T08:02:00.000Z');
INSERT OR IGNORE INTO Message (id,parent_id,github_user_id,content,ip,status,likes,email_user_name,email_user_avatar,created_at) VALUES (1003,NULL,1002,'部署教程写得很细，照着做省了不少时间。','127.0.0.1','approved',6,'','','2026-11-29T12:40:00.000Z');
INSERT OR IGNORE INTO Message (id,parent_id,github_user_id,content,ip,status,likes,email_user_name,email_user_avatar,created_at) VALUES (1004,NULL,NULL,'路过留个脚印 👣','127.0.0.1','approved',2,'匿名访客','https://img.ajcd.cc.cd/real-content/street-photo.webp','2026-11-26T13:45:00.000Z');

-- 相册与照片
INSERT OR IGNORE INTO Album (id,title,description,cover,photo_count,sort) VALUES (1001,'城市漫游','街角、光影、和一个人的傍晚','https://img.ajcd.cc.cd/real-content/street-photo.webp',3,20);
INSERT OR IGNORE INTO Album (id,title,description,cover,photo_count,sort) VALUES (1002,'山与海','周末出门走走拍的一些照片','https://img.ajcd.cc.cd/real-content/seaside-cover.webp',4,10);
INSERT OR IGNORE INTO Photo (id,album_id,url,caption,orientation,sort) VALUES (1001,1001,'https://img.ajcd.cc.cd/real-content/street-photo.webp','蓝调时刻的街角','landscape',1);
INSERT OR IGNORE INTO Photo (id,album_id,url,caption,orientation,sort) VALUES (1002,1001,'https://img.ajcd.cc.cd/real-content/cafe-photo.webp','午后的小咖啡馆','landscape',2);
INSERT OR IGNORE INTO Photo (id,album_id,url,caption,orientation,sort) VALUES (1003,1001,'https://img.ajcd.cc.cd/real-content/desk-cover.webp','周末的工作桌','landscape',3);
INSERT OR IGNORE INTO Photo (id,album_id,url,caption,orientation,sort) VALUES (1004,1002,'https://img.ajcd.cc.cd/real-content/seaside-cover.webp','面朝大海','landscape',1);
INSERT OR IGNORE INTO Photo (id,album_id,url,caption,orientation,sort) VALUES (1005,1002,'https://img.ajcd.cc.cd/real-content/mountain-photo.webp','清晨的山','landscape',2);
INSERT OR IGNORE INTO Photo (id,album_id,url,caption,orientation,sort) VALUES (1006,1002,'https://img.ajcd.cc.cd/real-content/book-cover.webp','一本书和一个下午','landscape',3);
INSERT OR IGNORE INTO Photo (id,album_id,url,caption,orientation,sort) VALUES (1007,1002,'https://img.ajcd.cc.cd/real-content/music-cover.webp','听歌的夜晚','landscape',4);

-- 开源项目
INSERT OR IGNORE INTO Project (id,name,slug,description,long_description,cover_image,tech_stack,link_github,status,status_label,is_featured,sort) VALUES (1001,'这个博客','ajie-blog','一个基于 Next.js + Cloudflare 的个人博客','用 OpenNext 部署到 Workers，D1 做数据库，R2 存图片、音乐和电子书，零成本运行。文章、相册、说说、留言、书城、音乐播放器都是自己一点点加的。','https://img.ajcd.cc.cd/real-content/cloud-cover.webp','["Next.js","Cloudflare","Prisma","OpenNext"]','https://github.com/ajie4979/Ajie_grkj','completed','运行中',1,10);
INSERT OR IGNORE INTO Project (id,name,slug,description,long_description,cover_image,tech_stack,link_github,status,status_label,is_featured,sort) VALUES (1002,'轻量工具箱','handy-tools','常用开发工具合集','把日常用到的格式化、编码转换、时间戳这些小工具集成到一个页面，打开就能用。','https://img.ajcd.cc.cd/real-content/desk-cover.webp','["TypeScript","Vite"]','','completed','开发中',1,9);
INSERT OR IGNORE INTO Project (id,name,slug,description,long_description,cover_image,tech_stack,link_github,status,status_label,is_featured,sort) VALUES (1003,'读书清单','reading-list','记录读过与想读的书','一个简单的书籍管理小应用，支持评分、标签和读书笔记。','https://img.ajcd.cc.cd/real-content/book-cover.webp','["Vue","Tailwind"]','','completed','规划中',0,8);

-- 友情链接
INSERT OR IGNORE INTO FriendLink (id,name,url,avatar,description,sort,is_approved) VALUES (1001,'Next.js 官方文档','https://nextjs.org/docs','https://github.com/nextjs.png','框架文档与示例',10,1);
INSERT OR IGNORE INTO FriendLink (id,name,url,avatar,description,sort,is_approved) VALUES (1002,'Cloudflare 文档','https://developers.cloudflare.com','https://github.com/cloudflare.png','Workers、D1、R2 文档',9,1);
INSERT OR IGNORE INTO FriendLink (id,name,url,avatar,description,sort,is_approved) VALUES (1003,'MDN Web Docs','https://developer.mozilla.org/zh-CN','https://developer.mozilla.org/favicon-48x48.png','Web 技术参考',8,1);

-- 书签导航
INSERT OR IGNORE INTO BookmarkCategory (id,name,icon,description,sort) VALUES (1001,'开发工具','tool','天天要用的几个站',30);
INSERT OR IGNORE INTO BookmarkCategory (id,name,icon,description,sort) VALUES (1002,'设计资源','design','灵感与素材',20);
INSERT OR IGNORE INTO BookmarkCategory (id,name,icon,description,sort) VALUES (1003,'学习','learn','文档与教程',10);
INSERT OR IGNORE INTO BookmarkSite (id,category_id,name,url,icon,description,platforms,sort) VALUES (1001,1001,'GitHub','https://github.com','','代码托管','["web"]',10);
INSERT OR IGNORE INTO BookmarkSite (id,category_id,name,url,icon,description,platforms,sort) VALUES (1002,1001,'Cloudflare Dashboard','https://dash.cloudflare.com','','CF 控制台','["web"]',9);
INSERT OR IGNORE INTO BookmarkSite (id,category_id,name,url,icon,description,platforms,sort) VALUES (1003,1001,'Vercel','https://vercel.com','','部署预览','["web"]',8);
INSERT OR IGNORE INTO BookmarkSite (id,category_id,name,url,icon,description,platforms,sort) VALUES (1004,1002,'Figma','https://figma.com','','设计协作','["web"]',10);
INSERT OR IGNORE INTO BookmarkSite (id,category_id,name,url,icon,description,platforms,sort) VALUES (1005,1002,'Unsplash','https://unsplash.com','','免费图片','["web"]',9);
INSERT OR IGNORE INTO BookmarkSite (id,category_id,name,url,icon,description,platforms,sort) VALUES (1006,1003,'MDN','https://developer.mozilla.org/zh-CN/docs/Learn','','Web 入门教程','["web"]',10);
INSERT OR IGNORE INTO BookmarkSite (id,category_id,name,url,icon,description,platforms,sort) VALUES (1007,1003,'菜鸟教程','https://www.runoob.com','','中文入门教程','["web"]',9);

-- 书城分类（真实分类，示例分类 9001/9002 已清除）
INSERT OR IGNORE INTO book_category (id,name,slug,description,sort) VALUES (1001,'工作文档','work-docs','项目方案与技术文档',10);
INSERT OR IGNORE INTO book_category (id,name,slug,description,sort) VALUES (1002,'文学随笔','literature','读过的书与文章',9);

-- 完成：真实内容已写入
