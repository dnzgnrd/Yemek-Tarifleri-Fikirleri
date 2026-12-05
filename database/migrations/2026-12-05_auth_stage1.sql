-- Target: local MySQL (XAMPP) — database `tarifler`
-- http://tarifler.local (DocumentRoot: backend/public)
--
-- Aşama 1: users/sessions olgunlaştırma, system kullanıcı + sahipsiz tarif devri,
-- comments.user_id (NULL, kullanılmaz). Idempotent.
-- UYGULAMADAN ÖNCE: mysqldump yedeği al.

SET @db := DATABASE();

-- ---------- users ----------
SET @has_users := (
  SELECT COUNT(*) FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'users'
);
SET @sql := IF(@has_users = 0,
  'CREATE TABLE users (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT,
     username VARCHAR(32) NOT NULL,
     password_hash VARCHAR(255) NOT NULL,
     is_disabled TINYINT(1) NOT NULL DEFAULT 0,
     created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
     updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
     PRIMARY KEY (id),
     UNIQUE KEY uq_users_username (username)
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci',
  'SELECT 1 AS users_exists');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

UPDATE users SET username = LOWER(username) WHERE username <> BINARY LOWER(username);

-- username_fold → kaldır; unique username
SET @has_fold := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'users' AND COLUMN_NAME = 'username_fold'
);
SET @sql := IF(@has_fold > 0,
  'ALTER TABLE users DROP INDEX uq_users_username_fold, DROP COLUMN username_fold',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_uq_user := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'users' AND INDEX_NAME = 'uq_users_username'
);
SET @sql := IF(@has_uq_user = 0,
  'ALTER TABLE users ADD UNIQUE KEY uq_users_username (username)',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------- sessions (id_hash + last_seen_at + absolute expires) ----------
SET @has_sessions := (
  SELECT COUNT(*) FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'sessions'
);
SET @sql := IF(@has_sessions = 0,
  'CREATE TABLE sessions (
     id_hash CHAR(64) NOT NULL,
     user_id INT UNSIGNED NOT NULL,
     csrf_token CHAR(64) NOT NULL,
     created_at DATETIME NOT NULL,
     last_seen_at DATETIME NOT NULL,
     expires_at DATETIME NOT NULL,
     PRIMARY KEY (id_hash),
     KEY idx_sessions_user (user_id),
     KEY idx_sessions_expires (expires_at),
     CONSTRAINT fk_sessions_user
       FOREIGN KEY (user_id) REFERENCES users (id)
       ON DELETE CASCADE ON UPDATE CASCADE
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci',
  'SELECT 1 AS sessions_exists');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Eski sessions şeması (id PK) → yeniden oluştur (oturumlar geçici; truncate güvenli)
SET @has_old_id := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'sessions' AND COLUMN_NAME = 'id'
);
SET @sql := IF(@has_old_id > 0,
  'DROP TABLE sessions',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_sessions2 := (
  SELECT COUNT(*) FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'sessions'
);
SET @sql := IF(@has_sessions2 = 0,
  'CREATE TABLE sessions (
     id_hash CHAR(64) NOT NULL,
     user_id INT UNSIGNED NOT NULL,
     csrf_token CHAR(64) NOT NULL,
     created_at DATETIME NOT NULL,
     last_seen_at DATETIME NOT NULL,
     expires_at DATETIME NOT NULL,
     PRIMARY KEY (id_hash),
     KEY idx_sessions_user (user_id),
     KEY idx_sessions_expires (expires_at),
     CONSTRAINT fk_sessions_user
       FOREIGN KEY (user_id) REFERENCES users (id)
       ON DELETE CASCADE ON UPDATE CASCADE
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------- recipes.user_id ----------
SET @has_user_id := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'recipes' AND COLUMN_NAME = 'user_id'
);
SET @sql := IF(@has_user_id = 0,
  'ALTER TABLE recipes
     ADD COLUMN user_id INT UNSIGNED NULL AFTER id,
     ADD KEY idx_recipes_user (user_id)',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- FK yoksa ekle
SET @has_fk := (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'recipes' AND CONSTRAINT_NAME = 'fk_recipes_user'
);
SET @sql := IF(@has_fk = 0 AND @has_user_id + 0 >= 0,
  'ALTER TABLE recipes
     ADD CONSTRAINT fk_recipes_user
       FOREIGN KEY (user_id) REFERENCES users (id)
       ON DELETE RESTRICT ON UPDATE CASCADE',
  'SELECT 1');
-- has_user_id may already be 1; re-check column
SET @col_uid := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'recipes' AND COLUMN_NAME = 'user_id'
);
SET @sql := IF(@has_fk = 0 AND @col_uid > 0,
  'ALTER TABLE recipes
     ADD CONSTRAINT fk_recipes_user
       FOREIGN KEY (user_id) REFERENCES users (id)
       ON DELETE RESTRICT ON UPDATE CASCADE',
  'SELECT 1 AS fk_ok');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------- system kullanıcı + devir ----------
INSERT INTO users (username, password_hash, is_disabled)
SELECT 'system',
       '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
       1
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'system');

UPDATE users SET is_disabled = 1 WHERE username = 'system';

UPDATE recipes r
JOIN users u ON u.username = 'system'
SET r.user_id = u.id
WHERE r.user_id IS NULL;

-- ---------- comments.user_id (NULL, v1 kullanılmaz) ----------
SET @has_c_uid := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'comments' AND COLUMN_NAME = 'user_id'
);
SET @sql := IF(@has_c_uid = 0,
  'ALTER TABLE comments
     ADD COLUMN user_id INT UNSIGNED NULL AFTER recipe_id,
     ADD KEY idx_comments_user (user_id),
     ADD CONSTRAINT fk_comments_user
       FOREIGN KEY (user_id) REFERENCES users (id)
       ON DELETE SET NULL ON UPDATE CASCADE',
  'SELECT 1 AS comments_user_id_ok');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
