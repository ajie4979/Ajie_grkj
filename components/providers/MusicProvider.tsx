"use client";

import { createContext, useContext, useState, useRef, useEffect, useCallback, ReactNode } from "react";
import { usePathname } from "next/navigation";
import { siteConfig } from "@/siteConfig";

function parseLrc(lrcText: string) {
  if (!lrcText || lrcText.length > 30000) return [];
  const lines = lrcText.split(/\r?\n/);
  const result: { time: number; text: string }[] = [];
  for (const line of lines) {
    const matches = [...line.matchAll(/\[(\d{2,}):(\d{2})(?:\.(\d{2,3}))?\]/g)];
    if (matches.length > 0) {
      const text = line
        .replace(/\[\d{2,}:\d{2}(?:\.\d{2,3})?\]/g, "")
        .replace(/[-\u001f\u007f-\u009f\u200b-\u200d\ufeff]/g, "")
        .trim();
      if (text) {
        for (const match of matches) {
          const min = parseInt(match[1]);
          const sec = parseInt(match[2]);
          const ms = match[3] ? parseInt(match[3]) : 0;
          const divisor = match[3] && match[3].length === 3 ? 1000 : 100;
          result.push({ time: min * 60 + sec + ms / divisor, text });
        }
      }
    }
  }
  return result.sort((a, b) => a.time - b.time);
}

type PlayMode = "loop" | "single" | "random";
type SongType = "netease" | "local";
/** 播放源：收藏为主，远程歌单作为发现新歌的补充 */
type PlaySource = "favorites" | "remote";
type AuthState = "checking" | "logged-in" | "logged-out";
type SyncStatus = "local" | "syncing" | "synced" | "error";
type GitHubUser = { id: number; login: string; avatar: string };

/** 把收藏写入 D1（token 从调用方传入，避免 effect 闭包里重复读取） */
async function saveCloudFavorites(songs: Song[], token: string) {
  const res = await fetch("/api/music/favorites", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      songs: songs.map((s) => ({
        id: s.id,
        title: s.title,
        artist: s.artist,
        cover: s.cover,
        url_id: s.url_id || s.id,
        lyric_id: s.lyric_id || s.id,
      })),
    }),
  });
  if (!res.ok) throw new Error("保存收藏失败");
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  cover: string;
  src: string;
  lrcUrl: string;
  lyrics: { time: number; text: string }[];
  type: SongType;
  dbId?: number;
  /** 网易云 url_id / lyric_id，搜索结果入列后走 stream/lyrics 代理 */
  url_id?: string;
  lyric_id?: string;
  duration?: number;
}

const FAVORITES_KEY = "ddmer-music-favorites-v1";

interface MusicContextType {
  playlist: Song[];
  currentIndex: number;
  currentSong: Song | undefined;
  isPlaying: boolean;
  progress: number;
  currentTime: number;
  duration: number;
  currentLyric: string;
  allLyrics: { time: number; text: string }[];
  isLoading: boolean;
  volume: number;
  isMuted: boolean;
  playMode: PlayMode;
  saying: string;
  refreshSaying: () => void;
  refreshPlaylist: () => Promise<void>;
  /** 切到远程歌单（发现新歌），会覆盖当前播放列表 */
  loadRemotePlaylist: () => Promise<void>;
  playSource: PlaySource;
  // 收藏（跨设备：登录后存 D1，未登录降级 localStorage）
  favorites: Song[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (song: Song) => void;
  removeFavorite: (id: string) => void;
  playFavoriteList: () => void;
  playSearchSong: (song: Song) => void;
  // 账号与同步状态
  authState: AuthState;
  githubUser: GitHubUser | null;
  /** 是否为站主（ADMIN_GITHUB_USERS 白名单）：只有站主能编辑收藏 */
  canEdit: boolean;
  syncStatus: SyncStatus;
  loginGithub: () => void;
  logoutGithub: () => void;
  /** 手动重新从云端拉取收藏（换设备时用） */
  pullCloudFavorites: () => Promise<void>;
  togglePlay: () => void;
  nextSong: () => void;
  prevSong: () => void;
  handleSeek: (value: number) => void;
  playSong: (index: number) => void;
  setVolume: (value: number) => void;
  toggleMute: () => void;
  togglePlayMode: () => void;
}

const MusicContext = createContext<MusicContextType | null>(null);

export function MusicProvider({ children }: { children: ReactNode }) {
  const [playlist, setPlaylist] = useState<Song[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [lyrics, setLyrics] = useState<{ time: number; text: string }[]>([]);
  const [currentLyric, setCurrentLyric] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [volume, setVolumeState] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [playMode, setPlayMode] = useState<PlayMode>("loop");
  const [saying, setSaying] = useState("");
  const [favorites, setFavorites] = useState<Song[]>([]);
  const favoritesHydrated = useRef(false);
  const favoritesRef = useRef<Song[]>([]);
  const [authState, setAuthState] = useState<AuthState>("checking");
  const [githubUser, setGithubUser] = useState<GitHubUser | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");
  // 云端同步节流计时器，避免连续点红心时高频写库
  const cloudSyncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 标记"刚从云端拉取"这一轮不需要回写，避免拉取触发的 setFavorites 反向覆盖云端
  const skipNextCloudPush = useRef(false);
  const [playSource, setPlaySource] = useState<PlaySource>("favorites");
  const playSourceRef = useRef<PlaySource>("favorites");
  useEffect(() => { playSourceRef.current = playSource; }, [playSource]);
  const audioRef = useRef<HTMLAudioElement>(null);
  const playModeRef = useRef(playMode);
  const nextSongRef = useRef<() => void>(() => {});
  const fetchIdRef = useRef(0);
  // 用 ref 保存当前 playlist，避免 fetchMusicData 依赖它导致引用变化引发无限重取
  const playlistRef = useRef<Song[]>([]);
  useEffect(() => { playlistRef.current = playlist; }, [playlist]);
  const pathname = usePathname();

  // Fetch saying once on mount
  const refreshSaying = useCallback(() => {
    fetch("https://uapis.cn/api/v1/saying")
      .then((r) => r.json())
      .then((d) => { if (d?.text) setSaying(d.text); })
      .catch(() => {});
  }, []);

  useEffect(() => { refreshSaying(); }, [refreshSaying]);

  // 把收藏应用为播放列表（收藏是主播放索引）
  const applyFavorites = useCallback((list: Song[]) => {
    favoritesRef.current = list;
    setFavorites(list);
    if (list.length > 0) {
      playlistRef.current = list;
      setPlaylist(list);
      setPlaySource("favorites");
      setIsLoading(false);
    }
  }, []);

  // 初始化：① 先读本地缓存即时展示 ② 拉公开收藏歌单 ③ 探测 GitHub 登录态
  useEffect(() => {
    let cancelled = false;

    // ① 本地缓存（离线可用；登录后会被云端覆盖）
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const cached = parsed
            .filter((s: any) => s && s.id && s.src)
            .map((s: any) => ({ ...s, lyrics: [] }));
          if (cached.length > 0) {
            favoritesRef.current = cached;
            setFavorites(cached);
            playlistRef.current = cached;
            setPlaylist(cached);
            setPlaySource("favorites");
            setIsLoading(false);
          }
        }
      }
    } catch { /* ignore corrupt data */ }
    favoritesHydrated.current = true;

    // ② 公开收藏歌单：所有人都拉得到
    fetch("/api/music/favorites", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        if (cancelled) return;
        const cloud: Song[] = Array.isArray(data?.songs) ? data.songs : [];
        // 云端为准：访客本地的临时改动被云端正确状态覆盖
        skipNextCloudPush.current = true;
        applyFavorites(cloud);
        if (cloud.length === 0) setIsLoading(false);
        setSyncStatus("synced");
      })
      .catch(() => {
        if (cancelled) return;
        setSyncStatus("local");
        setIsLoading(false);
      });

    // ③ 探测 GitHub 登录态（只决定"能否编辑"，不影响读取/播放）
    try {
      const token = localStorage.getItem("github_token");
      if (!token) {
        setAuthState("logged-out");
        return () => { cancelled = true; };
      }
      fetch("/api/auth/github/me", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((me) => {
          if (cancelled) return;
          setGithubUser({ id: me.id, login: me.login, avatar: me.avatar });
          setCanEdit(me.canEdit === true);
          setAuthState("logged-in");
        })
        .catch(() => {
          if (cancelled) return;
          localStorage.removeItem("github_token");
          localStorage.removeItem("github_user");
          setCanEdit(false);
          setAuthState("logged-out");
        });
    } catch {
      setCanEdit(false);
      setAuthState("logged-out");
    }

    return () => { cancelled = true; };
  }, [applyFavorites]);

  // 收藏变化：写本地缓存；登录态下节流推送到 D1（访客只留本地，不写库）
  useEffect(() => {
    favoritesRef.current = favorites;
    if (!favoritesHydrated.current) return;
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch { /* storage full / disabled */ }

    // 仅站主（白名单账号）写入云端；普通 GitHub 登录用户只读不写
    if (!canEdit) return;
    if (skipNextCloudPush.current) {
      skipNextCloudPush.current = false;
      return;
    }
    if (cloudSyncTimer.current) clearTimeout(cloudSyncTimer.current);
    setSyncStatus("syncing");
    cloudSyncTimer.current = setTimeout(() => {
      const token = localStorage.getItem("github_token");
      if (!token) return;
      saveCloudFavorites(favorites, token)
        .then(() => setSyncStatus("synced"))
        .catch(() => setSyncStatus("error"));
    }, 600);
    return () => {
      if (cloudSyncTimer.current) clearTimeout(cloudSyncTimer.current);
    };
  }, [favorites, canEdit]);

  // 实际的拉取逻辑：被初次 mount / refreshPlaylist / 进入 /music 路由 三处复用
  const fetchMusicData = useCallback(async (opts?: { silent?: boolean; force?: boolean }) => {
    // 收藏为主：非强制拉取时，若已有收藏就不覆盖（避免每次进站都被远程歌单顶掉）
    if (!opts?.force && favoritesRef.current.length > 0) return;

    const myId = ++fetchIdRef.current;
    if (!opts?.silent) setIsLoading(true);
    // 首屏非静默拉取 8 秒还没回来，强制解除 loading，避免 Meting/外网挂掉时永远卡住
    let safetyTimer: ReturnType<typeof setTimeout> | null = null;
    if (!opts?.silent) {
      safetyTimer = setTimeout(() => {
        if (myId === fetchIdRef.current) setIsLoading(false);
      }, 8000);
    }
    try {
      // 优先从 API 获取动态配置，回退到静态 siteConfig
      let playlistId = siteConfig.cloudMusicPlaylistId;
      let musicIds: string[] = siteConfig.cloudMusicIds as string[];
      try {
        const configRes = await fetch("/api/site-config", { cache: "no-store" });
        if (configRes.ok) {
          const config = await configRes.json();
          if (config.cloudMusicPlaylistId) {
            playlistId = config.cloudMusicPlaylistId;
          }
          if (config.cloudMusicIds) {
            try {
              const parsed = JSON.parse(config.cloudMusicIds);
              if (Array.isArray(parsed) && parsed.length > 0) musicIds = parsed;
            } catch { /* ignore */ }
          }
        }
      } catch { /* 用静态配置回退 */ }

      let apiUrl = "/api/music";
      const params = new URLSearchParams();
      if (playlistId) params.set("id", playlistId);
      else if (musicIds?.length > 0) params.set("ids", musicIds.join(","));
      // 始终附加时间戳，避免浏览器/CDN 缓存拿到旧的歌单
      params.set("_t", String(Date.now()));
      const qs = params.toString();
      if (qs) apiUrl += `?${qs}`;

      const res = await fetch(apiUrl, { cache: "no-store" });
      const data = await res.json();

      const songs = (Array.isArray(data) ? data : [])
        .map((r: Record<string, unknown>) => ({
          id: String(r.id || Math.random()),
          title: String(r.title || r.name || "未知歌曲"),
          artist: String(r.artist || r.author || "未知歌手"),
          cover: String(r.cover || r.pic || ""),
          src: String(r.src || r.url || ""),
          lrcUrl: String(r.lrcUrl || r.lrc || ""),
          lyrics: [] as { time: number; text: string }[],
          type: (r.type as SongType) || "netease" as SongType,
          dbId: r.dbId as number | undefined,
        }))
        .filter((s) => s.src);

      // 若本轮拉取被更新的请求取代，丢弃旧结果
      if (myId !== fetchIdRef.current) return;

      // 关键：直接覆盖 playlist（而不是只在空时写入）
      if (songs.length > 0) {
        setPlaylist(songs);
        setPlaySource("remote");
        // 当前播放的歌如果还在新列表里，保留索引；否则重置到第一首
        setCurrentIndex((prev) => {
          const stillExists = songs.findIndex((s) => s.id === playlistRef.current[prev]?.id);
          return stillExists >= 0 ? stillExists : 0;
        });
      } else {
        setPlaylist([]);
        setCurrentIndex(0);
      }
    } catch {
      // 静默失败：保持原列表不变
    } finally {
      if (safetyTimer) clearTimeout(safetyTimer);
      if (myId === fetchIdRef.current) setIsLoading(false);
    }
  }, []);

  // 初次加载
  useEffect(() => {
    fetchMusicData();
  }, [fetchMusicData]);

  // 进入 /music 路由时强制刷新一次（解决后台改了歌单，前台不刷新的问题）
  useEffect(() => {
    if (pathname && pathname.startsWith("/music")) {
      fetchMusicData({ silent: true });
    }
  }, [pathname, fetchMusicData]);

  // 手动刷新 = 强制拉远程歌单（收藏为主时，这是"发现新歌"的入口）
  const loadRemotePlaylist = useCallback(async () => {
    await fetchMusicData({ force: true });
  }, [fetchMusicData]);
  const refreshPlaylist = loadRemotePlaylist;

  // ── 账号与同步 ──
  const loginGithub = useCallback(() => {
    sessionStorage.setItem("github_redirect", window.location.pathname);
    window.location.href = "/api/auth/github/login";
  }, []);

  const logoutGithub = useCallback(() => {
    localStorage.removeItem("github_token");
    localStorage.removeItem("github_user");
    setGithubUser(null);
    setCanEdit(false);
    setAuthState("logged-out");
    setSyncStatus("local");
    // 访客的本地改动不写库，重新拉云端恢复正确状态
    fetch("/api/music/favorites", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        const cloud: Song[] = Array.isArray(data?.songs) ? data.songs : [];
        skipNextCloudPush.current = true;
        applyFavorites(cloud);
      })
      .catch(() => {});
  }, [applyFavorites]);

  const pullCloudFavorites = useCallback(async () => {
    const res = await fetch("/api/music/favorites", { cache: "no-store" });
    if (!res.ok) throw new Error("拉取收藏失败");
    const data = await res.json();
    const cloud: Song[] = Array.isArray(data?.songs) ? data.songs : [];
    skipNextCloudPush.current = true;
    applyFavorites(cloud);
  }, [applyFavorites]);

  // ── 收藏 ──
  const isFavorite = useCallback(
    (id: string) => favorites.some((s) => s.id === id),
    [favorites]
  );

  const toggleFavorite = useCallback((song: Song) => {
    const adding = !favoritesRef.current.some((s) => s.id === song.id);
    setFavorites((prev) => {
      const exists = prev.some((s) => s.id === song.id);
      if (exists) return prev.filter((s) => s.id !== song.id);
      // 不持久化歌词数组，避免 localStorage 膨胀
      return [{ ...song, lyrics: [] }, ...prev];
    });
    // 当前正在播收藏列表：同步增删，保证"收藏即入主列表"
    if (playSourceRef.current === "favorites") {
      if (adding) {
        setPlaylist((prev) => (prev.some((s) => s.id === song.id) ? prev : [...prev, song]));
      } else {
        const idx = playlistRef.current.findIndex((s) => s.id === song.id);
        setPlaylist((prev) => prev.filter((s) => s.id !== song.id));
        if (idx >= 0) {
          setCurrentIndex((prev) => {
            if (idx < prev) return prev - 1;
            if (idx === prev) return Math.min(prev, playlistRef.current.length - 2);
            return prev;
          });
        }
      }
    }
  }, []);

  const removeFavorite = useCallback((id: string) => {
    setFavorites((prev) => prev.filter((s) => s.id !== id));
    if (playSourceRef.current === "favorites") {
      const idx = playlistRef.current.findIndex((s) => s.id === id);
      setPlaylist((prev) => prev.filter((s) => s.id !== id));
      // 删的是当前播放歌曲：索引校正到下一首（越界则回到末尾）
      if (idx >= 0) {
        setCurrentIndex((prev) => {
          if (idx < prev) return prev - 1;
          if (idx === prev) return Math.min(prev, playlistRef.current.length - 2);
          return prev;
        });
      }
    }
  }, []);

  const playFavoriteList = useCallback(() => {
    if (favorites.length === 0) return;
    setPlaySource("favorites");
    setPlaylist(favorites);
    setCurrentIndex(0);
    setIsPlaying(true);
  }, [favorites]);

  /** 把搜索结果加入当前播放列表并立即播放；已存在则直接跳转 */
  const playSearchSong = useCallback((song: Song) => {
    const list = playlistRef.current;
    const idx = list.findIndex((s) => s.id === song.id);
    if (idx >= 0) {
      setCurrentIndex(idx);
    } else {
      setPlaylist([...list, song]);
      setCurrentIndex(list.length);
    }
    setIsPlaying(true);
  }, []);

  // Fetch lyrics when song changes
  useEffect(() => {
    if (playlist.length === 0) return;
    const song = playlist[currentIndex];
    if (!song) return;
    let mounted = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally reset on song change only
    setLyrics([]);
    setCurrentLyric("");
    lyricIndexRef.current = 0;
    lastUiUpdate.current = 0;

    if (song.lrcUrl) {
      fetch(song.lrcUrl)
        .then((r) => r.text())
        .then((text) => {
          if (!mounted) return;
          const parsed = parseLrc(text);
          setLyrics(parsed);
          setPlaylist((prev) => {
            const next = [...prev];
            next[currentIndex] = { ...next[currentIndex], lyrics: parsed };
            return next;
          });
        })
        .catch(() => {});
    }

    if (isPlaying && audioRef.current) {
      audioRef.current.play().catch(() => setIsPlaying(false));
    }
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- isPlaying only used for auto-play, lyrics should not re-fetch
  }, [currentIndex, playlist.length]);

  // Sync volume
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  const togglePlay = useCallback(() => {
    if (!audioRef.current) return;
    if (isPlaying) audioRef.current.pause();
    else audioRef.current.play().catch(() => {});
    setIsPlaying(!isPlaying);
  }, [isPlaying]);

  const nextSong = useCallback(() => {
    if (playlist.length === 0) return;
    if (playMode === "random") {
      setCurrentIndex(Math.floor(Math.random() * playlist.length));
    } else {
      setCurrentIndex((p) => (p + 1) % playlist.length);
    }
  }, [playMode, playlist.length]);

  useEffect(() => { playModeRef.current = playMode; }, [playMode]);
  useEffect(() => { nextSongRef.current = nextSong; }, [nextSong]);

  const prevSong = useCallback(() => {
    if (playlist.length === 0) return;
    if (playMode === "random") {
      setCurrentIndex(Math.floor(Math.random() * playlist.length));
    } else {
      setCurrentIndex((p) => (p - 1 + playlist.length) % playlist.length);
    }
  }, [playMode, playlist.length]);

  const playSong = useCallback((index: number) => {
    setCurrentIndex(index);
    setIsPlaying(true);
  }, []);

  // timeupdate 每秒触发约 4 次，这里节流到 ~4fps（250ms），
  // 避免每次都触发整棵 Provider 重渲染导致播放卡顿。
  const lastUiUpdate = useRef(0);
  const lyricIndexRef = useRef(0);
  const handleTimeUpdate = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const ct = audio.currentTime;
    const dur = audio.duration || 0;
    const now = Date.now();

    // 歌词行变化立即更新（不受节流影响），用游标避免每次 reverse().find 全量遍历
    if (lyrics.length > 0) {
      while (lyricIndexRef.current + 1 < lyrics.length && lyrics[lyricIndexRef.current + 1].time <= ct) {
        lyricIndexRef.current += 1;
      }
      while (lyricIndexRef.current > 0 && lyrics[lyricIndexRef.current].time > ct) {
        lyricIndexRef.current -= 1;
      }
      const active = lyrics[lyricIndexRef.current];
      if (active) setCurrentLyric((prev) => (prev === active.text ? prev : active.text));
    }

    if (now - lastUiUpdate.current < 250) return;
    lastUiUpdate.current = now;
    setCurrentTime(ct);
    setDuration(dur);
    setProgress(dur > 0 ? (ct / dur) * 100 : 0);
  }, [lyrics]);

  const handleEnded = useCallback(() => {
    if (playModeRef.current === "single" && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play();
    } else {
      nextSongRef.current();
    }
  }, []);

  const handleSeek = useCallback((value: number) => {
    setProgress(value);
    if (audioRef.current?.duration) {
      audioRef.current.currentTime = (value / 100) * audioRef.current.duration;
    }
  }, []);

  const setVolume = useCallback((val: number) => {
    setVolumeState(val);
    if (isMuted && val > 0) setIsMuted(false);
  }, [isMuted]);

  const toggleMute = useCallback(() => setIsMuted((p) => !p), []);

  const togglePlayMode = useCallback(() => {
    setPlayMode((p) => (p === "loop" ? "single" : p === "single" ? "random" : "loop"));
  }, []);

  return (
    <MusicContext.Provider
      value={{
        playlist, currentIndex, currentSong: playlist[currentIndex],
        isPlaying, progress, currentTime, duration,
        currentLyric, allLyrics: lyrics, isLoading,
        volume, isMuted, playMode, saying, refreshSaying, refreshPlaylist, loadRemotePlaylist, playSource,
        favorites, isFavorite, toggleFavorite, removeFavorite, playFavoriteList, playSearchSong,
        authState, githubUser, canEdit, syncStatus, loginGithub, logoutGithub, pullCloudFavorites,
        togglePlay, nextSong, prevSong, handleSeek, playSong,
        setVolume, toggleMute, togglePlayMode,
      }}
    >
      {children}
      {playlist[currentIndex] && (
        <audio
          key={playlist[currentIndex].id}
          ref={audioRef}
          src={playlist[currentIndex].src}
          preload="auto"
          onTimeUpdate={handleTimeUpdate}
          onEnded={handleEnded}
          onLoadedMetadata={handleTimeUpdate}
        />
      )}
    </MusicContext.Provider>
  );
}

export function useMusic() {
  const ctx = useContext(MusicContext);
  if (!ctx) throw new Error("useMusic must be used within MusicProvider");
  return ctx;
}
