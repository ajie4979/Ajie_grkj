import fs from "node:fs";
import bcrypt from "bcryptjs";

// 从 default-site-config.ts 解析默认配置清单
// 注意：value 可能是 JSON.stringify([...]) 含逗号，不能用 [^,]+? 匹配
const ts = fs.readFileSync("app/lib/default-site-config.ts", "utf8");
const matches = [...ts.matchAll(/\{\s*key:\s*"([^"]+)",\s*value:\s*([\s\S]*?),\s*description:\s*"([^"]*)"\s*\}/g)];

const esc = (s) => String(s).replace(/'/g, "''");
const hash = bcrypt.hashSync("admin123", 10);

let sql = "";
sql += `INSERT INTO user (username, hashed_password, nickname, is_admin) VALUES ('admin', '${hash}', 'Admin', 1);\n`;

for (const m of matches) {
  const key = m[1];
  let value = m[2].trim();
  const description = m[3];

  if (value.startsWith("JSON.stringify(")) {
    // JSON.stringify([...]) -> 直接求值成 JSON 字符串
    const inner = value.slice("JSON.stringify(".length, -1);
    value = JSON.stringify(eval(inner));
  } else if (value.startsWith('"') && value.endsWith('"')) {
    value = value.slice(1, -1);
  }

  sql += `INSERT INTO SiteConfig (key, value, description) VALUES ('${esc(key)}', '${esc(value)}', '${esc(description)}');\n`;
}

fs.writeFileSync("d1-seed.sql", sql);
console.log("生成完成: d1-seed.sql");
console.log("配置条目:", matches.length);
console.log("总行数:", sql.trim().split("\n").length);
console.log("前 3 行:");
console.log(sql.trim().split("\n").slice(0, 3).join("\n"));
