# Geliştirme betikleri (`dev-tools`)

Bu klasör **yalnızca yerel geliştirme** içindir. `APP_ENV=production` iken betikler çalışmayı reddeder.

| Betik | Varsayılan | Gerçek işlem |
|--------|------------|--------------|
| `cleanup-test-recipes.php` | dry-run (listeler) | `--confirm` |
| `test-recipe-delete.php` | dry-run | `--confirm` |

```text
C:\xampp\php\php.exe backend/dev-tools/cleanup-test-recipes.php
C:\xampp\php\php.exe backend/dev-tools/cleanup-test-recipes.php --confirm
```

Eski yol `backend/scripts/` kaldırıldı; oradaki stub yeni yolu gösterir.

**Yayına gönderme:** `dev-tools/`, `tmp-upload-tests/`, `bin/` cron dışında deploy paketinden çıkarılmalı (bkz. kök `README`, `.dockerignore`, `docs/DEPLOY.md`).
