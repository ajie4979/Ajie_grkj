// 用法: npm run d1:set-id -- <你的 D1 database_id>
// 把 wrangler.jsonc 里的占位 database_id 替换成真实值。
import fs from "node:fs";
import path from "node:path";

const id = process.argv[2];
if (!id || id === "REPLACE_WITH_YOUR_D1_DATABASE_ID") {
  console.error("用法: npm run d1:set-id -- <D1 database_id>");
  console.error("database_id 可在 Cloudflare 控制台 D1 数据库详情页找到，");
  console.error("或执行 npx wrangler d1 info ddmer-blog-db 查看。");
  process.exit(1);
}

const file = path.join(process.cwd(), "wrangler.jsonc");
let content = fs.readFileSync(file, "utf8");
content = content.replace("REPLACE_WITH_YOUR_D1_DATABASE_ID", id);
fs.writeFileSync(file, content, "utf8");
console.log("已写入 database_id:", id);
