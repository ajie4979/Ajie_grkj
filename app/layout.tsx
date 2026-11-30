import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Serif_SC } from "next/font/google";
import "./globals.css";
import "highlight.js/styles/vs2015.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { BackgroundProvider } from "@/components/providers/BackgroundProvider";
import { MusicProvider } from "@/components/providers/MusicProvider";
import { EffectProvider } from "@/components/providers/EffectProvider";
import { SiteConfigProvider } from "@/components/providers/SiteConfigProvider";
import BackgroundRenderer from "@/components/layout/BackgroundRenderer";
import Navbar from "@/components/layout/Navbar";
import ClientWidgets from "@/components/layout/ClientWidgets";
import ClickEffect from "@/components/ui/ClickEffect";
import RadialMenu from "@/components/ui/RadialMenu";
import MouseTrail from "@/components/ui/MouseTrail";
import SeasonalEffect from "@/components/ui/SeasonalEffect";
import KiraSparkle from "@/components/ui/KiraSparkle";
import WelcomeScreen from "@/components/layout/WelcomeScreen";
import VisitorTracker from "@/components/layout/VisitorTracker";
import { getDbSiteConfig } from "@/app/lib/site-config-db";
import { siteConfig } from "@/siteConfig";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const notoSerifSC = Noto_Serif_SC({
  variable: "--font-noto-serif-sc",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export async function generateMetadata(): Promise<Metadata> {
  try {
    const dbConfig = await getDbSiteConfig();
    const title = dbConfig.title || siteConfig.title;
    const description = dbConfig.bio || siteConfig.bio;
    const rawUrl = dbConfig.url || siteConfig.url;
    const metadataBase = new URL(rawUrl.includes("://") ? rawUrl : "https://example.com");
    const avatar = dbConfig.avatarUrl || "";
    // 站点图标：后台 faviconUrl 优先，降级到 public/favicon.png
    const rawFavicon = dbConfig.faviconUrl || "/favicon.png";
    const favicon = rawFavicon.startsWith("http")
      ? rawFavicon
      : new URL(rawFavicon.replace(/^\//, ""), metadataBase).toString();
    const siteName = dbConfig.authorName || siteConfig.authorName;
    return {
      metadataBase,
      icons: {
        icon: [{ url: favicon, type: "image/png" }],
        apple: [{ url: favicon }],
      },
      title: { default: title, template: `%s | ${title}` },
      description,
      applicationName: title,
      keywords: [siteName, "博客", "技术", "生活", title],
      authors: [{ name: siteName }],
      alternates: {
        canonical: "/",
        types: { "application/rss+xml": "/feed" },
      },
      openGraph: {
        type: "website",
        locale: "zh_CN",
        url: "/",
        siteName: title,
        title,
        description,
        images: avatar ? [{ url: avatar, alt: title }] : [],
      },
      twitter: {
        card: avatar ? "summary_large_image" : "summary",
        title,
        description,
        images: avatar ? [avatar] : [],
      },
      robots: { index: true, follow: true },
    };
  } catch {
    return {
      title: siteConfig.title,
      description: siteConfig.bio,
      icons: { icon: [{ url: "/favicon.png", type: "image/png" }] },
      alternates: { types: { "application/rss+xml": "/feed" } },
      robots: { index: true, follow: true },
    };
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let dbConfig: Record<string, string> = {};
  try {
    dbConfig = await getDbSiteConfig();
  } catch {
    // fallback to empty, Provider will use siteConfig fallback
  }

  return (
    <html
      lang="zh-CN"
      className={`${geistSans.variable} ${geistMono.variable} ${notoSerifSC.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col font-sans">
        <SiteConfigProvider initialConfig={dbConfig}>
          <ThemeProvider>
            <EffectProvider>
              <WelcomeScreen />
              <BackgroundProvider>
                <MusicProvider>
                  <ToastProvider>
                    <BackgroundRenderer />
                    <VisitorTracker />
                    <ClickEffect />
                    <RadialMenu />
                    <MouseTrail />
                    <SeasonalEffect />
                    <KiraSparkle />
                    <Navbar />
                    <main className="flex-1 pt-16">
                      {children}
                    </main>
                    <ClientWidgets />
                  </ToastProvider>
                </MusicProvider>
              </BackgroundProvider>
            </EffectProvider>
          </ThemeProvider>
        </SiteConfigProvider>
      </body>
    </html>
  );
}
