import type { MetadataRoute } from "next";
import { siteConfig } from "@/siteConfig";
import { getDbSiteConfig } from "@/app/lib/site-config-db";
import { prisma } from "@/app/lib/prisma";

// 依赖运行时 D1 数据，禁止构建期预渲染
export const dynamic = "force-dynamic";

const STATIC_ROUTES = [
  "/",
  "/search",
  "/posts",
  "/moments",
  "/novel",
  "/photowall",
  "/music",
  "/bookmark",
  "/projects",
  "/friends",
  "/timeline",
  "/messages",
  "/about",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let baseUrl = (siteConfig.url || "https://example.com").replace(/\/$/, "");
  try {
    const dbConfig = await getDbSiteConfig();
    if (dbConfig.url && !dbConfig.url.includes("example.com")) {
      baseUrl = dbConfig.url.replace(/\/$/, "");
    }
  } catch {
    // 用兜底地址
  }

  const now = new Date();
  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: route === "/" ? "daily" : "weekly",
    priority: route === "/" ? 1 : 0.6,
  }));

  try {
    const posts = await prisma.post.findMany({
      where: { status: "published" },
      select: { slug: true, updated_at: true },
      orderBy: { updated_at: "desc" },
      take: 1000,
    });
    for (const post of posts) {
      entries.push({
        url: `${baseUrl}/posts/${post.slug}`,
        lastModified: post.updated_at,
        changeFrequency: "monthly",
        priority: 0.8,
      });
    }
  } catch (err) {
    console.error("sitemap: 读取文章失败，仅返回静态路由", err);
  }

  return entries;
}
