import { NextRequest } from "next/server";
import { getLyric } from "@/app/lib/netease";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** 歌词代理：走网易云官方 API，避免 Meting 上游失效与跨域问题 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lyricId = searchParams.get("lyric_id");

  if (!lyricId || !/^\d+$/.test(lyricId)) {
    return new Response("缺少或非法 lyric_id 参数", { status: 400 });
  }

  try {
    const lrc = await getLyric(lyricId);
    return new Response(lrc || "", {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (err) {
    console.error("Lyric proxy error:", err);
    return new Response("歌词获取失败", { status: 502 });
  }
}
