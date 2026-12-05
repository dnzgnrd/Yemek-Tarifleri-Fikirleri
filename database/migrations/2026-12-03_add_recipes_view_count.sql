-- Target: local MySQL (XAMPP) — database `tarifler`
-- http://tarifler.local (DocumentRoot: backend/public)

ALTER TABLE recipes
  ADD COLUMN view_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER report_count;
