# 示例数据（可一键清除）

给站点填充完整示例内容，用于查看实际效果。所有示例数据：

- **ID 固定在 9000~9099 段**，标题带 `【示例】` 前缀，不会和真实数据混淆
- 可随时用 `demo-clear.sql` 一键清除，自动恢复站点配置原值

## 包含内容

| 功能 | 示例 |
|---|---|
| 头像 | admin 头像 + 站点头像、背景、封面、社交链接 |
| 文章 | 4 篇（含完整 Markdown 正文、封面、分类、标签、评论） |
| 说说 | 3 条（带图片、心情、评论） |
| 留言 | 4 条（含回复楼） |
| 相册 | 2 个相册、7 张照片 |
| 项目 | 3 个开源项目 |
| 友链 | 3 条 |
| 书签导航 | 3 个分类、7 个站点 |
| 音乐 | 3 首真实可播放的 MP3（存于 R2） |
| 小说 | 2 本真实可阅读的 epub（存于 R2，各 3 章） |

## 清除示例数据（手动执行）

```bash
cd C:/Users/J/Desktop/Ajie_grkj/ddmer-1
export CLOUDFLARE_API_KEY=<你的Key>
export CLOUDFLARE_EMAIL=61421936@qq.com

npx wrangler d1 execute ddmer-blog-db --remote --file=scripts/demo-data/demo-clear.sql
```

同时删除 R2 里的示例媒体文件：

```bash
npx wrangler r2 object delete ddmer-blog-files/demo/song1.mp3
npx wrangler r2 object delete ddmer-blog-files/demo/song2.mp3
npx wrangler r2 object delete ddmer-blog-files/demo/song3.mp3
npx wrangler r2 object delete ddmer-blog-files/demo/demo-novel.epub
npx wrangler r2 object delete ddmer-blog-files/demo/demo-essay.epub
```

## 重新生成 SQL

```bash
PYTHONPATH= python scripts/demo-data/generate.py
```

会重新生成 `demo-seed.sql` 和 `demo-clear.sql`。

## 重新导入示例

```bash
npx wrangler d1 execute ddmer-blog-db --remote --file=scripts/demo-data/demo-seed.sql
```
