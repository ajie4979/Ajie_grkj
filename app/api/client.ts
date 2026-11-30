// API 基础地址：优先读站点配置（后台可改），空则同域相对路径。
// 模块级缓存，避免每个请求都拉一次 site-config；首次请求时异步获取。
let cachedBaseUrl: string | null = null;

async function getBaseUrl(): Promise<string> {
  if (cachedBaseUrl !== null) return cachedBaseUrl;
  let base = "";
  try {
    const res = await fetch("/api/site-config", { cache: "no-store" });
    if (res.ok) {
      const config = await res.json();
      base = typeof config.apiBaseUrl === "string" ? config.apiBaseUrl : "";
    }
  } catch {
    base = "";
  }
  cachedBaseUrl = base;
  return base;
}

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const baseUrl = await getBaseUrl();
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });
  if (!res.ok) {
    throw new ApiError(`API Error: ${res.status}`, res.status);
  }
  return res.json();
}

function qs(params?: Record<string, string | number | undefined>): string {
  if (!params) return "";
  const entries = Object.entries(params).filter(
    ([, v]) => v !== undefined && v !== ""
  );
  if (!entries.length) return "";
  return "?" + new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
}

export { request, qs, ApiError };
