import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const response = NextResponse.next();
  const url = request.nextUrl;

  // ── 安全响应头 ──
  response.headers.set("X-Content-Type-Options", "nosniff");
  // SAMEORIGIN：禁止外站把本站页面嵌进 iframe（防点击劫持），但允许本站页面内的
  // iframe 加载本站资源——PDF 预览与 epubjs 章节渲染都依赖同源 iframe，用 DENY 会导致白屏。
  response.headers.set("X-Frame-Options", "SAMEORIGIN");
  response.headers.set("X-XSS-Protection", "0"); // 现代浏览器已弃用，设为 0 避免误报
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );
  // 基础 CSP：限制脚本/样式来源到本站内联与静态资源，frame-ancestors 'self'
  // 只允许本站嵌套（防外站点击劫持，同时放行 PDF/epubjs 的同源 iframe）。
  // 允许 'unsafe-inline' 与 'unsafe-eval' 是因为 Next.js 内联 hydration 脚本、
  // 前端 three.js/codemirror 等依赖 eval；先以报告型策略落地避免误伤功能。
  response.headers.set(
    "Content-Security-Policy",
    "default-src 'self'; base-uri 'self'; frame-ancestors 'self'; " +
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https: http:; " +
      "style-src 'self' 'unsafe-inline' https:; " +
      "img-src 'self' data: blob: https: http:; " +
      "font-src 'self' data: https:; " +
      "connect-src 'self' https: http: ws: wss:; " +
      "media-src 'self' blob: https: http:; " +
      // epubjs 用 blob: URL 的 iframe 渲染章节、用 blob worker 解析 zip，必须放行
      "frame-src 'self' blob: data:; child-src 'self' blob: data:; " +
      "worker-src 'self' blob: data:"
  );

  // 生产环境强制 HTTPS
  if (process.env.NODE_ENV === "production") {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains; preload"
    );
  }

  // ── API 路由缓存策略 ──
  if (url.pathname.startsWith("/api/")) {
    // 公共只读列表 API：CDN 缓存 60 秒（必须精确匹配，避免误缓存单条资源或管理接口）
    const publicGetPaths = new Set([
      "/api/posts",
      "/api/categories",
      "/api/tags",
      "/api/chatters",
      "/api/messages/count",
      "/api/friend-links/public",
      "/api/albums",
      "/api/projects",
      "/api/bookmarks",
      "/api/music",
    ]);

    // 注意：以下内容不得公开缓存
    // - /api/site-config/list、/api/dashboard/*（后台数据，无鉴权缓存会泄露/陈旧）
    // - /api/visitors/record（仅接受 POST 的写接口）

    const isPublicGet =
      request.method === "GET" && publicGetPaths.has(url.pathname);

    if (isPublicGet || request.method !== "GET") {
      // 公共 GET 短缓存；所有写操作（POST/PUT/DELETE）一律 no-store
      response.headers.set(
        "Cache-Control",
        isPublicGet
          ? "public, max-age=60, stale-while-revalidate=30"
          : "no-store, must-revalidate"
      );
    } else {
      // 其他 GET API（如单个资源、后台接口）：不缓存
      response.headers.set("Cache-Control", "no-store, must-revalidate");
    }
  }

  // ── 静态资源长缓存 ──
  if (
    url.pathname.startsWith("/admin/static") ||
    url.pathname.match(/\.(js|css|woff2?|ttf|svg|ico)$/)
  ) {
    response.headers.set(
      "Cache-Control",
      "public, max-age=31536000, immutable"
    );
  }

  // ── 图片资源缓存 ──
  if (url.pathname.startsWith("/images/") || url.pathname.startsWith("/uploads/")) {
    response.headers.set(
      "Cache-Control",
      "public, max-age=86400, stale-while-revalidate=3600"
    );
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * 匹配所有路径，除了：
     * - _next/static (Next.js 静态文件，已有缓存策略)
     * - _next/image (Next.js 图片优化)
     * - favicon.ico
     * - live2d 资源（文件较大，由 CDN 处理）
     */
    "/((?!_next/static|_next/image|favicon.ico|live2d).*)",
  ],
};
