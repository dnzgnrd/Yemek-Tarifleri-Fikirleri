-- Target: local MySQL (XAMPP) — database `tarifler`
-- http://tarifler.local (DocumentRoot: backend/public)
--
-- users.email + password_reset_tokens (şifre sıfırlama v2).
-- Idempotent.

SET @db := DATABASE();

-- ---------- users.email ----------
SET @has_email := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'users' AND COLUMN_NAME = 'email'
);
SET @sql := IF(@has_email = 0,
  'ALTER TABLE users ADD COLUMN email VARCHAR(254) NULL AFTER username',
  'SELECT 1 AS users_email_exists');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_uq_email := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'users' AND INDEX_NAME = 'uq_users_email'
);
SET @sql := IF(@has_uq_email = 0,
  'ALTER TABLE users ADD UNIQUE KEY uq_users_email (email)',
  'SELECT 1 AS uq_users_email_exists');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------- password_reset_tokens ----------
SET @has_prt := (
  SELECT COUNT(*) FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'password_reset_tokens'
);
SET @sql := IF(@has_prt = 0,
  'CREATE TABLE password_reset_tokens (
     token_hash CHAR(64) NOT NULL,
     user_id INT UNSIGNED NOT NULL,
     expires_at DATETIME NOT NULL,
     created_at DATETIME NOT NULL,
     PRIMARY KEY (token_hash),
     KEY idx_prt_user (user_id),
     KEY idx_prt_expires (expires_at),
     CONSTRAINT fk_prt_user
       FOREIGN KEY (user_id) REFERENCES users (id)
       ON DELETE CASCADE ON UPDATE CASCADE
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci',
  'SELECT 1 AS password_reset_tokens_exists');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
