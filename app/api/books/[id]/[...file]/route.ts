import { NextRequest } from "next/server";
import { prisma } from "@/app/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * 同源代理图书文件（EPUB/TXT/PDF），解决浏览器直连 R2 时的 CORS 拦截。
 * 阅读页用 /api/books/{id}/file[.epub] 作为 src，浏览器与本站同源，无 CORS 问题。
 * 支持 Range 请求（epubjs 需要按字节读取 zip 内容）。
 * 用 catch-all 兼容 file / file.epub：epubjs 要求 URL 带 .epub 扩展名才会
 * 按「单个 zip 文件」解析，否则当目录去拼 META-INF/container.xml 导致 404。
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; file?: string[] }> }
) {
  try {
    const { id } = await params;
    const bookId = parseInt(id, 10);
    if (isNaN(bookId)) {
      return new Response("图书 ID 无效", { status: 400 });
    }

    const book = await prisma.book.findUnique({
      where: { id: bookId },
      select: { file_url: true, format: true },
    });
    if (!book || !book.file_url) {
      return new Response("图书文件不存在", { status: 404 });
    }

    const fileUrl = book.file_url.startsWith("http")
      ? book.file_url
      : `${process.env.R2_PUBLIC_URL || ""}${book.file_url.startsWith("/") ? "" : "/"}${book.file_url}`;
    if (!fileUrl.startsWith("http")) {
      return new Response("文件地址无效", { status: 500 });
    }

    // 透传 Range 头（epubjs 依赖分段读取）
    const range = request.headers.get("range");
    const upstream = await fetch(fileUrl, {
      headers: range ? { Range: range } : undefined,
      cache: "no-store",
    });

    if (!upstream.ok && upstream.status !== 206) {
      return new Response("读取图书文件失败", { status: upstream.status });
    }

    const contentType =
      book.format === "epub"
        ? "application/epub+zip"
        : upstream.headers.get("content-type") || "text/plain; charset=utf-8";

    const headers = new Headers();
    headers.set("Content-Type", contentType);
    headers.set("Accept-Ranges", "bytes");
    // 与中间件一致用 no-store：避免 CDN 缓存 206 分段响应导致 epubjs 读错字节
    headers.set("Cache-Control", "no-store, must-revalidate");
    const contentRange = upstream.headers.get("content-range");
    if (contentRange) headers.set("Content-Range", contentRange);
    const contentLength = upstream.headers.get("content-length");
    if (contentLength) headers.set("Content-Length", contentLength);
    // 允许浏览器/CF 侧跨域读取（双保险，正常同源用不到）
    headers.set("Access-Control-Allow-Origin", "*");

    return new Response(upstream.body, {
      status: upstream.status === 206 ? 206 : 200,
      headers,
    });
  } catch (err) {
    console.error("图书文件代理失败:", err);
    return new Response("读取图书文件失败", { status: 500 });
  }
}
