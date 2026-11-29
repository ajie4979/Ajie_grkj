-- 音乐收藏：站点公开歌单，所有人可读可播，登录用户可编辑
-- 注意：本文件为增量迁移，重复执行安全（DROP + CREATE）
DROP TABLE IF EXISTS "music_favorite";

CREATE TABLE "music_favorite" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "song_id" TEXT NOT NULL UNIQUE,
    "title" TEXT NOT NULL DEFAULT '',
    "artist" TEXT NOT NULL DEFAULT '',
    "cover" TEXT NOT NULL DEFAULT '',
    "url_id" TEXT NOT NULL DEFAULT '',
    "lyric_id" TEXT NOT NULL DEFAULT '',
    "added_by" INTEGER,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "music_favorite_added_by_idx"
    ON "music_favorite"("added_by");
