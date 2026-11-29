-- ============================================================
-- 一键清除示例数据（只删 ID>=9000 或【示例】前缀的项）
-- 执行：npx wrangler d1 execute ddmer-blog-db --remote --file=scripts/demo-data/demo-clear.sql
-- ============================================================

-- 恢复站点配置原值
UPDATE SiteConfig SET value='My Blog' WHERE `key`='title';
UPDATE SiteConfig SET value='Admin' WHERE `key`='authorName';
UPDATE SiteConfig SET value='欢迎来到我的博客' WHERE `key`='bio';
UPDATE SiteConfig SET value='' WHERE `key`='avatarUrl';
UPDATE SiteConfig SET value='' WHERE `key`='websiteUrl';
UPDATE SiteConfig SET value='false' WHERE `key`='useGradient';
UPDATE SiteConfig SET value='["#a18cd1","#fbc2eb","#a1c4fd","#c2e9fb"]' WHERE `key`='themeColors';
UPDATE SiteConfig SET value='[]' WHERE `key`='bgImages';
UPDATE SiteConfig SET value='' WHERE `key`='defaultPostCover';
UPDATE SiteConfig SET value='' WHERE `key`='photoWallImage';
UPDATE SiteConfig SET value='' WHERE `key`='social_github';
UPDATE SiteConfig SET value='' WHERE `key`='social_bilibili';
UPDATE SiteConfig SET value='' WHERE `key`='social_email';
UPDATE SiteConfig SET value='' WHERE `key`='icp_name';
UPDATE SiteConfig SET value='' WHERE `key`='icp_link';

UPDATE user SET avatar='' WHERE username='admin';

DELETE FROM Category WHERE id>=9000 AND id<9100;

DELETE FROM Tag WHERE id>=9000 AND id<9100;

DELETE FROM PostTag WHERE post_id>=9000 AND post_id<9100;
DELETE FROM Comment WHERE post_id>=9000 AND post_id<9100;
DELETE FROM Post WHERE id>=9000 AND id<9100;

DELETE FROM Comment WHERE github_user_id>=9000 AND github_user_id<9100;
DELETE FROM Message WHERE github_user_id>=9000 AND github_user_id<9100;
DELETE FROM GitHubUser WHERE id>=9000 AND id<9100;


DELETE FROM ChatterComment WHERE chatter_id>=9000 AND chatter_id<9100;
DELETE FROM Chatter WHERE id>=9000 AND id<9100;

DELETE FROM Message WHERE id>=9000 AND id<9100;

DELETE FROM Photo WHERE id>=9000 AND id<9100;
DELETE FROM Album WHERE id>=9000 AND id<9100;

DELETE FROM Project WHERE id>=9000 AND id<9100;

DELETE FROM FriendLink WHERE id>=9000 AND id<9100;

DELETE FROM BookmarkSite WHERE id>=9000 AND id<9100;
DELETE FROM BookmarkCategory WHERE id>=9000 AND id<9100;

DELETE FROM Music WHERE id>=9000 AND id<9100;

DELETE FROM book_chapter WHERE id>=9000 AND id<9100;
DELETE FROM reading_progress WHERE book_id>=9000 AND book_id<9100;
DELETE FROM book_note WHERE book_id>=9000 AND book_id<9100;
DELETE FROM book WHERE id>=9000 AND id<9100;
DELETE FROM book_category WHERE id>=9000 AND id<9100;

-- 完成：示例数据已清除
