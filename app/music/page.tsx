"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useMusic, type Song } from "@/components/providers/MusicProvider";

const formatTime = (s: number) => {
  if (!s || isNaN(s)) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

// 收藏为空时的占位歌曲：让整个界面照常渲染，访客可直接搜索听歌
const EMPTY_SONG: Song = {
  id: "",
  title: "还没有播放的歌曲",
  artist: "切到「搜索」找一首喜欢的歌吧",
  cover: "",
  src: "",
  lrcUrl: "",
  lyrics: [],
  type: "netease",
};

// SVG Icons
const Icons = {
  prev: <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" /></svg>,
  next: <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" /></svg>,
  play: <svg className="w-6 h-6 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>,
  pause: <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>,
  loop: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 1l4 4-4 4" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 11V9a4 4 0 014-4h14" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 23l-4-4 4-4" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 13v2a4 4 0 01-4 4H3" />
    </svg>
  ),
  single: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 1l4 4-4 4" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 11V9a4 4 0 014-4h14" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 23l-4-4 4-4" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 13v2a4 4 0 01-4 4H3" />
      <text x="10" y="15" fill="currentColor" stroke="none" fontSize="8" fontWeight="bold">1</text>
    </svg>
  ),
  random: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
    </svg>
  ),
  volumeHigh: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5L6 9H2v6h4l5 4V5z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.07 4.93a10 10 0 010 14.14M15.54 8.46a5 5 0 010 7.07" />
    </svg>
  ),
  volumeLow: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5L6 9H2v6h4l5 4V5z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.54 8.46a5 5 0 010 7.07" />
    </svg>
  ),
  volumeMute: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5L6 9H2v6h4l5 4V5z" />
      <line x1="23" y1="9" x2="17" y2="15" />
      <line x1="17" y1="9" x2="23" y2="15" />
    </svg>
  ),
  lyrics: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z" />
    </svg>
  ),
  playlist: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 10h16M4 14h10M4 18h10" />
    </svg>
  ),
  refresh: (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 12a9 9 0 0115.5-6.36L21 8M21 3v5h-5M21 12a9 9 0 01-15.5 6.36L3 16M3 21v-5h5" />
    </svg>
  ),
  search: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="7" /><path strokeLinecap="round" d="M20 20l-3.5-3.5" />
    </svg>
  ),
  heart: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 00-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 000-7.8z" />
    </svg>
  ),
  heartFilled: (
    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
      <path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 00-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 000-7.8z" />
    </svg>
  ),
  trash: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5" />
    </svg>
  ),
  playAll: (
    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
      <path d="M8 5v14l11-7z" /><path d="M3 5h2v14H3z" />
    </svg>
  ),
};

const modeConfig: Record<string, { icon: React.ReactNode; label: string }> = {
  loop: { icon: Icons.loop, label: "列表循环" },
  single: { icon: Icons.single, label: "单曲循环" },
  random: { icon: Icons.random, label: "随机播放" },
};

// Reusable glass card with homepage-style hover
function MusicCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl md:rounded-3xl bg-white/40 dark:bg-slate-800/50 backdrop-blur-md border border-white/40 dark:border-white/10 shadow-xl p-4 md:p-6 transition-all duration-700 hover:shadow-2xl hover:scale-[1.01] ${className}`}>
      {children}
    </div>
  );
}

// 播放列表 / 收藏 / 搜索 共用的歌曲行
function SongRow({
  song, index, isCurrent, isPlaying, isFav, onPlay, onToggleFav, onRemove, showIndex = true,
}: {
  song: Song;
  index?: number;
  isCurrent: boolean;
  isPlaying: boolean;
  isFav: boolean;
  onPlay: () => void;
  onToggleFav: () => void;
  onRemove?: () => void;
  showIndex?: boolean;
}) {
  return (
    <div className={`w-full flex items-center gap-1.5 md:gap-3 px-1.5 md:px-3 py-2 md:py-3 rounded-lg md:rounded-xl transition-all duration-300 group ${
      isCurrent
        ? "bg-indigo-500/10 dark:bg-indigo-500/20 shadow-sm"
        : "hover:bg-white/40 dark:hover:bg-slate-700/40 hover:shadow-sm"
    }`}>
      {/* 序号 / 播放按钮 */}
      <button type="button" onClick={onPlay} title={isCurrent && isPlaying ? "正在播放" : "播放"}
        className="w-6 md:w-7 h-8 flex items-center justify-center shrink-0 text-slate-600 dark:text-slate-300 hover:text-indigo-500 transition-colors">
        {showIndex ? (
          isCurrent && isPlaying ? (
            <div className="flex items-end justify-center gap-[2px] h-4">
              {[0, 1, 2].map((j) => (
                <div key={j} className="w-1 bg-indigo-500 rounded-t-sm animate-pulse" style={{ height: `${6 + j * 4}px`, animationDelay: `${j * 150}ms` }} />
              ))}
            </div>
          ) : (
            <span className={`text-[10px] md:text-xs font-bold tabular-nums ${isCurrent ? "text-indigo-500" : ""}`}>
              {String((index ?? 0) + 1).padStart(2, "0")}
            </span>
          )
        ) : (
          <span className="text-indigo-500">{Icons.play}</span>
        )}
      </button>
      {/* 封面 */}
      <button type="button" onClick={onPlay} className="shrink-0" title="播放">
        <span className="block w-8 h-8 md:w-10 md:h-10 rounded-lg overflow-hidden shadow-sm">
          <img src={song.cover} alt="" className="w-full h-full object-cover" />
        </span>
      </button>
      {/* 信息 */}
      <button type="button" onClick={onPlay} className="flex-1 min-w-0 text-left" title={song.title}>
        <div className={`text-xs md:text-sm font-bold truncate ${isCurrent ? "text-indigo-600 dark:text-indigo-300" : "text-slate-800 dark:text-slate-100"}`}>
          {song.title}
        </div>
        <div className="text-[10px] md:text-xs text-slate-500 dark:text-slate-400 font-medium truncate">{song.artist}</div>
      </button>
      {/* 收藏 */}
      <button type="button" onClick={onToggleFav} title={isFav ? "取消收藏" : "收藏"}
        className={`w-7 h-7 md:w-8 md:h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
          isFav ? "text-rose-500" : "text-slate-400 hover:text-rose-500"
        }`}>
        {isFav ? Icons.heartFilled : Icons.heart}
      </button>
      {/* 移除（收藏列表专用） */}
      {onRemove && (
        <button type="button" onClick={onRemove} title="从收藏移除"
          className="w-7 h-7 md:w-8 md:h-8 rounded-full flex items-center justify-center shrink-0 text-slate-400 hover:text-red-500 transition-colors">
          {Icons.trash}
        </button>
      )}
    </div>
  );
}

export default function MusicPage() {
  const {
    playlist, currentIndex, currentSong, isPlaying, progress, currentTime, duration,
    currentLyric, allLyrics, isLoading, volume, isMuted, playMode,
    togglePlay, nextSong, prevSong, handleSeek, playSong,
    setVolume, toggleMute, togglePlayMode, refreshPlaylist,
    favorites, isFavorite, toggleFavorite, removeFavorite, playFavoriteList, playSearchSong, playSource,
    authState, githubUser, syncStatus, loginGithub, logoutGithub, pullCloudFavorites,
  } = useMusic();

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try { await refreshPlaylist(); } finally { setRefreshing(false); }
  };

  // 收藏需要登录：未登录访客点红心时引导登录（搜索/播放不受影响）
  const [loginHint, setLoginHint] = useState(false);
  const guardedToggleFav = (song: Song) => {
    if (authState === "logged-out") {
      setLoginHint(true);
      return;
    }
    if (authState === "checking") return;
    toggleFavorite(song);
  };
  const guardedRemoveFav = (id: string) => {
    if (authState !== "logged-in") { setLoginHint(true); return; }
    removeFavorite(id);
  };

  // ── 搜索状态 ──
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Song[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchSource, setSearchSource] = useState("");

  const doSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = searchQuery.trim();
    if (!q || searching) return;
    setSearching(true);
    setSearched(true);
    setSearchError("");
    setSearchResults([]);
    try {
      const res = await fetch(`/api/music/search?q=${encodeURIComponent(q)}&limit=30`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "搜索失败");
      const list: Song[] = (Array.isArray(data.songs) ? data.songs : []).map((s: any) => ({
        id: String(s.id),
        title: String(s.title || "未知歌曲"),
        artist: String(s.artist || "未知歌手"),
        cover: String(s.cover || ""),
        src: `/api/music/stream?url_id=${encodeURIComponent(String(s.url_id || s.id))}`,
        lrcUrl: `/api/music/lyrics?lyric_id=${encodeURIComponent(String(s.lyric_id || s.id))}`,
        lyrics: [],
        type: "netease" as const,
        url_id: String(s.url_id || s.id),
        lyric_id: String(s.lyric_id || s.id),
        duration: Number(s.duration || 0),
      }));
      setSearchResults(list);
      setSearchSource(data.source === "gdstudio" ? "（备份音源）" : "");
    } catch (err: any) {
      setSearchError(err?.message || "搜索失败，请稍后重试");
    } finally {
      setSearching(false);
    }
  };

  const lyricContainerRef = useRef<HTMLDivElement>(null);
  const activeLyricRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<"lyrics" | "playlist" | "search" | "favorites">("lyrics");

  const activeLyricIndex = useMemo(() => {
    if (!allLyrics.length) return -1;
    for (let i = allLyrics.length - 1; i >= 0; i--) {
      if (currentTime >= allLyrics[i].time) return i;
    }
    return 0;
  }, [currentTime, allLyrics]);

  useEffect(() => {
    if (activeLyricRef.current && lyricContainerRef.current) {
      const container = lyricContainerRef.current;
      const el = activeLyricRef.current;
      const offset = el.offsetTop - container.offsetTop - container.clientHeight / 2 + el.clientHeight / 2;
      container.scrollTo({ top: Math.max(0, offset), behavior: "smooth" });
    }
  }, [activeLyricIndex]);

  const volumeIcon = isMuted ? Icons.volumeMute : volume > 0.5 ? Icons.volumeHigh : Icons.volumeLow;
  // 空收藏时用占位歌曲渲染完整界面，访客照样可以搜索、点播
  const song = currentSong ?? EMPTY_SONG;

  if (isLoading && !currentSong) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6 md:py-12">
        <MusicCard>
          <div className="flex items-center justify-center h-40 md:h-64">
            <div className="text-sm md:text-base text-slate-600 dark:text-slate-300 animate-pulse font-medium">连接音乐云端中...</div>
          </div>
        </MusicCard>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="max-w-4xl mx-auto px-4 py-6 md:py-12"
    >
      {/* Background glow */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full blur-[120px] opacity-20"
          style={{ backgroundImage: song.cover ? `url(${song.cover})` : "linear-gradient(135deg,#818cf8,#c084fc)", backgroundSize: "cover", backgroundPosition: "center" }}
        />
      </div>

      {/* Hero */}
      <MusicCard className="mb-4 md:mb-6">
        <div className="flex flex-col sm:flex-row items-center gap-4 md:gap-8">
          {/* Vinyl Disc */}
          <div className="relative shrink-0">
            <div className="w-36 h-36 md:w-48 md:h-48 rounded-full bg-gradient-to-br from-slate-900 to-slate-800 shadow-2xl flex items-center justify-center relative overflow-hidden">
              <div className="absolute inset-3 rounded-full border border-white/5" />
              <div className="absolute inset-6 rounded-full border border-white/5" />
              <div className="absolute inset-9 rounded-full border border-white/5" />
              <div className="absolute inset-12 rounded-full border border-white/5" />
              <div
                className="w-[72px] h-[72px] md:w-24 md:h-24 rounded-full overflow-hidden shadow-inner"
                style={{ animation: isPlaying ? "spin 8s linear infinite" : "none" }}
              >
                {song.cover ? (
                  <img src={song.cover} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-400/60 to-purple-500/60">
                    <span className="text-3xl text-white/80">♪</span>
                  </div>
                )}
              </div>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white/80 shadow" />
            </div>
            {isPlaying && (
              <div className="absolute inset-0 rounded-full bg-indigo-500/10 blur-xl -z-10 animate-pulse" />
            )}
          </div>

          {/* Info + Controls */}
          <div className="flex-1 text-center sm:text-left w-full">
            <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white mb-1 drop-shadow-sm">{song.title}</h1>
            <p className="text-xs md:text-sm text-slate-700 dark:text-slate-200 font-medium mb-4 md:mb-6">{song.artist}</p>

            {/* Progress */}
            <div className="flex items-center gap-2 md:gap-3 mb-3 md:mb-4">
              <span className="text-[10px] md:text-xs text-slate-600 dark:text-slate-300 font-bold w-8 md:w-10 text-right tabular-nums">{formatTime(currentTime)}</span>
              <div className="flex-1 relative group">
                <div className="h-1.5 bg-slate-200/80 dark:bg-slate-600/50 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
                </div>
                <input
                  type="range" min="0" max="100" value={progress}
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  title="播放进度"
                  className="absolute inset-0 w-full opacity-0 cursor-pointer"
                />
              </div>
              <span className="text-[10px] md:text-xs text-slate-600 dark:text-slate-300 font-bold w-8 md:w-10 tabular-nums">{formatTime(duration)}</span>
            </div>

            {/* Transport */}
            <div className="flex items-center justify-center sm:justify-start gap-1.5 md:gap-2">
              <button type="button" onClick={togglePlayMode} title={modeConfig[playMode].label}
                className="w-8 h-8 md:w-9 md:h-9 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-indigo-500 hover:bg-white/30 dark:hover:bg-slate-700/50 transition-colors">
                {modeConfig[playMode].icon}
              </button>
              <button type="button" onClick={prevSong} title="上一首"
                className="w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 hover:text-indigo-500 hover:bg-white/30 dark:hover:bg-slate-700/50 transition-colors">
                {Icons.prev}
              </button>
              <button type="button" onClick={togglePlay} title={isPlaying ? "暂停" : "播放"}
                className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-indigo-500 text-white flex items-center justify-center shadow-lg shadow-indigo-500/30 hover:bg-indigo-600 hover:scale-105 transition-all">
                {isPlaying ? Icons.pause : Icons.play}
              </button>
              <button type="button" onClick={nextSong} title="下一首"
                className="w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 hover:text-indigo-500 hover:bg-white/30 dark:hover:bg-slate-700/50 transition-colors">
                {Icons.next}
              </button>
              <button type="button" onClick={() => guardedToggleFav(song)} title={isFavorite(song.id) ? "取消收藏" : "收藏当前歌曲"} disabled={!currentSong}
                className={`w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  isFavorite(song.id)
                    ? "text-rose-500 hover:bg-rose-500/10"
                    : "text-slate-700 dark:text-slate-200 hover:text-rose-500 hover:bg-white/30 dark:hover:bg-slate-700/50"
                }`}>
                {isFavorite(song.id) ? Icons.heartFilled : Icons.heart}
              </button>
              <div className="flex items-center gap-1 ml-1 md:ml-2">
                <button type="button" onClick={toggleMute} title={isMuted ? "取消静音" : "静音"}
                  className="w-8 h-8 md:w-9 md:h-9 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-indigo-500 hover:bg-white/30 dark:hover:bg-slate-700/50 transition-colors">
                  {volumeIcon}
                </button>
                <input
                  type="range" min="0" max="1" step="0.01" value={isMuted ? 0 : volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  title="音量"
                  className="w-12 md:w-16 h-1 accent-indigo-500 cursor-pointer"
                />
              </div>
            </div>

            {/* Current lyric - always reserve space to prevent jitter */}
            <div className="mt-3 md:mt-4 h-6 md:h-7 flex items-center">
              {currentLyric && (
                <span className="text-xs md:text-sm text-indigo-600 dark:text-indigo-300 font-bold italic drop-shadow-sm truncate w-full">
                  &ldquo;{currentLyric}&rdquo;
                </span>
              )}
            </div>
          </div>
        </div>
      </MusicCard>

      {/* Tab switch */}
      <div className="flex items-stretch gap-2 mb-3 md:mb-4">
        <div className="flex-1 flex gap-0.5 md:gap-1 rounded-xl md:rounded-2xl bg-white/30 dark:bg-slate-800/40 backdrop-blur-md border border-white/30 dark:border-white/10 p-1">
          <button type="button" onClick={() => setTab("lyrics")}
            className={`flex-1 py-2 md:py-2.5 rounded-lg md:rounded-xl text-[10px] md:text-sm font-bold transition-all flex items-center justify-center gap-0.5 md:gap-1.5 ${
              tab === "lyrics"
                ? "bg-white/60 dark:bg-slate-700/70 text-indigo-600 dark:text-indigo-400 shadow-sm"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}>
            {Icons.lyrics} 歌词
          </button>
          <button type="button" onClick={() => setTab("playlist")}
            className={`flex-1 py-2 md:py-2.5 rounded-lg md:rounded-xl text-[10px] md:text-sm font-bold transition-all flex items-center justify-center gap-0.5 md:gap-1.5 ${
              tab === "playlist"
                ? "bg-white/60 dark:bg-slate-700/70 text-indigo-600 dark:text-indigo-400 shadow-sm"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}>
            {Icons.playlist} 列表
            {playlist.length > 0 && (
              <span className="px-1 py-0.5 text-[10px] rounded-full bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 font-bold tabular-nums">
                {playlist.length}
              </span>
            )}
          </button>
          <button type="button" onClick={() => setTab("search")}
            className={`flex-1 py-2 md:py-2.5 rounded-lg md:rounded-xl text-[10px] md:text-sm font-bold transition-all flex items-center justify-center gap-0.5 md:gap-1.5 ${
              tab === "search"
                ? "bg-white/60 dark:bg-slate-700/70 text-indigo-600 dark:text-indigo-400 shadow-sm"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}>
            {Icons.search} 搜索
          </button>
          <button type="button" onClick={() => setTab("favorites")}
            className={`flex-1 py-2 md:py-2.5 rounded-lg md:rounded-xl text-[10px] md:text-sm font-bold transition-all flex items-center justify-center gap-0.5 md:gap-1.5 ${
              tab === "favorites"
                ? "bg-white/60 dark:bg-slate-700/70 text-indigo-600 dark:text-indigo-400 shadow-sm"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}>
            {Icons.heart} 收藏
            {favorites.length > 0 && (
              <span className="px-1 py-0.5 text-[10px] rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-300 font-bold tabular-nums">
                {favorites.length}
              </span>
            )}
          </button>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          title="发现新歌（加载站点推荐歌单）"
          className="shrink-0 px-3 rounded-xl md:rounded-2xl bg-white/30 dark:bg-slate-800/40 backdrop-blur-md border border-white/30 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-white/50 dark:hover:bg-slate-700/50 transition-all flex items-center justify-center disabled:opacity-50"
        >
          <span className={refreshing ? "animate-spin inline-flex" : "inline-flex"}>
            {Icons.refresh}
          </span>
        </button>
      </div>

      {/* Panels */}
      <AnimatePresence mode="wait">
        {tab === "lyrics" && (
          <motion.div key="lyrics" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
            <MusicCard>
              <div
                ref={lyricContainerRef}
                className="h-[280px] md:h-[400px] overflow-y-auto"
                style={{ maskImage: "linear-gradient(transparent, black 10%, black 90%, transparent)", WebkitMaskImage: "linear-gradient(transparent, black 10%, black 90%, transparent)" }}
              >
                {allLyrics.length > 0 ? (
                  <div className="py-12 md:py-20 space-y-3 md:space-y-5">
                    {allLyrics.map((line, i) => (
                      <div
                        key={i}
                        ref={i === activeLyricIndex ? activeLyricRef : null}
                        className={`text-center transition-all duration-300 cursor-pointer select-none ${
                          i === activeLyricIndex
                            ? "text-base md:text-xl font-black text-indigo-600 dark:text-indigo-300 scale-105 drop-shadow-sm"
                            : i < activeLyricIndex
                            ? "text-xs md:text-sm text-slate-500 dark:text-slate-400"
                            : "text-xs md:text-sm text-slate-600 dark:text-slate-300 font-medium"
                        }`}
                        onClick={() => handleSeek((line.time / (duration || 1)) * 100)}
                      >
                        {line.text}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full gap-2 text-slate-400">
                    {Icons.lyrics}
                    <span className="text-xs md:text-sm font-medium">暂无歌词</span>
                  </div>
                )}
              </div>
            </MusicCard>
          </motion.div>
        )}

        {tab === "playlist" && (
          <motion.div key="playlist" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
            <MusicCard>
              <div className="space-y-1">
                {playlist.map((song, i) => (
                  <SongRow
                    key={song.id}
                    song={song}
                    index={i}
                    isCurrent={i === currentIndex}
                    isPlaying={isPlaying}
                    isFav={isFavorite(song.id)}
                    onPlay={() => playSong(i)}
                    onToggleFav={() => guardedToggleFav(song)}
                  />
                ))}
              </div>
              {playlist.length === 0 && (
                <div className="py-12 text-center text-sm text-slate-500">播放列表为空</div>
              )}
            </MusicCard>
          </motion.div>
        )}

        {tab === "search" && (
          <motion.div key="search" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
            <MusicCard>
              <form onSubmit={doSearch} className="flex gap-2">
                <div className="flex-1 relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">{Icons.search}</span>
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索歌曲、歌手…"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white/60 dark:bg-slate-700/50 border border-white/50 dark:border-white/10 text-sm text-slate-800 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-indigo-400/50"
                  />
                </div>
                <button type="submit" disabled={searching || !searchQuery.trim()}
                  className="shrink-0 px-4 py-2.5 rounded-xl bg-indigo-500 text-white text-sm font-bold hover:bg-indigo-600 disabled:opacity-40 transition-colors">
                  {searching ? "搜索中…" : "搜索"}
                </button>
              </form>

              <div className="mt-4">
                {searchError && (
                  <div className="py-8 text-center text-sm text-red-500">{searchError}</div>
                )}
                {!searchError && !searched && (
                  <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    搜索全网歌曲，点 ♡ 收藏即加入主播放列表
                  </div>
                )}
                {!searchError && searched && !searching && searchResults.length === 0 && (
                  <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">没有找到相关歌曲，换个关键词试试</div>
                )}
                <div className="space-y-1">
                  {searchResults.map((song) => (
                    <SongRow
                      key={song.id}
                      song={song}
                      isCurrent={currentSong?.id === song.id}
                      isPlaying={isPlaying}
                      isFav={isFavorite(song.id)}
                      onPlay={() => playSearchSong(song)}
                      onToggleFav={() => guardedToggleFav(song)}
                      showIndex={false}
                    />
                  ))}
                </div>
                {searchResults.length > 0 && (
                  <p className="mt-3 text-[10px] text-slate-400 text-center">
                    音源：网易云音乐{searchSource} · 播放链接实时解析，部分歌曲可能需要会员
                  </p>
                )}
              </div>
            </MusicCard>
          </motion.div>
        )}

        {tab === "favorites" && (
          <motion.div key="favorites" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
            <MusicCard>
              {/* 账号状态条：所有人可看可播，登录才能编辑 */}
              <div className="flex items-center justify-between gap-2 mb-3 px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-500/10 to-rose-500/10 dark:from-indigo-500/20 dark:to-rose-500/20 border border-indigo-500/15 dark:border-indigo-400/20">
                <div className="flex items-center gap-2 min-w-0">
                  {githubUser?.avatar ? (
                    <img src={githubUser.avatar} alt="" className="w-6 h-6 rounded-full shrink-0" />
                  ) : (
                    <span className="w-6 h-6 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-500 shrink-0 text-xs">♫</span>
                  )}
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">
                      {authState === "logged-in"
                        ? `已登录 · ${githubUser?.login}`
                        : authState === "checking" ? "正在检查登录状态…" : "访客模式"}
                    </div>
                    <div className="text-[9px] text-slate-500 dark:text-slate-400 truncate">
                      {authState === "logged-in"
                        ? syncStatus === "syncing" ? "正在同步收藏…" : syncStatus === "error" ? "同步失败，稍后重试" : "收藏已跨设备同步"
                        : "可自由听歌、搜索，登录后可管理收藏"}
                    </div>
                  </div>
                </div>
                {authState === "logged-in" ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button type="button" onClick={() => pullCloudFavorites().catch(() => {})} title="从云端重新拉取"
                      className="w-7 h-7 rounded-full flex items-center justify-center text-slate-500 hover:text-indigo-500 transition-colors">
                      {Icons.refresh}
                    </button>
                    <button type="button" onClick={logoutGithub}
                      className="px-2 py-1 text-[10px] font-bold text-slate-500 hover:text-rose-500 transition-colors">
                      退出
                    </button>
                  </div>
                ) : (
                  <button type="button" onClick={loginGithub}
                    className="px-2.5 py-1 rounded-full bg-indigo-500 text-white text-[10px] font-bold hover:bg-indigo-600 transition-colors shrink-0">
                    GitHub 登录
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <div className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                    站点收藏 <span className="text-xs font-normal text-slate-500">（{favorites.length} 首）</span>
                    <span className="px-1.5 py-0.5 text-[9px] rounded-full bg-rose-500/15 text-rose-500 font-bold">主播放列表</span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">收藏的歌即为默认播放列表，点“搜索”可添加更多</p>
                </div>
                {favorites.length > 0 && (
                  <button type="button" onClick={playFavoriteList}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-indigo-500 text-white text-xs font-bold hover:bg-indigo-600 transition-colors shrink-0">
                    {Icons.playAll} 播放全部
                  </button>
                )}
              </div>
              <div className="space-y-1">
                {favorites.map((song, i) => (
                  <SongRow
                    key={song.id}
                    song={song}
                    index={i}
                    isCurrent={currentSong?.id === song.id}
                    isPlaying={isPlaying}
                    isFav
                    onPlay={() => playSearchSong(song)}
                    onToggleFav={() => guardedRemoveFav(song.id)}
                    onRemove={() => guardedRemoveFav(song.id)}
                  />
                ))}
              </div>
              {favorites.length === 0 && (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  还没有收藏歌曲，去“搜索”标签找几首喜欢的吧
                </div>
              )}
              {favorites.length > 0 && (
                <p className="mt-3 text-[10px] text-slate-400 text-center">收藏歌单对所有人开放，登录 GitHub 后可编辑并跨设备同步</p>
              )}
            </MusicCard>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 未登录点收藏时的引导弹窗 */}
      <AnimatePresence>
        {loginHint && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4"
            onClick={() => setLoginHint(false)}
          >
            <motion.div
              initial={{ scale: 0.92, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-2xl bg-white dark:bg-slate-800 shadow-2xl border border-white/50 dark:border-white/10 p-5 text-center"
            >
              <div className="text-3xl mb-2">♡</div>
              <div className="text-sm font-bold text-slate-800 dark:text-white mb-1">收藏需要登录</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
                访客可以自由搜索和听歌。登录后即可收藏歌曲，并在不同设备间同步你的歌单。
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setLoginHint(false)}
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors">
                  暂不登录
                </button>
                <button type="button" onClick={loginGithub}
                  className="flex-1 px-3 py-2 rounded-xl bg-indigo-500 text-white text-xs font-bold hover:bg-indigo-600 transition-colors">
                  GitHub 登录
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
