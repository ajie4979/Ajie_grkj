import { NextRequest, NextResponse } from "next/server";

const BASE = "https://uapis.cn/api/v1";

// 仅允许前端 toolbox 实际使用的子路径，防止代理被当作通用 SSRF/刷接口跳板
const ALLOWED_PATHS = new Set([
  "github/repo",
  "github/user",
  "history/programmer/today",
  "misc/hotboard",
  "misc/movie-box-office",
  "misc/phoneinfo",
  "misc/worldtime",
  "misc/tracking/query",
  "search/aggregate",
]);

function getTargetUrl(req: NextRequest) {
  const subPath = req.nextUrl.searchParams.get("path");
  if (!subPath || !ALLOWED_PATHS.has(subPath)) return null;
  const params = new URLSearchParams(req.nextUrl.searchParams);
  params.delete("path");
  const qs = params.toString();
  return `${BASE}/${subPath}${qs ? `?${qs}` : ""}`;
}

export async function GET(req: NextRequest) {
  const url = getTargetUrl(req);
  if (!url) return NextResponse.json({ message: "Missing or disallowed 'path' parameter." }, { status: 400 });
  try {
    const res = await fetch(url);
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: "请求外部API失败" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const url = getTargetUrl(req);
  if (!url) return NextResponse.json({ message: "Missing or disallowed 'path' parameter." }, { status: 400 });
  try {
    const body = await req.json();
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ message: "请求外部API失败" }, { status: 502 });
  }
}
