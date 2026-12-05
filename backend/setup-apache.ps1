# tarifler.local için hosts + vhost hatırlatıcısı
# Kullanım (Yönetici PowerShell önerilir): powershell -ExecutionPolicy Bypass -File .\setup-apache.ps1

$ErrorActionPreference = "Continue"
$hostsPath = "$env:SystemRoot\System32\drivers\etc\hosts"
$vhostExample = Join-Path $PSScriptRoot "apache-vhost.example.conf"
$xamppVhosts = "C:\xampp\apache\conf\extra\httpd-vhosts.conf"
$marker = "tarifler.local"

Write-Host "=== Tarifler Apache kurulumu ===" -ForegroundColor Cyan

# 1) hosts
$hostsLine = "127.0.0.1   $marker"
$hostsContent = Get-Content $hostsPath -ErrorAction SilentlyContinue
if ($hostsContent -match [regex]::Escape($marker)) {
  Write-Host "[ok] hosts zaten $marker içeriyor"
} else {
  try {
    Add-Content -Path $hostsPath -Value "`r`n$hostsLine" -Encoding ascii -ErrorAction Stop
    Write-Host "[ok] hosts'a eklendi: $hostsLine" -ForegroundColor Green
  } catch {
    Write-Host "[!] hosts yazılamadı (Yönetici olarak çalıştır)." -ForegroundColor Yellow
    Write-Host "    Elle ekle: $hostsLine"
  }
}

# 2) vhost
Write-Host ""
Write-Host "Vhost örneği: $vhostExample"
if (Test-Path $xamppVhosts) {
  $vh = Get-Content $xamppVhosts -Raw -ErrorAction SilentlyContinue
  if ($vh -match [regex]::Escape($marker)) {
    Write-Host "[ok] httpd-vhosts.conf içinde $marker görünüyor"
  } else {
    Write-Host "[!] $xamppVhosts dosyasına apache-vhost.example.conf içeriğini yapıştır." -ForegroundColor Yellow
    Write-Host "    Sonra XAMPP Control Panel'den Apache'yi Restart et."
  }
} else {
  Write-Host "[!] XAMPP vhosts bulunamadı: $xamppVhosts" -ForegroundColor Yellow
  Write-Host "    Laragon kullanıyorsan benzer bir site/vhost tanımla."
}

Write-Host ""
Write-Host "Kontrol: http://tarifler.local/api/health"
Write-Host "Vite proxy hedefi: http://tarifler.local"
