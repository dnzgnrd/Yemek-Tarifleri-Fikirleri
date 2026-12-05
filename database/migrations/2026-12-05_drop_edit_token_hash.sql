-- Target DB: local XAMPP MySQL `tarifler` (host 127.0.0.1)
-- Aşama 5: recipes.edit_token_hash DROP (legacy düzenleme kodu kaldırıldı).
-- Önce yedek al. Kesik geçiş: sahiplik yalnızca users oturumu / admin.

SET NAMES utf8mb4;
SET @db := DATABASE();

SET @has_col := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'recipes' AND COLUMN_NAME = 'edit_token_hash'
);
SET @sql := IF(@has_col > 0,
  'ALTER TABLE recipes DROP COLUMN edit_token_hash',
  'SELECT 1 AS edit_token_hash_already_dropped');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
