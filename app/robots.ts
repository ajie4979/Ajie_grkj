import type { MetadataRoute } from "next";
import { siteConfig } from "@/siteConfig";
import { getDbSiteConfig } from "@/app/lib/site-config-db";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  let baseUrl = (siteConfig.url || "https://example.com").replace(/\/$/, "");
  try {
    const dbConfig = await getDbSiteConfig();
    if (dbConfig.url && !dbConfig.url.includes("example.com")) {
      baseUrl = dbConfig.url.replace(/\/$/, "");
    }
  } catch {
    // 用兜底地址
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/garden/", "/api/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
