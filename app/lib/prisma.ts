import { PrismaClient } from "@prisma/client";
import { PrismaD1 } from "@prisma/adapter-d1";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// ─────────────────────────────────────────────────────────────
// Cloudflare 全栈适配：数据库用 CF 自带的 D1（SQLite）。
// 通过 OpenNext 的 getCloudflareContext 拿到 D1 binding，
// 用 PrismaD1 adapter 连接，不依赖任何外部数据库服务。
//
// 采用懒加载 Proxy：模块加载时不创建客户端，避免 next build
// 收集页面数据时因拿不到 binding 报错；首次真正访问 prisma.xxx
// 时才初始化。D1 无 TCP 连接池，不需要跨请求复用单例。
// ─────────────────────────────────────────────────────────────

type GlobalWithPrisma = typeof globalThis & { prismaClient?: PrismaClient };
const globalForPrisma = globalThis as GlobalWithPrisma;

function createPrisma(): PrismaClient {
  // 同步获取 binding：在 Workers 请求上下文里可用。
  // 构建期不会走到这里（懒加载），所以不会影响 next build。
  const { env } = getCloudflareContext({ async: false });
  const db = (env as Record<string, unknown>).DB as D1Database | undefined;
  if (!db) {
    throw new Error(
      "D1 binding 'DB' 未配置，请在 wrangler.jsonc 的 d1_databases 中添加 binding: DB"
    );
  }
  const adapter = new PrismaD1(db);
  return new PrismaClient({ adapter });
}

function getClient(): PrismaClient {
  if (!globalForPrisma.prismaClient) {
    globalForPrisma.prismaClient = createPrisma();
  }
  return globalForPrisma.prismaClient;
}

// D1 不支持交互式事务（回调式 $transaction），Prisma 的 D1 adapter 会直接抛错。
// 这里把回调式事务降级为「把真实 client 作为 tx 传入、顺序执行」：
// 语义上 D1 本就把每条查询独立执行，没有原子性保证，退化后行为一致，
// 但避免了 adapter 的硬报错，使发文章/传照片等写功能在 Workers 上可用。
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getClient();
    if (prop === "$transaction") {
      return (arg: unknown, options?: unknown) => {
        if (typeof arg === "function") {
          return (arg as (tx: PrismaClient) => unknown)(client);
        }
        return (client as any).$transaction(arg, options);
      };
    }
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
