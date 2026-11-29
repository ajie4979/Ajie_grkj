import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";

let cachedKey: Uint8Array | undefined;

export function getSecretKey(): Uint8Array {
  if (cachedKey) return cachedKey;
  if (process.env.SECRET_KEY) {
    cachedKey = new TextEncoder().encode(process.env.SECRET_KEY);
    return cachedKey;
  }
  // 绝不使用可预测的固定密钥（否则任何人可用公开常量伪造管理员 JWT）。
  // 构建期/本地无 SECRET_KEY 时，用进程内随机值； Workers 生产环境已通过
  // Worker Secrets 注入 SECRET_KEY，所以运行时走不到这里。
  // 注意：不能在模块顶层就抛错，否则 next build 收集页面数据会失败。
  cachedKey = new TextEncoder().encode(crypto.randomUUID() + crypto.randomUUID());
  return cachedKey;
}
const ALGORITHM = "HS256";
const ACCESS_TOKEN_EXPIRE_HOURS = 72;
const REFRESH_TOKEN_EXPIRE_DAYS = 30;

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(plain: string, hashed: string): boolean {
  return bcrypt.compareSync(plain, hashed);
}

export async function createToken(payload: Record<string, unknown>): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: ALGORITHM })
    .setExpirationTime(`${ACCESS_TOKEN_EXPIRE_HOURS}h`)
    .sign(getSecretKey());
}

export async function createRefreshToken(payload: Record<string, unknown>): Promise<string> {
  return new SignJWT({ ...payload, type: "refresh" })
    .setProtectedHeader({ alg: ALGORITHM })
    .setExpirationTime(`${REFRESH_TOKEN_EXPIRE_DAYS}d`)
    .sign(getSecretKey());
}

export async function decodeToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      clockTolerance: 60,
    });
    return payload;
  } catch {
    throw new Error("无效的令牌");
  }
}

export async function getCurrentUser(request: Request) {
  // 优先从 Authorization header 读取
  const auth = request.headers.get("Authorization") || "";
  if (auth.startsWith("Bearer ")) {
    const token = auth.slice(7);
    return decodeToken(token);
  }

  // 支持从 Cookie 读取（用于浏览器直接访问）
  const cookieHeader = (request as any).headers?.get?.("cookie") || "";
  const tokenMatch = cookieHeader.match(/authorized-token=([^;]+)/);
  if (tokenMatch) {
    try {
      const cookieData = JSON.parse(decodeURIComponent(tokenMatch[1]));
      if (cookieData.accessToken) {
        return decodeToken(cookieData.accessToken);
      }
    } catch {
      // cookie 格式不对，忽略
    }
  }

  throw new Error("未登录");
}

/**
 * 管理员鉴权：先校验登录，再确认 User.is_admin 为真。
 * 适用于访客数据清空、一次性维护脚本等高危写操作。
 * 前台 GitHub 登录用户（type=github）或非管理员一律拒绝。
 */
export async function requireAdmin(request: Request) {
  const payload = await getCurrentUser(request);
  if (payload.type !== "user") {
    throw new Error("无管理员权限");
  }
  const id = parseInt(String(payload.sub ?? ""), 10);
  if (isNaN(id)) {
    throw new Error("无管理员权限");
  }
  const { prisma } = await import("./prisma");
  const user = await prisma.user.findUnique({
    where: { id },
    select: { is_admin: true },
  });
  if (!user?.is_admin) {
    throw new Error("无管理员权限");
  }
  return payload;
}
