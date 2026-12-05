-- Target: local MySQL (XAMPP) — database `tarifler`
-- http://tarifler.local (DocumentRoot: backend/public)
--
-- resolved raporlarda reporter_hash NULL'lanabilsin (veri azaltma cron).
-- Idempotent: zaten NULL ise dokunma.

SET @db := DATABASE();

SET @is_nullable := (
  SELECT IS_NULLABLE FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db
    AND TABLE_NAME = 'reports'
    AND COLUMN_NAME = 'reporter_hash'
  LIMIT 1
);

SET @sql := IF(
  @is_nullable = 'NO',
  'ALTER TABLE reports MODIFY COLUMN reporter_hash CHAR(64) NULL',
  'SELECT 1 AS reporter_hash_already_nullable'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
