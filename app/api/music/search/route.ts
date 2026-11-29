import { NextRequest, NextResponse } from "next/server";
import { searchSongs, searchSongsFallback, enrichWithDetails, type NeteaseSong } from "@/app/lib/netease";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** 全站音乐搜索：网易云官方主链路，gdstudio 备份链路 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const keyword = (searchParams.get("q") || "").trim();
  const limit = Number(searchParams.get("limit") || 20);

  if (!keyword) {
    return NextResponse.json({ error: "请输入搜索关键词" }, { status: 400 });
  }
  if (keyword.length > 60) {
    return NextResponse.json({ error: "搜索关键词过长" }, { status: 400 });
  }

  let songs: NeteaseSong[] = [];
  let source = "netease";

  const safeLimit = Number.isFinite(limit) ? limit : 20;
  try {
    songs = await searchSongs(keyword, safeLimit);
    // 搜索接口只返回 picId，用 song/detail 批量补全封面
    songs = await enrichWithDetails(songs);
  } catch (err) {
    console.error("Netease search failed, trying fallback:", err);
  }

  if (songs.length === 0) {
    songs = await searchSongsFallback(keyword, safeLimit);
    if (songs.length > 0) songs = await enrichWithDetails(songs);
    source = "gdstudio";
  }

  return NextResponse.json({
    songs,
    source,
    keyword,
  });
}
