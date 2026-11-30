# 部署踩坑记录（Cloudflare 版本）

记录这个项目从旧架构迁移到 Cloudflare 过程中实际踩过的坑。每一条都写清了**症状、根因、修复方式**，方便排查类似问题。

> 部署步骤见 **[搭建教程.md](./搭建教程.md)**，配置说明见 **[docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)**。
> 旧的 Nginx / Mixed Content 踩坑已随服务器方案一起废弃。

---

## 1. D1 不支持交互式事务

**症状**：调用 `$transaction(async (tx) => { ... })` 直接报错，删文章 / 相册级联操作失败。

**根因**：Cloudflare D1 是 SQLite 内核，不支持交互式事务（begin / commit / rollback 跨请求）。

**修复**：`app/lib/prisma.ts` 用 Proxy 包一层客户端，遇到 `$transaction` 降级为顺序执行：

```ts
if (prop === "$transaction") {
  return async (fn: any) => fn(client);
}
```

语义一致但没有原子性——个人博客场景影响很小，极端情况（中途出错）可能留下孤立数据。

---

## 2. Turbopack 构建 panic

**症状**：`next build` 在 Workers 适配场景下崩溃，报 Turbopack 相关错误。

**修复**：所有构建脚本固定用 `--webpack`。`package.json` 里：

```json
"build": "... next build --webpack"
```

不要去掉这个参数。

---

## 3. R2 无 CORS 头导致 epub 一直"加载中"

**症状**：EPUB 阅读页永远转圈，curl 测代理接口却全是 200。

**根因**：epubjs 用 `fetch` + Range 按字节读 zip，直连 R2 时因缺少 CORS 头被浏览器拦截。curl 不受 CORS 限制，所以数据链路测试全过，浏览器里却卡死。

**修复**：加同源代理 `/api/books/[id]/[...file]`，Worker 去 R2 取文件再转发浏览器，透传 Range 请求。阅读页不再直连 R2。

---

## 4. epubjs 把无扩展名 URL 当目录

**症状**：明明有同源代理，EPUB 还是卡加载。浏览器 Network 里能看到请求了
`api/books/9001/META-INF/container.xml` → 404。

**根因**：epubjs 的 `determineType()` 看 URL **路径的扩展名**：
- URL 带 `.epub` → 按单个 zip 文件解析
- URL 无扩展名 → 判为"解压目录"，去拼 `META-INF/container.xml`

我们的代理地址 `/api/books/9001/file` 没有扩展名，触发了目录分支，拼错路径就永远等不到解析结果。

**修复**：
1. 阅读页 EPUB 地址改成 `/api/books/{id}/file.epub`
2. 代理路由改成 catch-all `[id]/[...file]/route.ts`，兼容任意后缀

---

## 5. 安全头把 EPUB / PDF 阅读器干掉

**症状**：PDF 报"ajcd.cc.cd 拒绝了我的连接请求"，EPUB 白屏；TXT 正常。

**根因**：安全加固时给全站加了：

```
X-Frame-Options: DENY
Content-Security-Policy: frame-ancestors 'none'
```

PDF 用 `<iframe>` 预览、epubjs 内部也用 iframe 渲染章节，浏览器看到被加载文档带 `DENY` 就拒绝显示。
TXT 是纯 React 文本渲染，不走 iframe，所以独善其身。

**修复**（`middleware.ts`）：
- `X-Frame-Options` 改为 `SAMEORIGIN`
- CSP 的 `frame-ancestors` 改为 `'self'`
- 补上 `frame-src 'self' blob: data:` 和 `worker-src`（epubjs 用 blob 加载章节）

这样本站内部 iframe 正常，外部网站仍无法嵌套本站页面，安全性不降。

---

## 6. 无参数 URL 被 CDN 缓存 404

**症状**：PDF 文件刚传到 R2 时访问了一次拿到 404，之后即使文件已上传也一直 404。

**根因**：404 响应被 CDN 缓存了。

**修复**：给 `file_url` 加版本号参数绕开缓存，例如 `demo-reader.pdf?v=2`。

---

## 7. 免费版 CPU 超限（1102 错误）

**症状**：登录时偶发 1102，Worker 日志显示 CPU 超限。

**根因**：Workers 免费版单请求 CPU 限额 10ms，登录的 bcrypt 哈希偶尔超时。

**修复**：升级 $5/月 Workers 套餐即可。
注意免费版**不支持** `limits.cpu_ms` 配置，不要往 `wrangler.jsonc` 里加这个字段（加了会报错）。

---

## 8. 音乐音源失效的应对

**症状**：第三方音乐接口说挂就挂，播放器整个哑火。

**经验**：关键链路不能只依赖一个外部接口。当前 `app/lib/netease.ts` 的策略：

- 主线路：稳定的 302 直链服务
- 备用：网易云官方接口 / gdstudio
- 搜索结果用 `song/detail` 补封面地址

后续若主线路失效，只需改这一个文件，前端无需改动。

---

## 9. 部署后瞬时 500/503

**症状**：刚 `cf:deploy` 完访问页面，偶发 500 或 503。

**根因**：Worker 滚动更新期，新旧版本切换。

**修复**：不用处理，等几秒再测即可。验证脚本最好先预检几个接口都返回 200 再开始测。

---

## 10. 浏览器验证的注意事项

- 本机 Chrome 需要走代理才能访问外网，代理地址看环境变量 `HTTPS_PROXY`，不要写死端口
- 用 `playwright-core` + 系统 Chrome（`C:/Program Files/Google/Chrome/Application/chrome.exe`），
  不要下载 Playwright 自带浏览器
- **about:blank 页面里 `fetch` 外站图片会 CORS 失败**，不能用它判断图片死活；用 `curl` 或页面里的 `<img>` 标签验证
- Windows Git Bash 下 `/tmp` 路径不通，临时文件写到项目目录内
- 页面是客户端渲染时，`domcontentloaded` 后要等 8~10 秒正文才会出来，太早抓到的是空壳

---

## 验证方法小结

| 场景 | 用什么 |
|---|---|
| 数据链路 / 图片是否可达 | `curl`（不受 CORS 影响）|
| 浏览器里 iframe / CORS / epubjs 行为 | 真实 Chrome + playwright-core |
| D1 数据结构 | `npx wrangler d1 execute ... --remote --json` |
| Worker 运行状态 | `npx wrangler tail` 看实时日志 |
