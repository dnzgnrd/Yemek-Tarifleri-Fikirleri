-- Yer tutucu: root yerine uygulama kullanıcısı
-- Şifreyi güçlü tut; bu dosyayı repoya gerçek parola ile commit etme.

CREATE USER IF NOT EXISTS 'tarifler_app'@'localhost' IDENTIFIED BY 'CHANGE_ME_STRONG_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE ON tarifler.* TO 'tarifler_app'@'localhost';
FLUSH PRIVILEGES;

-- Not: CREATE/DROP/ALTER migration için ayrı yönetici kullanıcısı kullan.
