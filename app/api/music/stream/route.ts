import { NextRequest } from "next/server";
import { getSongUrl } from "@/app/lib/netease";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * 音频流代理。
 * 主链路：api.injahow.cn/meting/?type=url&id=  —— 返回 302 到真实 MP3，
 *         服务端只需跟随重定向拿音频字节，不解析 JSON、不受网易云对 CF 出口 IP 的风控影响。
 * 备份链路：官方 API + gdstudio 解析出的直链（本地出口可用，CF 出口偶发被风控）。
 * 前端始终访问本接口，真实直链不暴露；Range 头透传，支持拖动进度条。
 */

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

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

  // 主链路优先；失败再走官方/gdstudio 解析
  let src = await resolveInjahow(urlId);
  if (!src) {
    try {
      src = await getSongUrl(urlId, 320000);
    } catch (err) {
      console.error("Resolve song url failed:", err);
    }
  }

  if (!src) {
    return new Response("该歌曲暂无可用播放链接（可能需要会员或已下架）", { status: 404 });
  }

  try {
    const range = req.headers.get("range");
    const audioRes = await fetch(src, {
      headers: {
        "User-Agent": UA,
        Referer: "https://music.163.com/",
        ...(range ? { Range: range } : {}),
      },
      cache: "no-store",
    });

    if (!audioRes.ok && audioRes.status !== 206) {
      return new Response("音乐资源不可用", { status: audioRes.status });
    }

    const headers = new Headers();
    headers.set("Content-Type", audioRes.headers.get("Content-Type") || "audio/mpeg");
    headers.set("Accept-Ranges", "bytes");
    // 音频内容本身稳定，缓存 1 小时；链接解析仍在服务端实时进行
    headers.set("Cache-Control", "public, max-age=3600, stale-while-revalidate=600");
    const contentRange = audioRes.headers.get("Content-Range");
    const contentLength = audioRes.headers.get("Content-Length");
    if (contentRange) headers.set("Content-Range", contentRange);
    if (contentLength) headers.set("Content-Length", contentLength);

    return new Response(audioRes.body, {
      status: audioRes.status === 206 ? 206 : 200,
      headers,
    });
  } catch (err) {
    console.error("Music stream proxy error:", err);
    return new Response("流媒体代理失败", { status: 502 });
  }
}
