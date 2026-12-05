<?php

declare(strict_types=1);

namespace App\Support;

use App\Config;

final class ClientHash
{
    /** Rate limit / yorum IP takibi: HMAC-SHA256(IP, RATING_SALT) — düz sha256(ip|salt) değil */
    public static function fromRequest(): string
    {
        // Yalnızca local+debug: tmp-upload-tests eşzamanlı farklı hash simülasyonu
        $env = strtolower(trim(Config::get('APP_ENV', 'local') ?? 'local'));
        $debug = strtolower(trim(Config::get('APP_DEBUG', 'false') ?? 'false'));
        if (($env === 'local') && ($debug === 'true' || $debug === '1')
            && isset($_SERVER['HTTP_X_TEST_CLIENT_HASH'])
            && is_string($_SERVER['HTTP_X_TEST_CLIENT_HASH'])
            && preg_match('/^[a-f0-9]{64}$/', $_SERVER['HTTP_X_TEST_CLIENT_HASH']) === 1
        ) {
            return $_SERVER['HTTP_X_TEST_CLIENT_HASH'];
        }

        $ip = self::normalizeForHash(self::clientIp());
        $key = Config::get('RATING_SALT', 'change-me') ?? 'change-me';

        return hash_hmac('sha256', $ip, $key);
    }

    /** Puan tekilliği: HMAC-SHA256(IP + UA, RATING_SALT) */
    public static function voterFromRequest(): string
    {
        $ip = self::normalizeForHash(self::clientIp());
        $ua = $_SERVER['HTTP_USER_AGENT'] ?? '';
        $key = Config::get('RATING_SALT', 'change-me') ?? 'change-me';

        return hash_hmac('sha256', $ip . "\0" . $ua, $key);
    }

    /**
     * Çözümlenmiş ziyaretçi IP'si (log için).
     * IPv4-mapped IPv6 → IPv4; IPv6 /64 kırpılmaz.
     * TRUSTED_PROXIES ve CLIENT_IP_HEADER boşken yalnızca REMOTE_ADDR.
     */
    public static function clientIp(): string
    {
        $remote = self::canonicalizeIp(self::rawRemoteAddr());

        $headerName = trim(Config::get('CLIENT_IP_HEADER', '') ?? '');
        if ($headerName === '') {
            return $remote;
        }

        if (!self::isTrustedProxy($remote)) {
            return $remote;
        }

        $headerValue = self::readRequestHeader($headerName);
        if ($headerValue === null || trim($headerValue) === '') {
            return $remote;
        }

        if (self::isXForwardedForHeaderName($headerName)) {
            // XFF: soldaki değere asla güvenme (istemci sahte IP ekleyebilir).
            // Sağdan sola tara; TRUSTED_PROXIES içindekileri atla; ilk güvenilmeyen geçerli IP.
            $resolved = self::resolveXForwardedFor($headerValue);
            return $resolved ?? $remote;
        }

        // CF-Connecting-IP vb.: tek değer; virgül / boş / geçersiz → REMOTE_ADDR
        $candidate = trim($headerValue);
        if ($candidate === '' || str_contains($candidate, ',')) {
            return $remote;
        }

        $candidate = self::canonicalizeIp($candidate);
        if (!self::isValidIp($candidate)) {
            return $remote;
        }

        return $candidate;
    }

    /**
     * Rate limit / hash girdisi: IPv4 aynen; IPv6 → /64 önek (son 64 bit sıfır).
     */
    public static function normalizeForHash(string $ip): string
    {
        $ip = self::canonicalizeIp($ip);
        if (self::isValidIp($ip) && filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
            return $ip;
        }

        $bin = @inet_pton($ip);
        if ($bin === false || strlen($bin) !== 16) {
            return $ip;
        }

        $prefix = substr($bin, 0, 8) . str_repeat("\x00", 8);
        $normalized = @inet_ntop($prefix);

        return is_string($normalized) && $normalized !== '' ? $normalized : $ip;
    }

    private static function rawRemoteAddr(): string
    {
        $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';

        return is_string($ip) && $ip !== '' ? $ip : '0.0.0.0';
    }

    /**
     * ::ffff:a.b.c.d → a.b.c.d; köşeli parantez temizliği.
     */
    private static function canonicalizeIp(string $ip): string
    {
        $ip = trim($ip);
        if ($ip === '') {
            return $ip;
        }

        if (str_starts_with($ip, '[') && str_ends_with($ip, ']')) {
            $ip = substr($ip, 1, -1);
        }

        if (preg_match('/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i', $ip, $m) === 1) {
            return $m[1];
        }

        $bin = @inet_pton($ip);
        if ($bin !== false && strlen($bin) === 16
            && substr($bin, 0, 12) === "\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\xff\xff"
        ) {
            $v4 = @inet_ntop(substr($bin, 12));
            if (is_string($v4) && $v4 !== '') {
                return $v4;
            }
        }

        return $ip;
    }

    private static function isValidIp(string $ip): bool
    {
        return filter_var($ip, FILTER_VALIDATE_IP) !== false;
    }

    private static function isXForwardedForHeaderName(string $headerName): bool
    {
        $norm = strtolower(str_replace('_', '-', $headerName));
        if (str_starts_with($norm, 'http-')) {
            $norm = substr($norm, 5);
        }

        return $norm === 'x-forwarded-for';
    }

    private static function readRequestHeader(string $headerName): ?string
    {
        $key = strtoupper(str_replace('-', '_', $headerName));
        if (!str_starts_with($key, 'HTTP_')) {
            $key = 'HTTP_' . $key;
        }

        $value = $_SERVER[$key] ?? null;

        return is_string($value) ? $value : null;
    }

    /**
     * Sağdan sola: güvenilen proxy'leri atla, ilk güvenilmeyen geçerli IP.
     * Hepsi güvenilir veya hiç geçerli yoksa null (çağıran REMOTE_ADDR kullanır).
     */
    private static function resolveXForwardedFor(string $headerValue): ?string
    {
        $parts = array_map('trim', explode(',', $headerValue));
        for ($i = count($parts) - 1; $i >= 0; $i--) {
            $part = $parts[$i];
            if ($part === '') {
                continue;
            }
            $ip = self::canonicalizeIp($part);
            if (!self::isValidIp($ip)) {
                continue;
            }
            if (self::isTrustedProxy($ip)) {
                continue;
            }

            return $ip;
        }

        return null;
    }

    private static function isTrustedProxy(string $ip): bool
    {
        $ip = self::canonicalizeIp($ip);
        if (!self::isValidIp($ip)) {
            return false;
        }

        foreach (self::trustedProxyEntries() as $entry) {
            if (self::ipMatchesEntry($ip, $entry)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @return list<string>
     */
    private static function trustedProxyEntries(): array
    {
        $raw = Config::get('TRUSTED_PROXIES', '') ?? '';
        if (trim($raw) === '') {
            return [];
        }

        $parts = preg_split('/\s*,\s*/', $raw) ?: [];
        $out = [];
        foreach ($parts as $part) {
            $part = trim($part);
            if ($part === '') {
                continue;
            }
            if (!self::isValidTrustedEntry($part)) {
                error_log('[tarifler] TRUSTED_PROXIES geçersiz girdi atlandı: ' . $part);
                continue;
            }
            $out[] = $part;
        }

        return $out;
    }

    private static function isValidTrustedEntry(string $entry): bool
    {
        if (!str_contains($entry, '/')) {
            $ip = self::canonicalizeIp($entry);

            return self::isValidIp($ip);
        }

        [$subnet, $bitsRaw] = explode('/', $entry, 2);
        $subnet = self::canonicalizeIp(trim($subnet));
        if (!self::isValidIp($subnet) || !ctype_digit($bitsRaw)) {
            return false;
        }

        $bits = (int) $bitsRaw;
        $isV4 = filter_var($subnet, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) !== false;
        $max = $isV4 ? 32 : 128;

        return $bits >= 0 && $bits <= $max;
    }

    private static function ipMatchesEntry(string $ip, string $entry): bool
    {
        if (!str_contains($entry, '/')) {
            return self::canonicalizeIp($ip) === self::canonicalizeIp($entry);
        }

        [$subnet, $bitsRaw] = explode('/', $entry, 2);
        $subnet = self::canonicalizeIp(trim($subnet));
        $bits = (int) $bitsRaw;

        $ipBin = @inet_pton(self::canonicalizeIp($ip));
        $netBin = @inet_pton($subnet);
        if ($ipBin === false || $netBin === false || strlen($ipBin) !== strlen($netBin)) {
            return false;
        }

        $len = strlen($ipBin);
        $fullBytes = intdiv($bits, 8);
        $remain = $bits % 8;

        if ($fullBytes > 0 && substr($ipBin, 0, $fullBytes) !== substr($netBin, 0, $fullBytes)) {
            return false;
        }

        if ($remain === 0) {
            return true;
        }

        if ($fullBytes >= $len) {
            return true;
        }

        $mask = (0xFF << (8 - $remain)) & 0xFF;

        return (ord($ipBin[$fullBytes]) & $mask) === (ord($netBin[$fullBytes]) & $mask);
    }
}
