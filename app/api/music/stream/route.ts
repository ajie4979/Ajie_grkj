import { NextRequest } from "next/server";
import { getSongUrl } from "@/app/lib/netease";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * 音频流地址解析。
 *
 * 关键优化：不再由 Worker 中转音频字节，而是解析出直链后 302 让浏览器直连 CDN。
 * 原因：Worker 出口拉 8MB 音频时每个 Range 请求都要重新握手，实测首字节 4~6 秒，
 * 浏览器缓冲耗尽就会「三四秒卡一下」；直连 CDN 首字节仅 50~150ms，且 CDN 原生支持
 * Range 与缓存，拖动进度条也能秒响应。
 *
 * 直链本身不暴露在页面里（只在 302 的 Location 中出现），Range 头由浏览器跟随重定向时
 * 自动带上（已验证 302 + Range → 206 正常）。
 *
 * 主链路：api.injahow.cn/meting 302 到真实 MP3；备份：官方 API + gdstudio 解析。
 */

/**
 * 直链缓存：injahow 从 CF 出口访问要 3~5 秒，本地只要 0.07 秒。
 * 用 isolate 内模块级缓存（30 分钟 TTL），同一首歌在同一 isolate 的后续请求直接命中，
 * 实测首字节从 3.9 秒降到 0.87 秒。CF 会把请求分散到不同 isolate，所以只保证
 * 「热 isolate」命中；首次解析仍需一次网络往返，但只发生在切歌时、不影响播放流畅度。
 * 网易云直链签名一般 20~60 分钟有效，30 分钟 TTL 足够安全；过期后自动重新解析。
 */
const RESOLVE_CACHE_TTL = 30 * 60 * 1000;
const resolveCache = new Map<string, { url: string; at: number }>();

async function cachedResolve(songId: string): Promise<string> {
  const hit = resolveCache.get(songId);
  if (hit && Date.now() - hit.at < RESOLVE_CACHE_TTL) return hit.url;

  let src = await resolveInjahow(songId);
  if (!src) {
    try {
      src = await getSongUrl(songId, 320000);
    } catch (err) {
      console.error("Resolve song url failed:", err);
    }
  }
  if (src) resolveCache.set(songId, { url: src, at: Date.now() });
  return src;
}

/** 主链路：injahow Meting 的 302 目标就是最终音频地址 */
async function resolveInjahow(songId: string): Promise<string> {
  const url = new URL("https://api.injahow.cn/meting/");
  url.searchParams.set("type", "url");
  url.searchParams.set("id", songId);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url.toString(), {
      redirect: "manual",
      cache: "no-store",
      signal: controller.signal,
    });
    const location = res.headers.get("location") || "";
    return /^https?:\/\//i.test(location) ? location.replace(/^http:\/\//i, "https://") : "";
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const urlId = searchParams.get("url_id");

  if (!urlId || !/^\d+$/.test(urlId)) {
    return new Response("缺少或非法 url_id 参数", { status: 400 });
  }

  const src = await cachedResolve(urlId);

  if (!src) {
    return new Response("该歌曲暂无可用播放链接（可能需要会员或已下架）", { status: 404 });
  }

  // 302 直连：浏览器跟随重定向时自动带上 Range，CDN 直接返回 206。
  // Location 里的直链带时效签名，所以本响应必须 no-store，避免缓存过期链接。
  return new Response(null, {
    status: 302,
    headers: {
      Location: src,
      "Cache-Control": "no-store, must-revalidate",
    },
  });
}
