/**
 * 网易云音乐官方 Web API 轻量封装
 *
 * 说明：
 * - 只走 music.163.com/api 下的公开接口，不需要登录 cookie
 * - 音频链接是 http:// 且带时效参数，统一转 https:// 以适配 HTTPS 站点
 * - 取链主链路在 app/api/music/stream/route.ts：api.injahow.cn/meting（302 直链，
 *   不受 CF 出口 IP 风控影响）；本文件的官方 + gdstudio 作为备份
 * - 以后音源失效只需改 stream route 的 resolveInjahow() 和本文件的两个 getUrlFrom*()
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

function isValidAudioUrl(url: string): boolean {
  if (!url) return false;
  if (BAD_URL_PATTERNS.some((p) => url.includes(p))) return false;
  return /^https?:\/\//i.test(url);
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

/** 搜索单曲（注意：搜索接口只给 picId，封面需再用 song/detail 补全） */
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
    cover: "", // 搜索结果无 picUrl，由 enrichWithDetails 补全
    url_id: String(s.id),
    lyric_id: String(s.id),
    duration: Number(s.duration || 0),
  }));
}

/** 用 song/detail 批量补全封面（官方 detail 接口带完整 picUrl） */
export async function enrichWithDetails(songs: NeteaseSong[]): Promise<NeteaseSong[]> {
  if (songs.length === 0) return songs;
  const ids = songs.map((s) => s.id).filter((id) => /^\d+$/.test(id));
  if (ids.length === 0) return songs;

  try {
    // 分批，避免 URL 过长
    const coverMap = new Map<string, string>();
    for (let i = 0; i < ids.length; i += 40) {
      const batch = ids.slice(i, i + 40);
      const data = await requestJson("/song/detail", { ids: `[${batch.join(",")}]` }, 9000);
      const details = Array.isArray(data?.songs) ? data.songs : [];
      for (const s of details) {
        const picUrl = String(s?.album?.picUrl || "");
        if (picUrl) coverMap.set(String(s.id), toHttps(picUrl));
      }
    }
    return songs.map((s) => ({ ...s, cover: coverMap.get(s.id) || s.cover }));
  } catch {
    return songs;
  }
}

/** 取歌曲详情（含封面），用于歌单/收藏恢复元数据 */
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

/** 链路 A：网易云官方取链 */
async function getUrlFromOfficial(songId: string, br: number): Promise<string> {
  const data = await requestJson("/song/enhance/player/url", {
    id: songId,
    ids: `[${songId}]`,
    br,
  });
  const url = String(data?.data?.[0]?.url || "");
  return isValidAudioUrl(url) ? toHttps(url) : "";
}

/** 链路 B：gdstudio 聚合取链（返回 HTTPS 链接） */
async function getUrlFromGdstudio(songId: string): Promise<string> {
  const url = new URL("https://music-api.gdstudio.xyz/api.php");
  url.searchParams.set("types", "url");
  url.searchParams.set("source", "netease");
  url.searchParams.set("id", songId);
  url.searchParams.set("br", "320");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const res = await fetch(url.toString(), {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return "";
    const data = await res.json();
    const audio = String(data?.url || "");
    return isValidAudioUrl(audio) ? toHttps(audio) : "";
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 取音频直链：官方 + gdstudio 双链路竞速，任一返回有效链接即用。
 * 用 Promise.any 让「空链接」也算失败，继续等另一条链路。
 */
export async function getSongUrl(songId: string, br = 320000): Promise<string> {
  if (!/^\d+$/.test(songId)) return "";

  const rejectOnEmpty = async (p: Promise<string>) => {
    const url = await p;
    if (!url) throw new Error("empty url");
    return url;
  };

  const raceOnce = async () => {
    try {
      return await Promise.any([
        rejectOnEmpty(getUrlFromOfficial(songId, br)),
        rejectOnEmpty(getUrlFromGdstudio(songId)),
      ]);
    } catch {
      return "";
    }
  };

  // gdstudio 冷启动偶发 503/超时；失败后再试一轮，显著提升成功率
  const first = await raceOnce();
  if (first) return first;
  return await raceOnce();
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

/** gdstudio 搜索（备份链路，仅支持 netease） */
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
      // gdstudio 搜索结果不含封面，交由 search route 用 song/detail 补全
      const cover = "";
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

