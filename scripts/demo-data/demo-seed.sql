-- ============================================================
-- 示例数据（可安全清除：见 demo-clear.sql）
-- 所有示例 ID 从 9000 起，标题带【示例】前缀
-- 导入：npx wrangler d1 execute ddmer-blog-db --remote --file=scripts/demo-data/demo-seed.sql
-- ============================================================

-- 站点配置：头像、背景、社交（先备份原值见 clear）
INSERT INTO SiteConfig (`key`,value,description) VALUES ('title','星屿小站','网站标题') ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;
INSERT INTO SiteConfig (`key`,value,description) VALUES ('authorName','星屿','作者名') ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;
INSERT INTO SiteConfig (`key`,value,description) VALUES ('bio','一个用于演示的示例博客，记录代码与生活。','个人简介') ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;
INSERT INTO SiteConfig (`key`,value,description) VALUES ('avatarUrl','https://www.ajcd.cc.cd/images/2.webp','头像图片地址') ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;
INSERT INTO SiteConfig (`key`,value,description) VALUES ('websiteUrl','https://www.ajcd.cc.cd','头像点击跳转链接') ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;
INSERT INTO SiteConfig (`key`,value,description) VALUES ('useGradient','true','是否使用渐变背景') ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;
INSERT INTO SiteConfig (`key`,value,description) VALUES ('themeColors','["#a18cd1","#fbc2eb","#a1c4fd","#c2e9fb"]','主题颜色数组') ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;
INSERT INTO SiteConfig (`key`,value,description) VALUES ('bgImages','["https://www.ajcd.cc.cd/images/1.webp","https://www.ajcd.cc.cd/images/20.webp"]','背景图片地址数组') ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;
INSERT INTO SiteConfig (`key`,value,description) VALUES ('defaultPostCover','https://www.ajcd.cc.cd/images/34.webp','文章默认封面图') ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;
INSERT INTO SiteConfig (`key`,value,description) VALUES ('photoWallImage','https://www.ajcd.cc.cd/images/20.webp','照片墙预览图') ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;
INSERT INTO SiteConfig (`key`,value,description) VALUES ('social_github','https://github.com/ajie4979','GitHub链接') ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;
INSERT INTO SiteConfig (`key`,value,description) VALUES ('social_bilibili','https://space.bilibili.com','Bilibili链接') ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;
INSERT INTO SiteConfig (`key`,value,description) VALUES ('social_email','hello@example.com','邮箱地址') ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;
INSERT INTO SiteConfig (`key`,value,description) VALUES ('icp_name','示例备案号','ICP备案号') ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;
INSERT INTO SiteConfig (`key`,value,description) VALUES ('icp_link','https://beian.miit.gov.cn/','ICP备案链接') ON CONFLICT(`key`) DO UPDATE SET value=excluded.value, description=excluded.description;
-- admin 头像
UPDATE user SET avatar='https://www.ajcd.cc.cd/images/2.webp' WHERE username='admin';

-- 分类
INSERT INTO Category (id,name,slug,description,sort,post_count) VALUES (9001,'技术随笔','demo-tech','写代码那些事',10,2);
INSERT INTO Category (id,name,slug,description,sort,post_count) VALUES (9002,'生活碎片','demo-life','日常记录',9,1);
INSERT INTO Category (id,name,slug,description,sort,post_count) VALUES (9003,'读书笔记','demo-reading','读过的书',8,1);

-- 标签
INSERT INTO Tag (id,name,slug,post_count) VALUES (9001,'Cloudflare','demo-cloudflare',2);
INSERT INTO Tag (id,name,slug,post_count) VALUES (9002,'Next.js','demo-nextjs',2);
INSERT INTO Tag (id,name,slug,post_count) VALUES (9003,'前端','demo-frontend',3);
INSERT INTO Tag (id,name,slug,post_count) VALUES (9004,'日常','demo-daily',2);
INSERT INTO Tag (id,name,slug,post_count) VALUES (9005,'读书','demo-book',1);

-- 文章（含 Markdown 正文，用于展示渲染效果）
INSERT INTO Post (id,title,slug,description,content,cover,category_id,status,is_pinned,views,likes,word_count,reading_time,published_at,created_at,updated_at) VALUES (9001,'【示例】把博客搬到 Cloudflare：一次完整的迁移记录','demo-migrate-to-cloudflare','从服务器到 Workers + D1 + R2，记录这次零成本迁移的每一步。','## 为什么迁移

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

如果你也在维护一个流量不大的站点，强烈建议试试这套组合。','https://www.ajcd.cc.cd/images/34.webp',9001,'published',1,1280,42,860,4,'2026-11-20T10:30:00.000Z','2026-11-20T10:30:00.000Z','2026-11-20T10:30:00.000Z');
INSERT INTO Post (id,title,slug,description,content,cover,category_id,status,is_pinned,views,likes,word_count,reading_time,published_at,created_at,updated_at) VALUES (9002,'【示例】用 Next.js 16 写博客的一些感受','demo-nextjs16-feelings','App Router、Server Components 与 Edge Runtime 的实际体验。','## App Router 真香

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

总体来说，开发体验比以前顺畅很多。','https://www.ajcd.cc.cd/images/39.webp',9001,'published',0,864,28,640,3,'2026-11-15T08:00:00.000Z','2026-11-15T08:00:00.000Z','2026-11-15T08:00:00.000Z');
INSERT INTO Post (id,title,slug,description,content,cover,category_id,status,is_pinned,views,likes,word_count,reading_time,published_at,created_at,updated_at) VALUES (9003,'【示例】周末去海边走了走','demo-weekend-seaside','放下键盘半天，去吹吹海风。附几张随手拍。','## 出发

周六早上睡到自然醒，临时决定去海边。带上相机就出门了。

## 随手记

海风很大，天很蓝。找了家临海的小店坐了一下午，什么也没干，就看着浪。

生活不总是要有效率，偶尔浪费一点时间也挺好。

---

*照片已经放到相册示例里了。*','https://www.ajcd.cc.cd/images/20.webp',9002,'published',0,452,19,320,2,'2026-11-10T14:20:00.000Z','2026-11-10T14:20:00.000Z','2026-11-10T14:20:00.000Z');
INSERT INTO Post (id,title,slug,description,content,cover,category_id,status,is_pinned,views,likes,word_count,reading_time,published_at,created_at,updated_at) VALUES (9004,'【示例】最近在读：《置身事内》','demo-reading-book','一本讲中国经济运行的书，读完后对很多现象有了新理解。','## 书摘

> 理解现实，才能理解政策；理解政策，才能理解未来。

## 一点感想

这本书把地方政府、土地财政、产业链这些概念串了起来，读起来并不枯燥。

## 推荐

如果你对经济社会运作感兴趣，值得一看。','https://www.ajcd.cc.cd/images/60.webp',9003,'published',0,318,11,520,3,'2026-11-05T09:10:00.000Z','2026-11-05T09:10:00.000Z','2026-11-05T09:10:00.000Z');
INSERT INTO PostTag (post_id,tag_id) VALUES (9001,9001);
INSERT INTO PostTag (post_id,tag_id) VALUES (9001,9002);
INSERT INTO PostTag (post_id,tag_id) VALUES (9002,9002);
INSERT INTO PostTag (post_id,tag_id) VALUES (9002,9003);
INSERT INTO PostTag (post_id,tag_id) VALUES (9003,9004);
INSERT INTO PostTag (post_id,tag_id) VALUES (9004,9005);
INSERT INTO PostTag (post_id,tag_id) VALUES (9004,9004);

-- 评论用户
INSERT INTO GitHubUser (id,github_id,login,avatar,bio) VALUES (9001,9001001,'demo-octocat','https://www.ajcd.cc.cd/images/1.webp','示例评论用户');
INSERT INTO GitHubUser (id,github_id,login,avatar,bio) VALUES (9002,9001002,'demo-dev','https://www.ajcd.cc.cd/images/42.webp','热爱开源');

-- 文章评论
INSERT INTO Comment (id,post_id,parent_id,github_user_id,email_user_name,email_user_avatar,content,likes,ip,status,created_at) VALUES (9001,9001,NULL,9001,'','','写得很好！正好我也在考虑迁移到 CF，受益匪浅。',12,'127.0.0.1','approved','2026-11-21T03:12:00.000Z');
INSERT INTO Comment (id,post_id,parent_id,github_user_id,email_user_name,email_user_avatar,content,likes,ip,status,created_at) VALUES (9002,9001,9001,9002,'','','D1 那个事务坑我也踩过，Proxy 降级这个思路很妙。',5,'127.0.0.1','approved','2026-11-21T05:40:00.000Z');
INSERT INTO Comment (id,post_id,parent_id,github_user_id,email_user_name,email_user_avatar,content,likes,ip,status,created_at) VALUES (9003,9002,NULL,NULL,'【示例】访客','https://www.ajcd.cc.cd/images/42.webp','Next.js 16 的构建速度确实快了不少。',3,'127.0.0.1','approved','2026-11-16T12:00:00.000Z');

-- 说说
INSERT INTO Chatter (id,content,images,mood,likes,comments_count,status,created_at,updated_at) VALUES (9001,'【示例】今天把博客的示例数据都填上了，看起来热闹多了。','["https://www.ajcd.cc.cd/images/20.webp","https://www.ajcd.cc.cd/images/34.webp"]','开心',8,2,'published','2026-11-28T09:00:00.000Z','2026-11-28T09:00:00.000Z');
INSERT INTO Chatter (id,content,images,mood,likes,comments_count,status,created_at,updated_at) VALUES (9002,'【示例】代码写了半天，最后发现是少了个分号。程序员的日常。','[]','无语',15,1,'published','2026-11-26T16:30:00.000Z','2026-11-26T16:30:00.000Z');
INSERT INTO Chatter (id,content,images,mood,likes,comments_count,status,created_at,updated_at) VALUES (9003,'【示例】晚饭自己做的，虽然卖相一般，但味道还不错。','["https://www.ajcd.cc.cd/images/57.webp"]','满足',6,0,'published','2026-11-24T11:20:00.000Z','2026-11-24T11:20:00.000Z');
INSERT INTO ChatterComment (id,chatter_id,parent_id,github_user_id,email_user_name,email_user_avatar,content,likes,ip,status,created_at) VALUES (9001,9001,NULL,9001,'','','哈哈哈太真实了',3,'127.0.0.1','approved','2026-11-28T10:00:00.000Z');
INSERT INTO ChatterComment (id,chatter_id,parent_id,github_user_id,email_user_name,email_user_avatar,content,likes,ip,status,created_at) VALUES (9002,9001,9001,NULL,'【示例】访客','https://www.ajcd.cc.cd/images/1.webp','同感！',1,'127.0.0.1','approved','2026-11-28T11:00:00.000Z');

-- 留言板
INSERT INTO Message (id,parent_id,github_user_id,content,ip,status,likes,email_user_name,email_user_avatar,created_at) VALUES (9001,NULL,9001,'第一次来，博客做得挺好看的，收藏了！','127.0.0.1','approved',5,'','','2026-11-27T07:15:00.000Z');
INSERT INTO Message (id,parent_id,github_user_id,content,ip,status,likes,email_user_name,email_user_avatar,created_at) VALUES (9002,9001,NULL,'谢谢，欢迎常来～','127.0.0.1','approved',2,'【示例】访客','https://www.ajcd.cc.cd/images/42.webp','2026-11-27T08:00:00.000Z');
INSERT INTO Message (id,parent_id,github_user_id,content,ip,status,likes,email_user_name,email_user_avatar,created_at) VALUES (9003,NULL,9002,'示例数据 dele 后记得清一下就好。','127.0.0.1','approved',1,'','','2026-11-27T09:30:00.000Z');
INSERT INTO Message (id,parent_id,github_user_id,content,ip,status,likes,email_user_name,email_user_avatar,created_at) VALUES (9004,NULL,NULL,'【示例】匿名访客留个脚印 👣','127.0.0.1','approved',0,'【示例】访客','https://www.ajcd.cc.cd/images/42.webp','2026-11-25T13:45:00.000Z');

-- 相册与照片
INSERT INTO Album (id,title,description,cover,photo_count,sort) VALUES (9001,'【示例】海边的下午','周末随手拍','https://www.ajcd.cc.cd/images/20.webp',6,10);
INSERT INTO Album (id,title,description,cover,photo_count,sort) VALUES (9002,'【示例】城市漫游','街角与光影','https://www.ajcd.cc.cd/images/36.webp',5,9);
INSERT INTO Photo (id,album_id,url,caption,orientation,sort) VALUES (9001,9001,'https://www.ajcd.cc.cd/images/20.webp','【示例】面朝大海','landscape',1);
INSERT INTO Photo (id,album_id,url,caption,orientation,sort) VALUES (9002,9001,'https://www.ajcd.cc.cd/images/34.webp','【示例】海边的风','landscape',2);
INSERT INTO Photo (id,album_id,url,caption,orientation,sort) VALUES (9003,9001,'https://www.ajcd.cc.cd/images/39.webp','【示例】落日','landscape',3);
INSERT INTO Photo (id,album_id,url,caption,orientation,sort) VALUES (9004,9001,'https://www.ajcd.cc.cd/images/41.webp','【示例】浪花','landscape',4);
INSERT INTO Photo (id,album_id,url,caption,orientation,sort) VALUES (9005,9002,'https://www.ajcd.cc.cd/images/36.webp','【示例】街角','landscape',1);
INSERT INTO Photo (id,album_id,url,caption,orientation,sort) VALUES (9006,9002,'https://www.ajcd.cc.cd/images/55.webp','【示例】夜色','landscape',2);
INSERT INTO Photo (id,album_id,url,caption,orientation,sort) VALUES (9007,9002,'https://www.ajcd.cc.cd/images/57.webp','【示例】小店','landscape',3);

-- 开源项目
INSERT INTO Project (id,name,slug,description,long_description,cover_image,tech_stack,link_github,status,status_label,is_featured,sort) VALUES (9001,'【示例】星屿博客','demo-blog','一个基于 Next.js + Cloudflare 的个人博客','使用 OpenNext 部署到 Workers，D1 做数据库，R2 存静态资源，零成本运行。','https://www.ajcd.cc.cd/images/34.webp','["Next.js","Cloudflare","Prisma"]','https://github.com/ajie4979/Ajie_grkj','completed','已上线',1,10);
INSERT INTO Project (id,name,slug,description,long_description,cover_image,tech_stack,link_github,status,status_label,is_featured,sort) VALUES (9002,'【示例】轻量工具箱','demo-toolbox','常用开发工具合集','把日常用到的格式化、编码转换小工具集成到一个页面。','https://www.ajcd.cc.cd/images/119.webp','["TypeScript","Vite"]','','completed','开发中',1,9);
INSERT INTO Project (id,name,slug,description,long_description,cover_image,tech_stack,link_github,status,status_label,is_featured,sort) VALUES (9003,'【示例】读书清单','demo-reading-list','记录读过与想读的书','一个简单的书籍管理小应用，支持评分与标签。','https://www.ajcd.cc.cd/images/60.webp','["Vue","Tailwind"]','','completed','规划中',0,8);

-- 友情链接
INSERT INTO FriendLink (id,name,url,avatar,description,sort,is_approved) VALUES (9001,'【示例】小明的技术博客','https://example.com','https://www.ajcd.cc.cd/images/1.webp','写代码，也写生活',10,1);
INSERT INTO FriendLink (id,name,url,avatar,description,sort,is_approved) VALUES (9002,'【示例】设计小站','https://example.org','https://www.ajcd.cc.cd/images/42.webp','关于设计与美感',9,1);
INSERT INTO FriendLink (id,name,url,avatar,description,sort,is_approved) VALUES (9003,'【示例】读书会','https://example.net','https://www.ajcd.cc.cd/images/57.webp','一起读好书',8,1);

-- 书签导航
INSERT INTO BookmarkCategory (id,name,icon,description,sort) VALUES (9001,'【示例】开发工具','tool','常用开发网站',10);
INSERT INTO BookmarkCategory (id,name,icon,description,sort) VALUES (9002,'【示例】设计资源','design','灵感与素材',9);
INSERT INTO BookmarkCategory (id,name,icon,description,sort) VALUES (9003,'【示例】学习','learn','文档与教程',8);
INSERT INTO BookmarkSite (id,category_id,name,url,icon,description,platforms,sort) VALUES (9001,9001,'GitHub','https://github.com','','代码托管','["web"]',10);
INSERT INTO BookmarkSite (id,category_id,name,url,icon,description,platforms,sort) VALUES (9002,9001,'MDN','https://developer.mozilla.org','','Web 文档','["web"]',9);
INSERT INTO BookmarkSite (id,category_id,name,url,icon,description,platforms,sort) VALUES (9003,9001,'Cloudflare','https://dash.cloudflare.com','','CF 控制台','["web"]',8);
INSERT INTO BookmarkSite (id,category_id,name,url,icon,description,platforms,sort) VALUES (9004,9002,'Figma','https://figma.com','','设计协作','["web"]',10);
INSERT INTO BookmarkSite (id,category_id,name,url,icon,description,platforms,sort) VALUES (9005,9002,'Unsplash','https://unsplash.com','','免费图片','["web"]',9);
INSERT INTO BookmarkSite (id,category_id,name,url,icon,description,platforms,sort) VALUES (9006,9003,'MDN 学习区','https://developer.mozilla.org/zh-CN/docs/Learn','','入门教程','["web"]',10);
INSERT INTO BookmarkSite (id,category_id,name,url,icon,description,platforms,sort) VALUES (9007,9003,'菜鸟教程','https://www.runoob.com','','中文教程','["web"]',9);

-- 本地音乐（真实可播放的示例音频，带 ?v=2 绕过 CDN 缓存）
INSERT INTO Music (id,title,artist,cover,src,lrc,type,sort) VALUES (9001,'【示例】晨光（Demo）','SoundHelix','https://www.ajcd.cc.cd/images/1.webp','https://img.ajcd.cc.cd/demo/song1.mp3?v=2','','local',10);
INSERT INTO Music (id,title,artist,cover,src,lrc,type,sort) VALUES (9002,'【示例】旅途（Demo）','SoundHelix','https://www.ajcd.cc.cd/images/20.webp','https://img.ajcd.cc.cd/demo/song2.mp3?v=1','','local',9);
INSERT INTO Music (id,title,artist,cover,src,lrc,type,sort) VALUES (9003,'【示例】夜色（Demo）','SoundHelix','https://www.ajcd.cc.cd/images/36.webp','https://img.ajcd.cc.cd/demo/song3.mp3?v=1','','local',8);

-- 小说书城（真实可阅读的示例 epub）
INSERT INTO book_category (id,name,slug,description,sort) VALUES (9001,'【示例】文学','demo-literature','示例分类',10);
INSERT INTO book_category (id,name,slug,description,sort) VALUES (9002,'【示例】随笔','demo-essays','示例分类',9);
INSERT INTO book (id,title,author,cover,description,file_url,format,file_size,category_id,sort,views,chapter_count) VALUES (9001,'【示例】星光下的旅人','示例作者','https://www.ajcd.cc.cd/images/39.webp','一个关于旅行与相遇的示例故事，用于演示阅读器。','https://img.ajcd.cc.cd/demo/demo-novel.epub','epub',3320,9001,-8991,9101,3);
INSERT INTO book (id,title,author,cover,description,file_url,format,file_size,category_id,sort,views,chapter_count) VALUES (9002,'【示例】生活的碎片','示例作者','https://www.ajcd.cc.cd/images/60.webp','几篇示例短文，用来演示 epub 阅读效果。','https://img.ajcd.cc.cd/demo/demo-essay.epub','epub',3119,9002,-8992,9102,3);
INSERT INTO book_chapter (id,book_id,title,href,"order") VALUES (9001,9001,'第一章 启程','OEBPS/chapter1.xhtml',1);
INSERT INTO book_chapter (id,book_id,title,href,"order") VALUES (9002,9001,'第二章 沿途','OEBPS/chapter2.xhtml',2);
INSERT INTO book_chapter (id,book_id,title,href,"order") VALUES (9003,9001,'第三章 抵达','OEBPS/chapter3.xhtml',3);
INSERT INTO book_chapter (id,book_id,title,href,"order") VALUES (9004,9002,'清晨','OEBPS/chapter1.xhtml',1);
INSERT INTO book_chapter (id,book_id,title,href,"order") VALUES (9005,9002,'午后','OEBPS/chapter2.xhtml',2);
INSERT INTO book_chapter (id,book_id,title,href,"order") VALUES (9006,9002,'夜晚','OEBPS/chapter3.xhtml',3);

-- 完成：示例数据已写入
