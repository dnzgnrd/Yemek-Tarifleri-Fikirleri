-- Target: local MySQL (XAMPP) — database `tarifler`
-- http://tarifler.local

USE tarifler;

ALTER TABLE comments
  ADD COLUMN ip_hash CHAR(64) NULL AFTER body,
  ADD KEY idx_comments_recipe_ip (recipe_id, ip_hash);

ALTER TABLE recipes
  ADD COLUMN avg_rating DECIMAL(3,2) NULL DEFAULT NULL AFTER view_count,
  ADD COLUMN rating_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER avg_rating;

-- Mevcut puanlardan geri doldur
UPDATE recipes r
LEFT JOIN (
  SELECT recipe_id, AVG(score) AS avg_score, COUNT(*) AS cnt
  FROM ratings
  GROUP BY recipe_id
) x ON x.recipe_id = r.id
SET
  r.avg_rating = x.avg_score,
  r.rating_count = COALESCE(x.cnt, 0);
