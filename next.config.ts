import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

// 本地开发时注入 Cloudflare 绑定，生产构建由 OpenNext 接管
initOpenNextCloudflareForDev();

const nextConfig: NextConfig = {
  compress: true,
  devIndicators: false,

  typescript: {
    ignoreBuildErrors: true,
  },

  async rewrites() {
    return [
      {
        source: "/admin",
        destination: "/admin/index.html",
      },
      {
        source: "/admin/",
        destination: "/admin/index.html",
      },
      {
        source: "/admin/:path((?!static|index\\.html).*)",
        destination: "/admin/index.html",
      },
    ];
  },
  experimental: {
    optimizePackageImports: [
      "framer-motion",
      "lucide-react",
      "@dnd-kit/core",
      "@dnd-kit/sortable",
      "@dnd-kit/utilities",
    ],
  },
  images: {
    // Workers 上不能跑 sharp 原生模块，关闭运行时图片优化
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "**",
      },
    ],
  },
};

export default nextConfig;
