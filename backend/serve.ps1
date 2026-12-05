# UYARI: php -S Windows'ta tek iş parçacıklıdır.
# - 100 MB video yüklerken site donmuş gibi görünür (başka istek bekler)
# - .htaccess OKUNMAZ (uploads PHP koruması Apache'de test edilir)
#
# Video / güvenlik / yükleme testi için XAMPP Apache kullan:
#   backend\apache-vhost.example.conf  →  http://tarifler.local
#
# Bu script yalnızca hızlı smoke (/api/health) içindir.
# Kullanım: powershell -ExecutionPolicy Bypass -File .\serve.ps1

Write-Host ""
Write-Host "=== UYARI: php -S yalnızca smoke testi ===" -ForegroundColor Yellow
Write-Host "Yükleme ve uploads/.htaccess testi için: http://tarifler.local (Apache)" -ForegroundColor Yellow
Write-Host "Kurulum: backend\apache-vhost.example.conf ve setup-apache.ps1" -ForegroundColor Yellow
Write-Host ""

$php = "C:\xampp\php\php.exe"
if (-not (Test-Path $php)) {
  $cmd = Get-Command php -ErrorAction SilentlyContinue
  if ($cmd) { $php = $cmd.Source } else { $php = $null }
}
if (-not $php) {
  Write-Error "PHP bulunamadı. XAMPP yolunu düzenle veya PATH'e ekle."
  exit 1
}

$hostAddr = "127.0.0.1"
$port = 8080
$docRoot = Join-Path $PSScriptRoot "public"
$router = Join-Path $docRoot "router.php"

Write-Host "Tarifler API (smoke): http://${hostAddr}:${port}"
Write-Host "Health: http://${hostAddr}:${port}/api/health"
Write-Host "Router: $router (uploads altinda .php engelli)"

& $php `
  -d upload_max_filesize=110M `
  -d post_max_size=120M `
  -d max_file_uploads=20 `
  -d max_execution_time=300 `
  -d max_input_time=300 `
  -d memory_limit=256M `
  -S "${hostAddr}:${port}" `
  -t $docRoot `
  $router
