-- Target: local MySQL (XAMPP) — database `tarifler`
-- http://tarifler.local (DocumentRoot: backend/public)
--
-- reports.status: open | resolved
-- Karar (unhide eskiden report_count sıfırlamadığı için):
--   - Şu an GİZLİ içeriklerin mevcut raporları → 'open' (moderasyon hâlâ bekliyor)
--   - Şu an GÖRÜNÜR içeriklerin mevcut raporları → 'resolved' (içerik açık; eski sayaç kilidi kırılsın)
-- Eski reason metinleri olduğu gibi kalır; reason_note yeni opsiyonel not alanı.
--
-- Idempotent: sütun yoksa ekle. Dönüşüm (görünür→resolved) YALNIZCA status sütunu
-- bu çalışmada yeni eklendiğinde çalışır; ikinci çalıştırmada open raporlara dokunulmaz.

SET @db := DATABASE();

SET @has_status := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'reports' AND COLUMN_NAME = 'status'
);
SET @has_reason_note := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'reports' AND COLUMN_NAME = 'reason_note'
);
SET @has_idx_status := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'reports' AND INDEX_NAME = 'idx_reports_status'
);
SET @has_idx_target_status := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'reports' AND INDEX_NAME = 'idx_reports_target_status'
);

-- status yeni mi? (dönüşüm bayrağı — ALTER öncesi)
SET @status_was_missing := IF(@has_status = 0, 1, 0);

SET @sql := IF(@has_status = 0,
  'ALTER TABLE reports ADD COLUMN status ENUM(''open'', ''resolved'') NOT NULL DEFAULT ''open'' AFTER reporter_hash',
  'SELECT 1 AS status_already_present');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF(@has_reason_note = 0,
  'ALTER TABLE reports ADD COLUMN reason_note VARCHAR(300) NULL AFTER reason',
  'SELECT 1 AS reason_note_already_present');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF(@has_idx_status = 0,
  'ALTER TABLE reports ADD KEY idx_reports_status (status)',
  'SELECT 1 AS idx_status_already_present');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF(@has_idx_target_status = 0,
  'ALTER TABLE reports ADD KEY idx_reports_target_status (target_type, target_id, status)',
  'SELECT 1 AS idx_target_status_already_present');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Dönüşüm: sadece status bu migration çalışmasında eklendiyse
SET @sql := IF(@status_was_missing = 1,
  'UPDATE reports r
   LEFT JOIN recipes rec ON r.target_type = ''recipe'' AND r.target_id = rec.id
   LEFT JOIN comments c ON r.target_type = ''comment'' AND r.target_id = c.id
   SET r.status = CASE
     WHEN r.target_type = ''recipe'' AND IFNULL(rec.is_hidden, 0) = 1 THEN ''open''
     WHEN r.target_type = ''comment'' AND IFNULL(c.is_hidden, 0) = 1 THEN ''open''
     ELSE ''resolved''
   END',
  'SELECT 1 AS skip_status_backfill');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
