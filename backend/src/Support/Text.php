<?php

declare(strict_types=1);

namespace App\Support;

final class Text
{
    public static function clean(?string $value): string
    {
        if ($value === null) {
            return '';
        }

        // Kontrol karakterlerini temizle (tab/newline kalsın mı? — tek satır alanlarda hepsi gitsin)
        $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $value) ?? '';
        $value = str_replace("\0", '', $value);

        return trim($value);
    }

    /** LIKE jokerlerini kaçırır (\ önce, sonra % ve _). ESCAPE '\\' ile kullanılır. */
    public static function escapeLike(string $value): string
    {
        return str_replace(
            ['\\', '%', '_'],
            ['\\\\', '\\%', '\\_'],
            $value
        );
    }

    /**
     * Türkçe arama düzleştirme (frontend turkishFold ile aynı mantık).
     * İ/I/ı → i, Ş/ş → s, …; ASCII A–Z → a–z. mb_strtolower kullanma.
     */
    public static function turkishFold(string $input): string
    {
        static $map = [
            'İ' => 'i',
            'I' => 'i',
            'ı' => 'i',
            'Ş' => 's',
            'ş' => 's',
            'Ğ' => 'g',
            'ğ' => 'g',
            'Ü' => 'u',
            'ü' => 'u',
            'Ö' => 'o',
            'ö' => 'o',
            'Ç' => 'c',
            'ç' => 'c',
        ];

        $chars = preg_split('//u', $input, -1, PREG_SPLIT_NO_EMPTY);
        if ($chars === false) {
            return '';
        }

        $out = '';
        foreach ($chars as $ch) {
            if (isset($map[$ch])) {
                $out .= $map[$ch];
                continue;
            }
            if (strlen($ch) === 1 && $ch >= 'A' && $ch <= 'Z') {
                $out .= chr(ord($ch) + 32);
                continue;
            }
            $out .= $ch;
        }

        return $out;
    }

    /**
     * SQL ifadesini turkishFold ile aynı şekilde düzleştirir (LIKE araması için).
     * Sadece güvenilir kolon/alias ifadeleri geçir (kullanıcı girdisi değil).
     */
    public static function sqlTurkishFoldExpr(string $sqlExpr): string
    {
        $pairs = [
            ['İ', 'i'],
            ['I', 'i'],
            ['ı', 'i'],
            ['Ş', 's'],
            ['ş', 's'],
            ['Ğ', 'g'],
            ['ğ', 'g'],
            ['Ü', 'u'],
            ['ü', 'u'],
            ['Ö', 'o'],
            ['ö', 'o'],
            ['Ç', 'c'],
            ['ç', 'c'],
        ];

        $expr = $sqlExpr;
        foreach ($pairs as [$from, $to]) {
            $expr = 'REPLACE(' . $expr . ', ' . self::sqlStringLiteral($from) . ', ' . self::sqlStringLiteral($to) . ')';
        }

        // Kalan Latin büyük harfler
        return 'LOWER(' . $expr . ')';
    }

    private static function sqlStringLiteral(string $value): string
    {
        return "'" . str_replace("'", "''", $value) . "'";
    }

    /** Metindeki http(s) / www link sayısı */
    public static function linkCount(string $text): int
    {
        if ($text === '') {
            return 0;
        }

        preg_match_all('#https?://|www\.#iu', $text, $matches);

        return count($matches[0] ?? []);
    }

    /**
     * @param list<string> $banned
     */
    public static function containsBannedWord(string $text, array $banned): ?string
    {
        $haystack = mb_strtolower($text, 'UTF-8');
        foreach ($banned as $word) {
            $word = mb_strtolower(trim($word), 'UTF-8');
            if ($word === '') {
                continue;
            }
            if (mb_strpos($haystack, $word) !== false) {
                return $word;
            }
        }

        return null;
    }
}
