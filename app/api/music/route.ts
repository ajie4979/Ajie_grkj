import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import {
  getSongDetail,
  getSongUrl,
  type NeteaseSong,
} from "@/app/lib/netease";

// 歌单是动态数据，不允许 Next.js / CDN 缓存
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface SongData {
  id: string;
  title: string;
  artist: string;
  cover: string;
  src: string;
  lrcUrl: string;
  type: "netease" | "local";
  /** 网易云 url_id，用于流代理实时拉取 */
  url_id?: string;
  /** 网易云 lyric_id，用于歌词代理实时拉取 */
  lyric_id?: string;
  /** 本地音乐数据库 ID，用于下载 */
  dbId?: number;
}

/** 从网易云歌单页抓取歌曲 ID 列表（官方 Web API 无直接歌单详情接口） */
async function fetchPlaylistTrackIds(playlistId: string): Promise<string[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(`https://music.163.com/playlist?id=${playlistId}`, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
        Referer: "https://music.163.com/",
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return [];
    const html = await res.text();
    // 歌单页内嵌 <li data-res-id="123456"> 或 "songId":123456
    const ids = new Set<string>();
    for (const m of html.matchAll(/data-res-id="(\d+)"/g)) ids.add(m[1]);
    for (const m of html.matchAll(/"songId"\s*:\s*"?(\d+)"?/g)) ids.add(m[1]);
    for (const m of html.matchAll(/"id"\s*:\s*(\d{6,})/g)) ids.add(m[1]);
    return [...ids].slice(0, 100);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function getNeteaseSongs(playlistId: string | null, songIds: string | null): Promise<SongData[]> {
  let ids: string[] = [];

  if (playlistId) {
    ids = await fetchPlaylistTrackIds(playlistId);
  } else if (songIds) {
    ids = songIds.split(",").map((s) => s.trim()).filter((s) => /^\d+$/.test(s));
  }

  if (ids.length === 0) return [];

  // 官方 song/detail 支持批量，一次拿全元信息，避免 N 次请求
  let tracks: NeteaseSong[] = [];
  try {
    tracks = await getSongDetail(ids);
  } catch (err) {
    console.error("Netease song detail failed:", err);
    return [];
  }
  if (tracks.length === 0) return [];

  // 只为前 30 首解析播放链接，避免冷启动请求过多导致 Worker CPU 超限
  const needUrl = tracks.slice(0, 30);
  const urlResults = await Promise.all(
    needUrl.map(async (t) => {
      try {
        return await getSongUrl(t.url_id, 320000);
      } catch {
        return "";
      }
    })
  );
  const urlMap = new Map(needUrl.map((t, i) => [t.id, urlResults[i]]));

  return tracks
    .filter((t) => urlMap.has(t.id) && urlMap.get(t.id))
    .map((t) => ({
      id: t.id,
      title: t.title,
      artist: t.artist,
      cover: t.cover,
      src: `/api/music/stream?url_id=${t.url_id}`,
      lrcUrl: `/api/music/lyrics?lyric_id=${t.lyric_id}`,
      type: "netease" as const,
      url_id: t.url_id,
      lyric_id: t.lyric_id,
    }));
}

async function getLocalSongs(): Promise<SongData[]> {
  const musics = await prisma.music.findMany({
    where: { type: "local" },
    orderBy: { sort: "asc" },
  });

  return musics.map((m) => {
    // 优先使用 lrcSrc（独立 LRC 文件），没有就用 lrc（数据库里嵌入的 LRC 文本）
    const lrcUrl =
      m.lrcSrc ||
      (m.lrc ? `/api/music/lrc-text?dbId=${m.id}` : "");
    return {
      id: `local-${m.id}`,
      title: m.title,
      artist: m.artist,
      cover: m.cover,
      src: m.src,
      lrcUrl,
      type: "local" as const,
      dbId: m.id,
    };
  });
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const source = searchParams.get("source");
    const playlistId = searchParams.get("id");
    const songIds = searchParams.get("ids");
    // 只获取本地音乐
    if (source === "local") {
      const songs = await getLocalSongs();
      return NextResponse.json(songs);
    }

    // 只获取网易云音乐
    if (source === "netease") {
      if (!playlistId && !songIds) {
        return NextResponse.json(
          { error: "需要提供 id (歌单ID) 或 ids (歌曲ID,逗号分隔)" },
          { status: 400 }
        );
      }
      const songs = await getNeteaseSongs(playlistId, songIds);
      return NextResponse.json(songs);
    }

    // 默认：合并两者（如果有网易云配置）
    let neteaseSongs: SongData[] = [];
    let localSongs: SongData[] = [];

    // 获取本地音乐
    localSongs = await getLocalSongs();

    // 如果有网易云配置，也获取网易云音乐
    if (playlistId || songIds) {
      try {
        neteaseSongs = await getNeteaseSongs(playlistId, songIds);
      } catch (e) {
        console.error("Netease fetch error:", e);
      }
    }

    // 合并：本地音乐在前，网易云在后
    const allSongs = [...localSongs, ...neteaseSongs];
    return NextResponse.json(allSongs);
  } catch (err) {
    console.error("Music API error:", err);
    return NextResponse.json(
      { error: "获取音乐数据失败" },
      { status: 500 }
    );
  }
}
