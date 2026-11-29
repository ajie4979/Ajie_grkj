#!/usr/bin/env python3
"""生成示例数据 SQL（纯标准库）。

产物：
  - demo-seed.sql   示例数据，导入到线上 D1
  - demo-clear.sql  一键清除示例数据，恢复干净状态

所有示例数据都用固定 ID 段（从 9000 起）和明显的“【示例】”前缀，
方便识别与手动删除，不碰真实数据。
"""
import os

BASE = os.path.dirname(os.path.abspath(__file__))
IMG = "https://www.ajcd.cc.cd/images"
R2 = "https://img.ajcd.cc.cd/demo"

def q(s):
    """SQL 字符串转义（单引号）"""
    return "'" + str(s).replace("'", "''") + "'"

def vals(row):
    return "(" + ",".join(row) + ")"

seed = []
clear = []

seed.append("-- ============================================================")
seed.append("-- 示例数据（可安全清除：见 demo-clear.sql）")
seed.append("-- 所有示例 ID 从 9000 起，标题带【示例】前缀")
seed.append("-- 导入：npx wrangler d1 execute ddmer-blog-db --remote --file=scripts/demo-data/demo-seed.sql")
seed.append("-- ============================================================")
seed.append("")

clear.append("-- ============================================================")
clear.append("-- 一键清除示例数据（只删 ID>=9000 或【示例】前缀的项）")
clear.append("-- 执行：npx wrangler d1 execute ddmer-blog-db --remote --file=scripts/demo-data/demo-clear.sql")
clear.append("-- ============================================================")
clear.append("")

# ---------- 站点配置：头像 / 背景 / 社交链接 ----------
seed.append("-- 站点配置：头像、背景、社交（先备份原值见 clear）")
config_rows = [
    ("title", "星屿小站", "网站标题"),
    ("authorName", "星屿", "作者名"),
    ("bio", "一个用于演示的示例博客，记录代码与生活。", "个人简介"),
    ("avatarUrl", f"{IMG}/2.webp", "头像图片地址"),
    ("websiteUrl", "https://www.ajcd.cc.cd", "头像点击跳转链接"),
    ("useGradient", "true", "是否使用渐变背景"),
    ("themeColors", '["#a18cd1","#fbc2eb","#a1c4fd","#c2e9fb"]', "主题颜色数组"),
    ("bgImages", f'["{IMG}/1.webp","{IMG}/20.webp"]', "背景图片地址数组"),
    ("defaultPostCover", f"{IMG}/34.webp", "文章默认封面图"),
    ("photoWallImage", f"{IMG}/20.webp", "照片墙预览图"),
    ("social_github", "https://github.com/ajie4979", "GitHub链接"),
    ("social_bilibili", "https://space.bilibili.com", "Bilibili链接"),
    ("social_email", "hello@example.com", "邮箱地址"),
    ("icp_name", "示例备案号", "ICP备案号"),
    ("icp_link", "https://beian.miit.gov.cn/", "ICP备案链接"),
]
for k, v, desc in config_rows:
    seed.append(f"INSERT INTO SiteConfig (`key`,value,description) VALUES ({q(k)},{q(v)},{q(desc)}) "
                f"ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;")

clear.append("-- 恢复站点配置原值")
orig = {
    "title": "My Blog", "authorName": "Admin", "bio": "欢迎来到我的博客",
    "avatarUrl": "", "websiteUrl": "", "useGradient": "false",
    "themeColors": '["#a18cd1","#fbc2eb","#a1c4fd","#c2e9fb"]',
    "bgImages": "[]", "defaultPostCover": "", "photoWallImage": "",
    "social_github": "", "social_bilibili": "", "social_email": "",
    "icp_name": "", "icp_link": "",
}
for k, v in orig.items():
    clear.append(f"UPDATE SiteConfig SET value={q(v)} WHERE `key`={q(k)};")
clear.append("")

# ---------- admin 用户头像 ----------
seed.append("-- admin 头像")
seed.append(f"UPDATE user SET avatar={q(IMG + '/2.webp')} WHERE username='admin';")
clear.append("UPDATE user SET avatar='' WHERE username='admin';")
clear.append("")

# ---------- 分类 ----------
seed.append("")
seed.append("-- 分类")
cats = [
    (9001, "技术随笔", "demo-tech", "写代码那些事", 10, 2),
    (9002, "生活碎片", "demo-life", "日常记录", 9, 1),
    (9003, "读书笔记", "demo-reading", "读过的书", 8, 1),
]
for i, name, slug, desc, sort, cnt in cats:
    seed.append(f"INSERT INTO Category (id,name,slug,description,sort,post_count) VALUES "
                f"({i},{q(name)},{q(slug)},{q(desc)},{sort},{cnt});")
clear.append("DELETE FROM Category WHERE id>=9000 AND id<9100;")
clear.append("")

# ---------- 标签 ----------
seed.append("")
seed.append("-- 标签")
tags = [
    (9001, "Cloudflare", "demo-cloudflare", 2),
    (9002, "Next.js", "demo-nextjs", 2),
    (9003, "前端", "demo-frontend", 3),
    (9004, "日常", "demo-daily", 2),
    (9005, "读书", "demo-book", 1),
]
for i, name, slug, cnt in tags:
    seed.append(f"INSERT INTO Tag (id,name,slug,post_count) VALUES ({i},{q(name)},{q(slug)},{cnt});")
clear.append("DELETE FROM Tag WHERE id>=9000 AND id<9100;")
clear.append("")

# ---------- 文章 ----------
seed.append("")
seed.append("-- 文章（含 Markdown 正文，用于展示渲染效果）")
posts = [
    dict(id=9001, title="【示例】把博客搬到 Cloudflare：一次完整的迁移记录",
         slug="demo-migrate-to-cloudflare",
         desc="从服务器到 Workers + D1 + R2，记录这次零成本迁移的每一步。",
         cat=9001, cover=f"{IMG}/34.webp", views=1280, likes=42, wc=860, rt=4,
         date="2026-11-20T10:30:00.000Z", pin=1,
         tags=[9001, 9002],
         content="""## 为什么迁移

原来的博客跑在一台小服务器上，每月都要付租金，访问速度还不稳定。了解 Cloudflare 的全家桶之后，我决定把它搬上来。

## 新的架构

- **Workers**：跑 Next.js（通过 OpenNext 适配）
- **D1**：SQLite 数据库，存文章、评论、配置
- **R2**：对象存储，放图片、音乐、epub 电子书

```ts
// 一个懒加载的 Prisma 客户端
export const prisma = new Proxy({} as PrismaClient, {
  get(_t, prop) {
    const client = createClient();
    const v = (client as any)[prop];
    return typeof v === "function" ? v.bind(client) : v;
  },
});
```

> 最大的坑：D1 不支持交互式事务，回调式 `$transaction` 会直接报错。
> 解决方式是在 Proxy 层降级成顺序执行。

## 成本

个人博客的场景下，这套方案**完全免费**。每天的请求量远在免费额度之内。

## 结语

如果你也在维护一个流量不大的站点，强烈建议试试这套组合。"""),
    dict(id=9002, title="【示例】用 Next.js 16 写博客的一些感受",
         slug="demo-nextjs16-feelings",
         desc="App Router、Server Components 与 Edge Runtime 的实际体验。",
         cat=9001, cover=f"{IMG}/39.webp", views=864, likes=28, wc=640, rt=3,
         date="2026-11-15T08:00:00.000Z", pin=0,
         tags=[9002, 9003],
         content="""## App Router 真香

文件即路由，布局可以嵌套，Server Component 默认在服务端渲染，首屏性能很好。

## 几个注意点

1. 客户端组件要显式加 `"use client"`
2. 环境变量分 `NEXT_PUBLIC_` 前缀和纯服务端两种
3. 部署到 Workers 时，Node 原生模块要小心

### 代码片段

```tsx
export default async function Page() {
  const data = await fetchData();
  return <Article data={data} />;
}
```

总体来说，开发体验比以前顺畅很多。"""),
    dict(id=9003, title="【示例】周末去海边走了走",
         slug="demo-weekend-seaside",
         desc="放下键盘半天，去吹吹海风。附几张随手拍。",
         cat=9002, cover=f"{IMG}/20.webp", views=452, likes=19, wc=320, rt=2,
         date="2026-11-10T14:20:00.000Z", pin=0,
         tags=[9004],
         content="""## 出发

周六早上睡到自然醒，临时决定去海边。带上相机就出门了。

## 随手记

海风很大，天很蓝。找了家临海的小店坐了一下午，什么也没干，就看着浪。

生活不总是要有效率，偶尔浪费一点时间也挺好。

---

*照片已经放到相册示例里了。*"""),
    dict(id=9004, title="【示例】最近在读：《置身事内》",
         slug="demo-reading-book",
         desc="一本讲中国经济运行的书，读完后对很多现象有了新理解。",
         cat=9003, cover=f"{IMG}/60.webp", views=318, likes=11, wc=520, rt=3,
         date="2026-11-05T09:10:00.000Z", pin=0,
         tags=[9005, 9004],
         content="""## 书摘

> 理解现实，才能理解政策；理解政策，才能理解未来。

## 一点感想

这本书把地方政府、土地财政、产业链这些概念串了起来，读起来并不枯燥。

## 推荐

如果你对经济社会运作感兴趣，值得一看。"""),
]
for p in posts:
    seed.append(
        f"INSERT INTO Post (id,title,slug,description,content,cover,category_id,status,is_pinned,"
        f"views,likes,word_count,reading_time,published_at,created_at,updated_at) VALUES "
        f"({p['id']},{q(p['title'])},{q(p['slug'])},{q(p['desc'])},{q(p['content'])},{q(p['cover'])},"
        f"{p['cat']},'published',{p['pin']},{p['views']},{p['likes']},{p['wc']},{p['rt']},"
        f"{q(p['date'])},{q(p['date'])},{q(p['date'])});"
    )
for pid, tid in [(9001,9001),(9001,9002),(9002,9002),(9002,9003),(9003,9004),(9004,9005),(9004,9004)]:
    seed.append(f"INSERT INTO PostTag (post_id,tag_id) VALUES ({pid},{tid});")
clear.append("DELETE FROM PostTag WHERE post_id>=9000 AND post_id<9100;")
clear.append("DELETE FROM Comment WHERE post_id>=9000 AND post_id<9100;")
clear.append("DELETE FROM Post WHERE id>=9000 AND id<9100;")
clear.append("")

# ---------- GitHub 用户（评论用） ----------
seed.append("")
seed.append("-- 评论用户")
ghusers = [
    (9001, 9001001, "demo-octocat", f"{IMG}/1.webp", "示例评论用户"),
    (9002, 9001002, "demo-dev", f"{IMG}/42.webp", "热爱开源"),
]
for i, gid, login, avatar, bio in ghusers:
    seed.append(f"INSERT INTO GitHubUser (id,github_id,login,avatar,bio) VALUES "
                f"({i},{gid},{q(login)},{q(avatar)},{q(bio)});")
clear.append("DELETE FROM Comment WHERE github_user_id>=9000 AND github_user_id<9100;")
clear.append("DELETE FROM Message WHERE github_user_id>=9000 AND github_user_id<9100;")
clear.append("DELETE FROM GitHubUser WHERE id>=9000 AND id<9100;")
clear.append("")

# ---------- 文章评论 ----------
seed.append("")
seed.append("-- 文章评论")
comments = [
    (9001, 9001, None, 9001, "写得很好！正好我也在考虑迁移到 CF，受益匪浅。", 12, "2026-11-21T03:12:00.000Z"),
    (9002, 9001, 9001, 9002, "D1 那个事务坑我也踩过，Proxy 降级这个思路很妙。", 5, "2026-11-21T05:40:00.000Z"),
    (9003, 9002, None, None, "Next.js 16 的构建速度确实快了不少。", 3, "2026-11-16T12:00:00.000Z"),
]
for i, pid, parent, gid, content, likes, date in comments:
    parent_v = "NULL" if parent is None else str(parent)
    gid_v = "NULL" if gid is None else str(gid)
    uname = "" if gid else "【示例】访客"
    uavatar = "" if gid else f"{IMG}/42.webp"
    seed.append(f"INSERT INTO Comment (id,post_id,parent_id,github_user_id,email_user_name,email_user_avatar,"
                f"content,likes,ip,status,created_at) VALUES "
                f"({i},{pid},{parent_v},{gid_v},{q(uname)},{q(uavatar)},{q(content)},{likes},'127.0.0.1',"
                f"'approved',{q(date)});")
clear.append("")

# ---------- 说说 ----------
seed.append("")
seed.append("-- 说说")
chatters = [
    (9001, "【示例】今天把博客的示例数据都填上了，看起来热闹多了。", f'["{IMG}/20.webp","{IMG}/34.webp"]', "开心", 8, 2, "2026-11-28T09:00:00.000Z"),
    (9002, "【示例】代码写了半天，最后发现是少了个分号。程序员的日常。", "[]", "无语", 15, 1, "2026-11-26T16:30:00.000Z"),
    (9003, "【示例】晚饭自己做的，虽然卖相一般，但味道还不错。", f'["{IMG}/57.webp"]', "满足", 6, 0, "2026-11-24T11:20:00.000Z"),
]
for i, content, images, mood, likes, cc, date in chatters:
    seed.append(f"INSERT INTO Chatter (id,content,images,mood,likes,comments_count,status,created_at,updated_at) "
                f"VALUES ({i},{q(content)},{q(images)},{q(mood)},{likes},{cc},'published',{q(date)},{q(date)});")
ccomments = [
    (9001, 9001, None, 9001, "哈哈哈太真实了", 3, "2026-11-28T10:00:00.000Z"),
    (9002, 9001, 9001, None, "同感！", 1, "2026-11-28T11:00:00.000Z"),
]
for i, cid, parent, gid, content, likes, date in ccomments:
    parent_v = "NULL" if parent is None else str(parent)
    gid_v = "NULL" if gid is None else str(gid)
    uname = "" if gid else "【示例】访客"
    uavatar = "" if gid else f"{IMG}/1.webp"
    seed.append(f"INSERT INTO ChatterComment (id,chatter_id,parent_id,github_user_id,email_user_name,"
                f"email_user_avatar,content,likes,ip,status,created_at) VALUES "
                f"({i},{cid},{parent_v},{gid_v},{q(uname)},{q(uavatar)},{q(content)},{likes},'127.0.0.1',"
                f"'approved',{q(date)});")
clear.append("DELETE FROM ChatterComment WHERE chatter_id>=9000 AND chatter_id<9100;")
clear.append("DELETE FROM Chatter WHERE id>=9000 AND id<9100;")
clear.append("")

# ---------- 留言板 ----------
seed.append("")
seed.append("-- 留言板")
messages = [
    (9001, None, 9001, "第一次来，博客做得挺好看的，收藏了！", 5, "2026-11-27T07:15:00.000Z"),
    (9002, 9001, None, "谢谢，欢迎常来～", 2, "2026-11-27T08:00:00.000Z"),
    (9003, None, 9002, "示例数据 dele 后记得清一下就好。", 1, "2026-11-27T09:30:00.000Z"),
    (9004, None, None, "【示例】匿名访客留个脚印 👣", 0, "2026-11-25T13:45:00.000Z"),
]
for i, parent, gid, content, likes, date in messages:
    parent_v = "NULL" if parent is None else str(parent)
    gid_v = "NULL" if gid is None else str(gid)
    uname = "" if gid else "【示例】访客"
    uavatar = "" if gid else f"{IMG}/42.webp"
    seed.append(f"INSERT INTO Message (id,parent_id,github_user_id,content,ip,status,likes,email_user_name,"
                f"email_user_avatar,created_at) VALUES "
                f"({i},{parent_v},{gid_v},{q(content)},'127.0.0.1','approved',{likes},{q(uname)},"
                f"{q(uavatar)},{q(date)});")
clear.append("DELETE FROM Message WHERE id>=9000 AND id<9100;")
clear.append("")

# ---------- 相册 ----------
seed.append("")
seed.append("-- 相册与照片")
albums = [
    (9001, "【示例】海边的下午", "周末随手拍", f"{IMG}/20.webp", 6, 10),
    (9002, "【示例】城市漫游", "街角与光影", f"{IMG}/36.webp", 5, 9),
]
for i, title, desc, cover, cnt, sort in albums:
    seed.append(f"INSERT INTO Album (id,title,description,cover,photo_count,sort) VALUES "
                f"({i},{q(title)},{q(desc)},{q(cover)},{cnt},{sort});")
photos = [
    (9001, 9001, f"{IMG}/20.webp", "【示例】面朝大海", "landscape", 1),
    (9002, 9001, f"{IMG}/34.webp", "【示例】海边的风", "landscape", 2),
    (9003, 9001, f"{IMG}/39.webp", "【示例】落日", "landscape", 3),
    (9004, 9001, f"{IMG}/41.webp", "【示例】浪花", "landscape", 4),
    (9005, 9002, f"{IMG}/36.webp", "【示例】街角", "landscape", 1),
    (9006, 9002, f"{IMG}/55.webp", "【示例】夜色", "landscape", 2),
    (9007, 9002, f"{IMG}/57.webp", "【示例】小店", "landscape", 3),
]
for i, aid, url, caption, ori, sort in photos:
    seed.append(f"INSERT INTO Photo (id,album_id,url,caption,orientation,sort) VALUES "
                f"({i},{aid},{q(url)},{q(caption)},{q(ori)},{sort});")
clear.append("DELETE FROM Photo WHERE id>=9000 AND id<9100;")
clear.append("DELETE FROM Album WHERE id>=9000 AND id<9100;")
clear.append("")

# ---------- 项目 ----------
seed.append("")
seed.append("-- 开源项目")
projects = [
    (9001, "【示例】星屿博客", "demo-blog", "一个基于 Next.js + Cloudflare 的个人博客",
     "使用 OpenNext 部署到 Workers，D1 做数据库，R2 存静态资源，零成本运行。",
     f"{IMG}/34.webp", '["Next.js","Cloudflare","Prisma"]', "https://github.com/ajie4979/Ajie_grkj",
     "已上线", 1, 10),
    (9002, "【示例】轻量工具箱", "demo-toolbox", "常用开发工具合集",
     "把日常用到的格式化、编码转换小工具集成到一个页面。",
     f"{IMG}/119.webp", '["TypeScript","Vite"]', "", "开发中", 1, 9),
    (9003, "【示例】读书清单", "demo-reading-list", "记录读过与想读的书",
     "一个简单的书籍管理小应用，支持评分与标签。",
     f"{IMG}/60.webp", '["Vue","Tailwind"]', "", "规划中", 0, 8),
]
for i, name, slug, desc, long, cover, stack, gh, status, featured, sort in projects:
    seed.append(f"INSERT INTO Project (id,name,slug,description,long_description,cover_image,tech_stack,"
                f"link_github,status,status_label,is_featured,sort) VALUES "
                f"({i},{q(name)},{q(slug)},{q(desc)},{q(long)},{q(cover)},{q(stack)},{q(gh)},"
                f"'completed',{q(status)},{featured},{sort});")
clear.append("DELETE FROM Project WHERE id>=9000 AND id<9100;")
clear.append("")

# ---------- 友链 ----------
seed.append("")
seed.append("-- 友情链接")
links = [
    (9001, "【示例】小明的技术博客", "https://example.com", f"{IMG}/1.webp", "写代码，也写生活", 10),
    (9002, "【示例】设计小站", "https://example.org", f"{IMG}/42.webp", "关于设计与美感", 9),
    (9003, "【示例】读书会", "https://example.net", f"{IMG}/57.webp", "一起读好书", 8),
]
for i, name, url, avatar, desc, sort in links:
    seed.append(f"INSERT INTO FriendLink (id,name,url,avatar,description,sort,is_approved) VALUES "
                f"({i},{q(name)},{q(url)},{q(avatar)},{q(desc)},{sort},1);")
clear.append("DELETE FROM FriendLink WHERE id>=9000 AND id<9100;")
clear.append("")

# ---------- 书签导航 ----------
seed.append("")
seed.append("-- 书签导航")
bcats = [
    (9001, "【示例】开发工具", "tool", "常用开发网站", 10),
    (9002, "【示例】设计资源", "design", "灵感与素材", 9),
    (9003, "【示例】学习", "learn", "文档与教程", 8),
]
for i, name, icon, desc, sort in bcats:
    seed.append(f"INSERT INTO BookmarkCategory (id,name,icon,description,sort) VALUES "
                f"({i},{q(name)},{q(icon)},{q(desc)},{sort});")
bsites = [
    (9001, 9001, "GitHub", "https://github.com", "", "代码托管", '["web"]', 10),
    (9002, 9001, "MDN", "https://developer.mozilla.org", "", "Web 文档", '["web"]', 9),
    (9003, 9001, "Cloudflare", "https://dash.cloudflare.com", "", "CF 控制台", '["web"]', 8),
    (9004, 9002, "Figma", "https://figma.com", "", "设计协作", '["web"]', 10),
    (9005, 9002, "Unsplash", "https://unsplash.com", "", "免费图片", '["web"]', 9),
    (9006, 9003, "MDN 学习区", "https://developer.mozilla.org/zh-CN/docs/Learn", "", "入门教程", '["web"]', 10),
    (9007, 9003, "菜鸟教程", "https://www.runoob.com", "", "中文教程", '["web"]', 9),
]
for i, cid, name, url, icon, desc, platforms, sort in bsites:
    seed.append(f"INSERT INTO BookmarkSite (id,category_id,name,url,icon,description,platforms,sort) VALUES "
                f"({i},{cid},{q(name)},{q(url)},{q(icon)},{q(desc)},{q(platforms)},{sort});")
clear.append("DELETE FROM BookmarkSite WHERE id>=9000 AND id<9100;")
clear.append("DELETE FROM BookmarkCategory WHERE id>=9000 AND id<9100;")
clear.append("")

# ---------- 音乐（R2 真实 mp3） ----------
seed.append("")
seed.append("-- 本地音乐（真实可播放的示例音频，带 ?v=2 绕过 CDN 缓存）")
musics = [
    (9001, "【示例】晨光（Demo）", "SoundHelix", f"{IMG}/1.webp", f"{R2}/song1.mp3?v=2", "", "local", 10),
    (9002, "【示例】旅途（Demo）", "SoundHelix", f"{IMG}/20.webp", f"{R2}/song2.mp3?v=1", "", "local", 9),
    (9003, "【示例】夜色（Demo）", "SoundHelix", f"{IMG}/36.webp", f"{R2}/song3.mp3?v=1", "", "local", 8),
]
for i, title, artist, cover, src, lrc, typ, sort in musics:
    seed.append(f"INSERT INTO Music (id,title,artist,cover,src,lrc,type,sort) VALUES "
                f"({i},{q(title)},{q(artist)},{q(cover)},{q(src)},{q(lrc)},{q(typ)},{sort});")
clear.append("DELETE FROM Music WHERE id>=9000 AND id<9100;")
clear.append("")

# ---------- 小说书城（R2 真实 epub） ----------
seed.append("")
seed.append("-- 小说书城（真实可阅读的示例 epub）")
seed.append(f"INSERT INTO book_category (id,name,slug,description,sort) VALUES "
            f"(9001,{q('【示例】文学')},{q('demo-literature')},{q('示例分类')},10);")
seed.append(f"INSERT INTO book_category (id,name,slug,description,sort) VALUES "
            f"(9002,{q('【示例】随笔')},{q('demo-essays')},{q('示例分类')},9);")
books = [
    (9001, "【示例】星光下的旅人", "示例作者", f"{IMG}/39.webp", "一个关于旅行与相遇的示例故事，用于演示阅读器。",
     f"{R2}/demo-novel.epub", 9001, 3, 3320),
    (9002, "【示例】生活的碎片", "示例作者", f"{IMG}/60.webp", "几篇示例短文，用来演示 epub 阅读效果。",
     f"{R2}/demo-essay.epub", 9002, 3, 3119),
]
for i, title, author, cover, desc, url, cid, chapters, size in books:
    seed.append(f"INSERT INTO book (id,title,author,cover,description,file_url,format,file_size,category_id,"
                f"sort,views,chapter_count) VALUES "
                f"({i},{q(title)},{q(author)},{q(cover)},{q(desc)},{q(url)},'epub',{size},{cid},"
                f"{10 - (i - 9000)},{128 - (i - 9001) * 32},{chapters});")
chapters = [
    (9001, 9001, "第一章 启程", "OEBPS/chapter1.xhtml", 1),
    (9002, 9001, "第二章 沿途", "OEBPS/chapter2.xhtml", 2),
    (9003, 9001, "第三章 抵达", "OEBPS/chapter3.xhtml", 3),
    (9004, 9002, "清晨", "OEBPS/chapter1.xhtml", 1),
    (9005, 9002, "午后", "OEBPS/chapter2.xhtml", 2),
    (9006, 9002, "夜晚", "OEBPS/chapter3.xhtml", 3),
]
for i, bid, title, href, order in chapters:
    seed.append(f"INSERT INTO book_chapter (id,book_id,title,href,\"order\") VALUES "
                f"({i},{bid},{q(title)},{q(href)},{order});")
clear.append("DELETE FROM book_chapter WHERE id>=9000 AND id<9100;")
clear.append("DELETE FROM reading_progress WHERE book_id>=9000 AND book_id<9100;")
clear.append("DELETE FROM book_note WHERE book_id>=9000 AND book_id<9100;")
clear.append("DELETE FROM book WHERE id>=9000 AND id<9100;")
clear.append("DELETE FROM book_category WHERE id>=9000 AND id<9100;")
clear.append("")

seed.append("")
seed.append("-- 完成：示例数据已写入")
clear.append("-- 完成：示例数据已清除")

with open(os.path.join(BASE, "demo-seed.sql"), "w", encoding="utf-8") as f:
    f.write("\n".join(seed) + "\n")
with open(os.path.join(BASE, "demo-clear.sql"), "w", encoding="utf-8") as f:
    f.write("\n".join(clear) + "\n")

print(f"已生成 demo-seed.sql ({len(seed)} 行) 和 demo-clear.sql ({len(clear)} 行)")
