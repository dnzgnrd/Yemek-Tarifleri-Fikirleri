-- Target: local MySQL (XAMPP) — database `tarifler`
-- http://tarifler.local (DocumentRoot: backend/public)
--
-- Kullanıcı hesapları: users, sessions, recipes.user_id
-- Idempotent.

SET @db := DATABASE();

-- users
SET @has_users := (
  SELECT COUNT(*) FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'users'
);
SET @sql := IF(@has_users = 0,
  'CREATE TABLE users (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT,
     username VARCHAR(32) NOT NULL,
     username_fold VARCHAR(32) NOT NULL,
     password_hash VARCHAR(255) NOT NULL,
     is_disabled TINYINT(1) NOT NULL DEFAULT 0,
     created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
     updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
     PRIMARY KEY (id),
     UNIQUE KEY uq_users_username_fold (username_fold)
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci',
  'SELECT 1 AS users_already_present');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- sessions
SET @has_sessions := (
  SELECT COUNT(*) FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'sessions'
);
SET @sql := IF(@has_sessions = 0,
  'CREATE TABLE sessions (
     id CHAR(64) NOT NULL,
     user_id INT UNSIGNED NOT NULL,
     csrf_token CHAR(64) NOT NULL,
     expires_at DATETIME NOT NULL,
     created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
     PRIMARY KEY (id),
     KEY idx_sessions_user (user_id),
     KEY idx_sessions_expires (expires_at),
     CONSTRAINT fk_sessions_user
       FOREIGN KEY (user_id) REFERENCES users (id)
       ON DELETE CASCADE ON UPDATE CASCADE
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci',
  'SELECT 1 AS sessions_already_present');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- recipes.user_id
SET @has_user_id := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'recipes' AND COLUMN_NAME = 'user_id'
);
SET @sql := IF(@has_user_id = 0,
  'ALTER TABLE recipes
     ADD COLUMN user_id INT UNSIGNED NULL AFTER id,
     ADD KEY idx_recipes_user (user_id),
     ADD CONSTRAINT fk_recipes_user
       FOREIGN KEY (user_id) REFERENCES users (id)
       ON DELETE RESTRICT ON UPDATE CASCADE',
  'SELECT 1 AS recipes_user_id_already_present');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
