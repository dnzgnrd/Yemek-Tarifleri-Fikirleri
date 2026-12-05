<?php

declare(strict_types=1);

namespace App\Services;

use App\Config;
use App\Database;
use App\Repositories\ReportRepository;
use App\Support\ClientHash;
use App\Support\Input;
use App\Support\Text;
use PDO;

final class ReportService
{
    public const REASON_CODES = [
        'spam',
        'uygunsuz',
        'telif',
        'yanlis_bilgi',
        'diger',
    ];

    private const RATE_MAX = 5;
    private const RATE_WINDOW = 600; // 10 dk
    private const NOTE_MAX = 300;

    public function __construct(
        private readonly ReportRepository $reports = new ReportRepository(),
        private readonly RateLimiter $rateLimiter = new RateLimiter(),
    ) {
    }

    /**
     * @param array<string, mixed> $input
     * @return array{ok: true, already_reported?: true}
     */
    public function create(array $input): array
    {
        $honeypot = Text::clean(Input::bodyString($input, 'website', ''));
        if ($honeypot !== '') {
            error_log(sprintf('[tarifler] report honeypot ip=%s', ClientHash::clientIp()));
            throw new HoneypotException();
        }

        $clientHash = ClientHash::fromRequest();

        $targetType = Text::clean(Input::bodyString($input, 'target_type', ''));
        $targetIdRaw = $input['target_id'] ?? null;
        if (is_array($targetIdRaw) || is_object($targetIdRaw)) {
            throw new ValidationException(['target_id' => 'Geçersiz hedef.']);
        }
        $targetId = filter_var($targetIdRaw, FILTER_VALIDATE_INT);

        /** @var array<string, string> $errors */
        $errors = [];

        if ($targetType !== 'recipe' && $targetType !== 'comment') {
            $errors['target_type'] = 'Geçersiz hedef türü.';
        }
        if ($targetId === false || $targetId < 1) {
            $errors['target_id'] = 'Geçersiz hedef.';
        }

        $reasonCode = null;
        $reasonNote = null;

        $reasonRaw = Input::bodyString($input, 'reason', '');
        if ($reasonRaw !== '') {
            $reasonCode = Text::clean($reasonRaw);
            if (!in_array($reasonCode, self::REASON_CODES, true)) {
                $errors['reason'] = 'Geçersiz rapor sebebi.';
            }
        }

        if (array_key_exists('note', $input) && $input['note'] !== null && $input['note'] !== '') {
            if (!is_string($input['note'])) {
                $errors['note'] = 'note parametresi metin (string) olmalı.';
            } else {
                $reasonNote = self::cleanNote($input['note']);
                if (mb_strlen($reasonNote, 'UTF-8') > self::NOTE_MAX) {
                    $errors['note'] = 'Not en fazla 300 karakter olabilir.';
                }
                if ($reasonNote !== '' && Text::linkCount($reasonNote) > 0) {
                    $errors['note'] = 'Not alanında link kullanılamaz.';
                }
                if ($reasonNote === '') {
                    $reasonNote = null;
                }
            }
        }

        if ($errors !== []) {
            throw new ValidationException($errors);
        }

        /** @var int $targetId */
        $targetId = (int) $targetId;

        $existing = $this->reports->findByReporter($targetType, $targetId, $clientHash);
        if ($existing !== null && $existing['status'] === 'open') {
            // Aynı open rapor: güncelle, eşiğe ikinci katkı yok
            if ($reasonCode !== null || $reasonNote !== null) {
                $this->reports->updateOpenReason(
                    $existing['id'],
                    $reasonCode ?? $existing['reason'],
                    $reasonNote ?? $existing['reason_note'],
                );
            }

            return ['ok' => true, 'already_reported' => true];
        }

        $this->rateLimiter->consume(
            'report',
            $clientHash,
            self::RATE_MAX,
            self::RATE_WINDOW,
            'Çok fazla rapor. Lütfen bir süre sonra tekrar dene.',
        );

        $pdo = Database::connection();
        $pdo->beginTransaction();
        try {
            if ($targetType === 'recipe') {
                $this->assertVisibleRecipe($pdo, $targetId);
            } else {
                $this->assertVisibleComment($pdo, $targetId);
            }

            // Transaction içinde tekrar kontrol (yarış)
            $locked = $this->reports->findByReporter($targetType, $targetId, $clientHash);
            if ($locked !== null && $locked['status'] === 'open') {
                $pdo->commit();

                return ['ok' => true, 'already_reported' => true];
            }

            try {
                if ($locked !== null && $locked['status'] === 'resolved') {
                    $this->reports->reopen($locked['id'], $reasonCode, $reasonNote);
                } else {
                    $this->reports->insert(
                        $targetType,
                        $targetId,
                        $reasonCode,
                        $reasonNote,
                        $clientHash,
                        'open',
                    );
                }
            } catch (\PDOException $e) {
                if ((int) ($e->errorInfo[1] ?? 0) === 1062) {
                    $pdo->rollBack();

                    return ['ok' => true, 'already_reported' => true];
                }
                throw $e;
            }

            $this->syncOpenCountAndMaybeHide($pdo, $targetType, $targetId);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        return ['ok' => true];
    }

    /**
     * Open rapor sayısını cache (report_count) yazar; eşik aşılırsa gizler.
     * Çağıran transaction içinde olmalı; satır FOR UPDATE ile kilitli olmalı.
     */
    public function syncOpenCountAndMaybeHide(PDO $pdo, string $targetType, int $targetId): int
    {
        $table = $targetType === 'recipe' ? 'recipes' : 'comments';
        $get = $pdo->prepare(
            "SELECT report_count, is_hidden FROM {$table} WHERE id = :id LIMIT 1 FOR UPDATE"
        );
        $get->execute(['id' => $targetId]);
        $row = $get->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            throw new NotFoundException('Hedef bulunamadı.');
        }

        $countStmt = $pdo->prepare(
            'SELECT COUNT(DISTINCT reporter_hash) FROM reports
             WHERE target_type = :type AND target_id = :tid AND status = \'open\''
        );
        $countStmt->execute(['type' => $targetType, 'tid' => $targetId]);
        $openCount = (int) $countStmt->fetchColumn();

        $wasHidden = (int) $row['is_hidden'] === 1;
        $threshold = Config::reportAutoHideThreshold();
        $shouldHide = $openCount >= $threshold;

        if ($shouldHide && !$wasHidden) {
            $upd = $pdo->prepare(
                "UPDATE {$table}
                 SET report_count = :count, is_hidden = 1, hidden_at = NOW()
                 WHERE id = :id"
            );
        } elseif ($shouldHide) {
            $upd = $pdo->prepare(
                "UPDATE {$table}
                 SET report_count = :count,
                     is_hidden = 1,
                     hidden_at = COALESCE(hidden_at, NOW())
                 WHERE id = :id"
            );
        } else {
            $upd = $pdo->prepare(
                "UPDATE {$table} SET report_count = :count WHERE id = :id"
            );
        }
        $upd->execute(['count' => $openCount, 'id' => $targetId]);

        return $openCount;
    }

    private static function cleanNote(string $value): string
    {
        $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $value) ?? '';
        $value = str_replace("\0", '', $value);

        return trim($value);
    }

    private function assertVisibleRecipe(PDO $pdo, int $id): void
    {
        $stmt = $pdo->prepare(
            'SELECT id FROM recipes WHERE id = :id AND is_hidden = 0 LIMIT 1 FOR UPDATE'
        );
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetchColumn()) {
            throw new NotFoundException('Hedef bulunamadı.');
        }
    }

    private function assertVisibleComment(PDO $pdo, int $id): void
    {
        $stmt = $pdo->prepare(
            'SELECT c.id
             FROM comments c
             INNER JOIN recipes r ON r.id = c.recipe_id
             WHERE c.id = :id AND c.is_hidden = 0 AND r.is_hidden = 0
             LIMIT 1
             FOR UPDATE'
        );
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetchColumn()) {
            throw new NotFoundException('Hedef bulunamadı.');
        }
    }
}
