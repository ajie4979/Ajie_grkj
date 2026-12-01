const aboutRaw = `---
cover: "/images/58.webp"
---

## 关于本站

欢迎来到阿杰的个人空间。本站基于 [Starhiro](https://github.com/Xinghongia) 开源博客项目二次开发，如今整套服务都跑在 Cloudflare 上：**Workers 跑应用、D1 存数据、R2 放文件**，没有独立服务器，也不用为数据库续费。

站点地址：<https://ajcd.cc.cd>

## 技术栈

- **前端：** Next.js 16（App Router）+ React 19 + TypeScript + Tailwind CSS 4，玻璃拟态风格
- **运行时：** Cloudflare Workers，通过 OpenNext for Cloudflare 适配
- **数据：** Cloudflare D1（SQLite 内核），Prisma D1 adapter
- **文件：** Cloudflare R2，图片与电子书统一走 img.ajcd.cc.cd
- **后台：** Vue 3 + Element Plus，GitHub OAuth 白名单登录
- **代码：** 托管在 GitHub，本地推送后手动构建部署

## 这里有什么

- **文章与记录：** Markdown 文章（支持代码高亮）、说说动态、照片墙与相册
- **图书馆：** EPUB / TXT / PDF 在线阅读，可调字号、行距与阅读宽度，自动记录进度
- **音乐：** 全网搜索、歌词同步、站点公开收藏歌单——所有人都能听，只有站主能编辑
- **互动：** 留言板、文章评论、友链、项目展示、书签收藏夹
- **个性化：** Live2D 看板娘、背景图轮播、暗黑模式、RSS 订阅、访客统计、萌 ICP 备案

把这套站点从零搬到 Cloudflare 的完整过程，写在置顶文章《从零到上线：把个人博客搬到 Cloudflare 的完整记录》里；仓库中也有一份同名搭建教程可以对照。

## 在人间

夏夜，满天星斗。奶奶讲的故事与众不同，她不是说地上死一个人，天上就熄灭了一颗星星，而是说，地上死一个人，天上就又多了一个星星。

干吗变成星星呀？

给走夜道儿的人照个亮儿……

## 相关链接

- **原项目作者 GitHub：** [github.com/Xinghongia](https://github.com/Xinghongia)
- **原项目主页：** [Starhiro の小站](https://hiromu.top)
- **本站仓库：** [github.com/ajie4979/Ajie_grkj](https://github.com/ajie4979/Ajie_grkj)

> 基于开源，致敬原创。
`;

export default aboutRaw;
