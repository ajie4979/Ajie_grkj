-- 重新生成图书馆示例（EPUB/TXT/PDF），可重复执行
-- ID 段 9000~9099，标题带【示例】前缀

-- 清掉旧的书/章节/进度/笔记（9000 段）
DELETE FROM reading_progress WHERE book_id>=9000 AND book_id<9100;
DELETE FROM book_note WHERE book_id>=9000 AND book_id<9100;
DELETE FROM book_chapter WHERE book_id>=9000 AND book_id<9100;
DELETE FROM book WHERE id>=9000 AND id<9100;

-- 分类
INSERT OR REPLACE INTO book_category (id,name,slug,description,sort) VALUES
 (9001,'【示例】文学','demo-literature','示例分类',10),
 (9002,'【示例】随笔','demo-essays','示例分类',9);

-- 书籍：EPUB×2 + TXT×1 + PDF×1
-- 注意：PDF URL 带 ?v=2 绕过此前 404 被 CDN 缓存的问题
INSERT INTO book (id,title,author,cover,description,file_url,format,file_size,category_id,sort,views,chapter_count,created_at,updated_at) VALUES
 (9001,'【示例】星光下的旅人','示例作者','https://www.ajcd.cc.cd/images/39.webp','一个关于旅行与相遇的示例故事，用于演示 EPUB 阅读器。','https://img.ajcd.cc.cd/demo/demo-novel.epub','epub',3320,9001,10,129,3,datetime('now'),datetime('now')),
 (9002,'【示例】生活的碎片','示例作者','https://www.ajcd.cc.cd/images/60.webp','几篇示例短文，用来演示 EPUB 阅读效果。','https://img.ajcd.cc.cd/demo/demo-essay.epub','epub',3119,9002,9,97,3,datetime('now'),datetime('now')),
 (9003,'【示例】阅读器文本测试','示例作者','https://www.ajcd.cc.cd/images/20.webp','纯文本示例，用于验证 TXT 在线阅读器加载与渲染。','https://img.ajcd.cc.cd/demo/demo-readme.txt','txt',874,9002,8,66,0,datetime('now'),datetime('now')),
 (9004,'【示例】PDF 阅读测试','示例作者','https://www.ajcd.cc.cd/images/1.webp','单页 PDF 示例，用于验证 PDF 在线预览。','https://img.ajcd.cc.cd/demo/demo-reader.pdf?v=2','pdf',721,9001,7,55,0,datetime('now'),datetime('now'));

-- EPUB 章节（TXT/PDF 无结构化章节）
INSERT INTO book_chapter (id,book_id,title,href,"order") VALUES
 (9001,9001,'第一章 启程','OEBPS/chapter1.xhtml',1),
 (9002,9001,'第二章 沿途','OEBPS/chapter2.xhtml',2),
 (9003,9001,'第三章 抵达','OEBPS/chapter3.xhtml',3),
 (9004,9002,'清晨','OEBPS/chapter1.xhtml',1),
 (9005,9002,'午后','OEBPS/chapter2.xhtml',2),
 (9006,9002,'夜晚','OEBPS/chapter3.xhtml',3);
