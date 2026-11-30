-- ============================================================
-- 精确清除示例数据：只删 ID 9000~9099 的示例内容
-- 保留：book 9005（用户真实上传的 PDF）、GitHubUser 9003（站主）、SiteConfig、user
-- 执行：npx wrangler d1 execute ddmer-blog-db --remote --file=scripts/real-content/real-clear.sql
-- ============================================================

DELETE FROM PostTag WHERE post_id>=9000 AND post_id<9100;
DELETE FROM Comment WHERE post_id>=9000 AND post_id<9100;
DELETE FROM Post WHERE id>=9000 AND id<9100;
DELETE FROM Category WHERE id>=9000 AND id<9100;
DELETE FROM Tag WHERE id>=9000 AND id<9100;

-- 示例 GitHubUser 只删 9001/9002，保留 9003（站主 ajie4979）
DELETE FROM Comment WHERE github_user_id IN (9001,9002);
DELETE FROM Message WHERE github_user_id IN (9001,9002);
DELETE FROM ChatterComment WHERE github_user_id IN (9001,9002);
DELETE FROM GitHubUser WHERE id IN (9001,9002);

DELETE FROM ChatterComment WHERE chatter_id>=9000 AND chatter_id<9100;
DELETE FROM Chatter WHERE id>=9000 AND id<9100;
DELETE FROM Message WHERE id>=9000 AND id<9100;
DELETE FROM Photo WHERE album_id>=9000 AND album_id<9100;
DELETE FROM Album WHERE id>=9000 AND id<9100;
DELETE FROM Project WHERE id>=9000 AND id<9100;
DELETE FROM FriendLink WHERE id>=9000 AND id<9100;
DELETE FROM BookmarkSite WHERE category_id>=9000 AND category_id<9100;
DELETE FROM BookmarkCategory WHERE id>=9000 AND id<9100;

-- 示例书 9001~9004 + 示例书分类，保留 9005 用户真实上传的 PDF
DELETE FROM book_chapter WHERE book_id>=9001 AND book_id<9005;
DELETE FROM reading_progress WHERE book_id>=9001 AND book_id<9005;
DELETE FROM book_note WHERE book_id>=9001 AND book_id<9005;
DELETE FROM book WHERE id>=9001 AND id<9005;
DELETE FROM book_category WHERE id>=9001 AND id<9003;

-- 完成：示例数据已清除，真实数据保留
