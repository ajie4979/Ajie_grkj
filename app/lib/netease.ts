/**
 * 网易云音乐官方 Web API 轻量封装
 *
 * 说明：
 * - 只走 music.163.com/api 下的公开接口，不需要登录 cookie
 * - 返回音频链接是 http:// 且带时效参数，统一转成 https:// 以适配 HTTPS 站点
 * - 所有请求都带超时控制，避免 Worker 被慢请求拖死
 */

const BASE = "https://music.163.com/api";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

/** 占位/无效链接特征，命中即视为取链失败 */
const BAD_URL_PATTERNS = [
  "panspace.kuwo.cn",
  "example.com",
  "music.126.net/placeholder",
  "/none.mp3",
];

async function requestJson(path: string, params: Record<string, string | number>, timeoutMs = 9000) {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url.toString(), {
      headers: {
        Referer: "https://music.163.com/",
        "User-Agent": UA,
        Accept: "application/json, text/plain, */*",
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`netease api ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** http 音频/图片链接统一升级为 https */
export function toHttps(url: string): string {
  return url ? url.replace(/^http:\/\//i, "https://") : "";
}

export interface NeteaseSong {
  id: string;
  title: string;
  artist: string;
  cover: string;
  url_id: string;
  lyric_id: string;
  duration: number;
}

/** 搜索单曲 */
export async function searchSongs(keyword: string, limit = 20): Promise<NeteaseSong[]> {
  const data = await requestJson("/search/get", {
    s: keyword,
    type: 1, // 单曲
    offset: 0,
    limit: Math.min(Math.max(limit, 1), 50),
  });

  const songs = data?.result?.songs;
  if (!Array.isArray(songs)) return [];

  return songs.map((s: any) => ({
    id: String(s.id),
    title: String(s.name || "未知歌曲"),
    artist: Array.isArray(s.artists)
      ? s.artists.map((a: any) => a.name).filter(Boolean).join(", ")
      : String(s?.artists?.[0]?.name || s?.album?.artist?.name || "未知歌手"),
    cover: toHttps(String(s?.album?.picUrl || "")),
    url_id: String(s.id),
    lyric_id: String(s.id),
    duration: Number(s.duration || 0),
  }));
}

/** 取音频直链（真实可播放的 mp3） */
export async function getSongUrl(songId: string, br = 320000): Promise<string> {
  if (!/^\d+$/.test(songId)) return "";
  const data = await requestJson("/song/enhance/player/url", {
    id: songId,
    ids: `[${songId}]`,
    br,
  });

  const item = data?.data?.[0];
  const url = String(item?.url || "");
  if (!url) return "";
  if (BAD_URL_PATTERNS.some((p) => url.includes(p))) return "";
  return toHttps(url);
}

/** 取 LRC 歌词 */
export async function getLyric(songId: string): Promise<string> {
  if (!/^\d+$/.test(songId)) return "";
  const data = await requestJson("/song/lyric", {
    id: songId,
    lv: 1,
    kv: 1,
    tv: -1,
  });

  // 无歌词时 lrc 可能只有 {sgc:false,sfy:false}，没有 lyric 字段
  return String(data?.lrc?.lyric || "");
}

/** 取歌曲详情（用于收藏列表恢复元数据） */
export async function getSongDetail(ids: string[]): Promise<NeteaseSong[]> {
  const valid = ids.filter((id) => /^\d+$/.test(id));
  if (valid.length === 0) return [];
  const data = await requestJson("/song/detail", { ids: `[${valid.join(",")}]` });
  const songs = data?.songs;
  if (!Array.isArray(songs)) return [];
  return songs.map((s: any) => ({
    id: String(s.id),
    title: String(s.name || "未知歌曲"),
    artist: Array.isArray(s.artists)
      ? s.artists.map((a: any) => a.name).filter(Boolean).join(", ")
      : "未知歌手",
    cover: toHttps(String(s?.album?.picUrl || "")),
    url_id: String(s.id),
    lyric_id: String(s.id),
    duration: Number(s.duration || 0),
  }));
}

/** gdstudio 聚合接口（备份链路，仅支持 netease） */
export async function searchSongsFallback(keyword: string, limit = 20): Promise<NeteaseSong[]> {
  const url = new URL("https://music-api.gdstudio.xyz/api.php");
  url.searchParams.set("types", "search");
  url.searchParams.set("source", "netease");
  url.searchParams.set("name", keyword);
  url.searchParams.set("count", String(Math.min(Math.max(limit, 1), 30)));
  url.searchParams.set("page", "1");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const res = await fetch(url.toString(), { signal: controller.signal, cache: "no-store" });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.map((s: any) => {
      const picId = String(s.pic_id || "");
      // gdstudio 只给 pic_id，用网易云封面规则拼 300x300
      const cover = /^\d+$/.test(picId)
        ? `https://p2.music.126.net/${picId}/${picId}.jpg?param=300y300`
        : "";
      return {
        id: String(s.id),
        title: String(s.name || "未知歌曲"),
        artist: Array.isArray(s.artist) ? s.artist.join(", ") : String(s.artist || "未知歌手"),
        cover,
        url_id: String(s.url_id || s.id),
        lyric_id: String(s.lyric_id || s.id),
        duration: 0,
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
