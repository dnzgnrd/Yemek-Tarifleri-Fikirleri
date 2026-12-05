<?php

declare(strict_types=1);

/**
 * Eski betik legacy düzenleme koduna bağlıydı; kaldırıldı.
 * Soft delete / hard delete için: tmp-upload-tests (oturumlu create) veya Admin API.
 */

fwrite(STDERR, "Kaldırıldı: eski token ile silme yok. Oturumlu DELETE /api/recipes/{slug} kullan.\n");
exit(2);
