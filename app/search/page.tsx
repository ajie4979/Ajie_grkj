"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Search, Loader2, BookOpen, Bookmark, MessageSquare,
  FileText, ArrowUpRight,
} from "lucide-react";
import { getPosts, getBookmarks, getChatters, type PostItem, type BookmarkSite } from "@/app/api";

type Result = {
  type: "文章" | "收藏" | "说说";
  title: string;
  desc: string;
  href: string;
  icon: typeof BookOpen;
};

export default function SearchPage() {
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  // 预加载全部可搜索数据（数据量小，一次拉取即可）
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [sites, setSites] = useState<BookmarkSite[]>([]);
  const [chatters, setChatters] = useState<{ id: number; content: string }[]>([]);

  useEffect(() => {
    Promise.all([
      getPosts({ status: "published", size: 200 }).catch(() => [] as PostItem[]),
      getBookmarks().catch(() => [] as any[]),
      getChatters({ size: 200 }).catch(() => [] as any[]),
    ]).then(([p, b, c]) => {
      setPosts(p);
      setSites(b.flatMap((cat: any) => cat.sites || []));
      setChatters(c.map((x: any) => ({ id: x.id, content: x.content || x.text || "" })));
      setReady(true);
    });
  }, []);

  const doSearch = (k: string) => {
    setKeyword(k);
    const q = k.trim().toLowerCase();
    if (!q) {
      setResults([]);
      return;
    }
    setLoading(true);
    const matched: Result[] = [];

    for (const p of posts) {
      if (
        p.title.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.tags?.some((t) => t.toLowerCase().includes(q))
      ) {
        matched.push({
          type: "文章",
          title: p.title,
          desc: p.description || p.tags?.join(" · ") || "",
          href: `/posts/${p.slug}`,
          icon: BookOpen,
        });
      }
    }
    for (const s of sites) {
      if (
        s.name.toLowerCase().includes(q) ||
        s.description?.toLowerCase().includes(q)
      ) {
        matched.push({
          type: "收藏",
          title: s.name,
          desc: s.description || s.url,
          href: s.url,
          icon: Bookmark,
        });
      }
    }
    for (const c of chatters) {
      if (c.content.toLowerCase().includes(q)) {
        matched.push({
          type: "说说",
          title: c.content.length > 60 ? c.content.slice(0, 60) + "…" : c.content,
          desc: "",
          href: "/moments",
          icon: MessageSquare,
        });
      }
    }

    setResults(matched);
    setLoading(false);
  };

  const grouped = useMemo(() => {
    const g: Record<string, Result[]> = {};
    for (const r of results) (g[r.type] ||= []).push(r);
    return g;
  }, [results]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 md:py-16">
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <div className="flex items-center gap-3 mb-2">
          <Search className="w-6 h-6 md:w-8 md:h-8 text-sky-500" />
          <h1 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-slate-100">
            全站搜索
          </h1>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 ml-9 md:ml-11">
          一次搜索文章、收藏与说说
        </p>
      </motion.div>

      <form
        onSubmit={(e) => { e.preventDefault(); doSearch(keyword); }}
        className="relative mb-8"
      >
        <input
          type="text"
          value={keyword}
          onChange={(e) => doSearch(e.target.value)}
          placeholder="输入关键词实时搜索…"
          autoFocus
          className="w-full pl-12 pr-4 py-4 bg-white/50 dark:bg-slate-800/50 backdrop-blur-xl border border-white/40 dark:border-white/10 rounded-2xl shadow-lg focus:outline-none focus:ring-2 focus:ring-sky-500/50 text-slate-800 dark:text-slate-200 text-base"
        />
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
      </form>

      {!ready && (
        <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
          <Loader2 className="w-5 h-5 animate-spin" /> 正在加载索引…
        </div>
      )}

      {ready && !keyword.trim() && (
        <div className="text-center py-20 text-slate-400">
          <FileText className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p>输入关键词开始搜索 · 共索引 {posts.length + sites.length + chatters.length} 条内容</p>
        </div>
      )}

      {ready && keyword.trim() && !loading && (
        <>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
            找到 <span className="font-semibold text-sky-500">{results.length}</span> 条与「{keyword}」相关的结果
          </p>
          {results.length === 0 ? (
            <div className="text-center py-16 text-slate-400">没有找到相关内容，换个关键词试试</div>
          ) : (
            <div className="space-y-8">
              {Object.entries(grouped).map(([type, items]) => {
                const GroupIcon = items[0]?.icon || FileText;
                return (
                <div key={type}>
                  <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-2">
                    <GroupIcon className="w-4 h-4" /> {type}（{items.length}）
                  </h2>
                  <div className="space-y-2">
                    {items.map((r, i) => {
                      const Icon = r.icon;
                      const external = r.href.startsWith("http");
                      const content = (
                        <div className="flex items-start gap-3 p-4 rounded-xl bg-white/50 dark:bg-slate-800/50 backdrop-blur border border-white/40 dark:border-white/10 hover:bg-white/70 dark:hover:bg-slate-800/70 transition-colors">
                          <Icon className="w-4 h-4 text-sky-500 mt-0.5 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium text-slate-800 dark:text-slate-100 line-clamp-1">{r.title}</div>
                            {r.desc && <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{r.desc}</div>}
                          </div>
                          <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
                        </div>
                      );
                      return external ? (
                        <a key={`${type}-${i}`} href={r.href} target="_blank" rel="noopener noreferrer">{content}</a>
                      ) : (
                        <Link key={`${type}-${i}`} href={r.href}>{content}</Link>
                      );
                    })}
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
