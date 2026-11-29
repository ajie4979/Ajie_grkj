import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { decodeToken } from "@/app/lib/auth";

// 收藏是站点公开歌单：所有人可读可播，编辑需登录
// 用短缓存提升性能；写操作走 POST 自动 no-store
export const dynamic = "force-dynamic";
export const revalidate = 0;

/** 从 Bearer token 解析 GitHub 用户 id，失败返回 null（只读无需登录） */
async function getGithubUserId(request: Request): Promise<number | null> {
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  try {
    const payload = await decodeToken(auth.slice(7));
    if (payload.type !== "github") return null;
    const id = parseInt(String(payload.sub ?? ""), 10);
    if (isNaN(id)) return null;
    const gh = await prisma.gitHubUser.findUnique({ where: { id }, select: { id: true } });
    return gh ? id : null;
  } catch {
    return null;
  }
}

/** 数据库行 → 前端 Song（src/lrcUrl 走在线代理重建，不落库） */
function rowToSong(row: {
  song_id: string;
  title: string;
  artist: string;
  cover: string;
  url_id: string;
  lyric_id: string;
}) {
  const urlId = row.url_id || row.song_id;
  const lyricId = row.lyric_id || row.song_id;
  return {
    id: row.song_id,
    title: row.title,
    artist: row.artist,
    cover: row.cover,
    src: `/api/music/stream?url_id=${encodeURIComponent(urlId)}`,
    lrcUrl: `/api/music/lyrics?lyric_id=${encodeURIComponent(lyricId)}`,
    lyrics: [],
    type: "netease" as const,
    url_id: urlId,
    lyric_id: lyricId,
  };
}

/** GET：公开读取站点收藏歌单（访客也能看、能播） */
export async function GET() {
  try {
    const rows = await prisma.musicFavorite.findMany({
      orderBy: { id: "asc" },
      select: {
        song_id: true,
        title: true,
        artist: true,
        cover: true,
        url_id: true,
        lyric_id: true,
      },
    });
    return NextResponse.json({ songs: rows.map(rowToSong) });
  } catch (err) {
    console.error("读取收藏失败:", err);
    return NextResponse.json({ error: "读取收藏失败" }, { status: 500 });
  }
}

/** POST：覆盖式保存收藏歌单，需 GitHub 登录（防止访客乱改） */
export async function POST(request: Request) {
  const uid = await getGithubUserId(request);
  if (uid === null) {
    return NextResponse.json({ error: "请先登录 GitHub 账号后再收藏" }, { status: 401 });
  }
  try {
    const body = await request.json();
    const raw: unknown = body?.songs;
    if (!Array.isArray(raw)) {
      return NextResponse.json({ error: "songs 必须是数组" }, { status: 400 });
    }
    if (raw.length > 1000) {
      return NextResponse.json({ error: "收藏数量超过上限（1000）" }, { status: 400 });
    }

    // 按 song_id 去重、字段截断，防脏数据撑爆 D1
    const seen = new Set<string>();
    const rows: {
      song_id: string;
      title: string;
      artist: string;
      cover: string;
      url_id: string;
      lyric_id: string;
      added_by: number;
    }[] = [];
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const s = item as Record<string, unknown>;
      const id = String(s.id ?? "").slice(0, 128);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      rows.push({
        song_id: id,
        title: String(s.title ?? "未知歌曲").slice(0, 300),
        artist: String(s.artist ?? "").slice(0, 300),
        cover: String(s.cover ?? "").slice(0, 1000),
        url_id: String(s.url_id ?? id).slice(0, 128),
        lyric_id: String(s.lyric_id ?? id).slice(0, 128),
        added_by: uid,
      });
    }

    // 全量覆盖：deleteMany + createMany，D1 无交互事务故不包事务
    await prisma.musicFavorite.deleteMany({});
    if (rows.length > 0) {
      await prisma.musicFavorite.createMany({ data: rows });
    }
    return NextResponse.json({ success: true, count: rows.length });
  } catch (err) {
    console.error("保存收藏失败:", err);
    return NextResponse.json({ error: "保存收藏失败" }, { status: 500 });
  }
}
