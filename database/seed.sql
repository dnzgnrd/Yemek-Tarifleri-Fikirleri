-- Seed data for Tarifler
USE tarifler;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE ratings;
TRUNCATE TABLE comments;
TRUNCATE TABLE reports;
TRUNCATE TABLE ingredients;
TRUNCATE TABLE steps;
TRUNCATE TABLE recipes;
TRUNCATE TABLE categories;
TRUNCATE TABLE rate_limits;
SET FOREIGN_KEY_CHECKS = 1;

INSERT INTO categories (name, slug, sort_order) VALUES
  ('Çorbalar', 'corbalar', 1),
  ('Ana Yemekler', 'ana-yemekler', 2),
  ('Tatlılar', 'tatlilar', 3),
  ('Salatalar', 'salatalar', 4),
  ('Kahvaltılıklar', 'kahvaltiliklar', 5),
  ('Hamur İşleri', 'hamur-isleri', 6),
  ('Atıştırmalıklar', 'atistirmaliklar', 7),
  ('İçecekler', 'icecekler', 8),
  ('Vejetaryen', 'vejetaryen', 9),
  ('Deniz Ürünleri', 'deniz-urunleri', 10);

-- Seed tarifleri system kullanıcısına bağlanır (giriş kapalı).
-- 6 gizli test, 5 sıfır puanlı (rating yok), diğerlerine puan
-- Not: placeholder turuncu/gökyüzü demo videosu yok (video_path NULL)

INSERT INTO users (username, password_hash, is_disabled)
SELECT 'system',
  '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
  1
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'system');

UPDATE users SET is_disabled = 1 WHERE username = 'system';

SET @system_id := (SELECT id FROM users WHERE username = 'system' LIMIT 1);

INSERT INTO recipes (
  id, user_id, category_id, title, slug, description,
  cover_image_path, video_path,
  prep_time_minutes, cook_time_minutes, servings, difficulty,
  author_name, is_hidden, hidden_at, view_count,
  created_at, updated_at
) VALUES
(
  1, @system_id, 1, 'Mercimek Çorbası', 'mercimek-corbasi',
  'Evde herkesin sevdiği kıvamında kırmızı mercimek çorbası. Limon ve nane ile servis edilir.',
  NULL, NULL,
  15, 30, 4, 'easy',
  'Ayşe Demir', 0, NULL, 12,
  DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 2 DAY)
),
(
  2, @system_id, 3, 'Fırın Sütlaç', 'firin-sutlac',
  'Üzeri hafif yanık, içi kremamsı klasik fırın sütlaç.',
  NULL, NULL,
  20, 45, 6, 'medium',
  'Mehmet Kaya', 0, NULL, 48,
  DATE_SUB(NOW(), INTERVAL 5 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY)
),
(
  3, @system_id, 2, 'İzmir Köfte', 'izmir-kofte',
  'Patates ve domates sosuyla fırında pişen İzmir köfte.',
  NULL, NULL,
  25, 40, 4, 'medium',
  'Zeynep Aksoy', 0, NULL, 30,
  DATE_SUB(NOW(), INTERVAL 8 DAY), DATE_SUB(NOW(), INTERVAL 3 DAY)
),
(
  4, @system_id, 4, 'Çoban Salata', 'coban-salata',
  'Domates, salatalık, biber ve soğanla ferah bir çoban salata.',
  NULL, NULL,
  15, 0, 4, 'easy',
  'Elif Yıldız', 0, NULL, 7,
  DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY)
),
(
  5, @system_id, 5, 'Menemen', 'menemen',
  'Sade, domatesli menemen. Puanı henüz yok — yeni paylaşıldı.',
  NULL, NULL,
  10, 15, 2, 'easy',
  'Can Öztürk', 0, NULL, 3,
  DATE_SUB(NOW(), INTERVAL 3 HOUR), DATE_SUB(NOW(), INTERVAL 3 HOUR)
),
(
  6, @system_id, 6, 'Poğaça (Gizli Test)', 'pogaca-gizli-test',
  'Bu tarif is_hidden=1; API detayda 404 dönmeli, listede görünmemeli.',
  NULL, NULL,
  30, 25, 8, 'easy',
  'Admin Test', 1, NOW(), 0,
  DATE_SUB(NOW(), INTERVAL 10 DAY), DATE_SUB(NOW(), INTERVAL 10 DAY)
);

INSERT INTO ingredients (recipe_id, name, amount, sort_order) VALUES
  (1, 'Kırmızı mercimek', '1 su bardağı', 1),
  (1, 'Soğan', '1 adet', 2),
  (1, 'Havuç', '1 adet', 3),
  (1, 'Patates', '1 küçük', 4),
  (1, 'Sıvı yağ', '2 yemek kaşığı', 5),
  (1, 'Tuz, karabiber, pul biber', 'damak tadına göre', 6),

  (2, 'Süt', '1 litre', 1),
  (2, 'Pirinç', 'yarım su bardağı', 2),
  (2, 'Şeker', '1 su bardağı', 3),
  (2, 'Nişasta', '2 yemek kaşığı', 4),
  (2, 'Vanilin', '1 paket', 5),

  (3, 'Kıyma', '500 g', 1),
  (3, 'Soğan', '1 adet', 2),
  (3, 'Galeta unu', '3 yemek kaşığı', 3),
  (3, 'Patates', '4 adet', 4),
  (3, 'Domates', '3 adet', 5),
  (3, 'Biber salçası', '1 yemek kaşığı', 6),

  (4, 'Domates', '3 adet', 1),
  (4, 'Salatalık', '2 adet', 2),
  (4, 'Yeşil biber', '2 adet', 3),
  (4, 'Kuru soğan', '1 küçük', 4),
  (4, 'Zeytinyağı ve limon', 'sos için', 5),

  (5, 'Yumurta', '3 adet', 1),
  (5, 'Domates', '2 adet', 2),
  (5, 'Yeşil biber', '2 adet', 3),
  (5, 'Tereyağı', '1 yemek kaşığı', 4),
  (5, 'Tuz', 'bir tutam', 5),

  (6, 'Un', '4 su bardağı', 1),
  (6, 'Peynir', '200 g', 2),
  (6, 'Yoğurt', '1 su bardağı', 3),
  (6, 'Maya', '1 paket', 4);

INSERT INTO steps (recipe_id, body, sort_order) VALUES
  (1, 'Soğan, havuç ve patatesi küp küp doğrayın.', 1),
  (1, 'Yağda sebzeleri soteleyip mercimeği ekleyin, üzerine su gezdirin.', 2),
  (1, 'Sebzeler yumuşayınca blenderdan geçirin; tuz ve baharatı ayarlayın.', 3),
  (1, 'Sıcak servis edin; dilerseniz limon ve nane ekleyin.', 4),

  (2, 'Pirinci yıkayıp sütte kısık ateşte yumuşayana kadar pişirin.', 1),
  (2, 'Şeker, nişasta (sütle ezilmiş) ve vanilini ekleyip koyulaşana kadar karıştırın.', 2),
  (2, 'Fırın kaplarına paylaştırıp önceden ısıtılmış fırında üzeri kızarana kadar pişirin.', 3),
  (2, 'Ilık veya soğuk servis edin.', 4),

  (3, 'Kıymayı soğan, baharat ve galeta unuyla yoğurup köfte şekli verin.', 1),
  (3, 'Patatesleri dilimleyip yağlayın; köftelerle birlikte tepsiye dizin.', 2),
  (3, 'Salçalı domates sosunu gezdirip fırında pişirin.', 3),

  (4, 'Tüm sebzeleri küp küp doğrayıp kasede birleştirin.', 1),
  (4, 'Zeytinyağı, limon ve tuzla harmanlayıp hemen servis edin.', 2),

  (5, 'Biberleri yağda soteleyin, domatesleri ekleyip suyunu çekene kadar pişirin.', 1),
  (5, 'Yumurtaları kırıp karıştırmadan veya hafif karıştırarak pişirin.', 2),
  (5, 'Tuz ekleyip sıcacık servis edin.', 3),

  (6, 'Hamuru yoğurup mayalandırın, iç harç koyup şekil verin.', 1),
  (6, 'Fırında kızarana kadar pişirin.', 2);

-- Puanlar: 5 (menemen) hariç; 1–4 puanlı, 5 sıfır puanlı kalsın
INSERT INTO ratings (recipe_id, score, voter_hash) VALUES
  (1, 5, 'seed-voter-1a'),
  (1, 4, 'seed-voter-1b'),
  (1, 5, 'seed-voter-1c'),
  (2, 5, 'seed-voter-2a'),
  (2, 5, 'seed-voter-2b'),
  (2, 4, 'seed-voter-2c'),
  (3, 4, 'seed-voter-3a'),
  (3, 3, 'seed-voter-3b'),
  (4, 5, 'seed-voter-4a');
