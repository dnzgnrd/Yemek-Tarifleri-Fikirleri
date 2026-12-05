<?php

declare(strict_types=1);

namespace App\Services;

use App\Database;
use App\Repositories\SessionRepository;
use App\Repositories\UserRepository;
use App\Support\Input;
use App\Support\PasswordHasher;
use App\Support\UploadPath;
use PDO;

/**
 * Hesap silme: şifre onayı + fail limiti; DB tek transaction; medya commit sonrası.
 */
final class DeleteAccountService
{
    public function __construct(
        private readonly AuthSession $session = new AuthSession(),
        private readonly AuthService $auth = new AuthService(),
        private readonly UserRepository $users = new UserRepository(),
        private readonly SessionRepository $sessions = new SessionRepository(),
    ) {
    }

    /**
     * @param array<string, mixed> $input
     * @return array{deleted: true}
     */
    public function handle(array $input): array
    {
        $user = $this->session->requireUser();
        $this->session->requireCsrfAndOrigin();

        if ($user['username'] === 'system') {
            throw new ForbiddenException();
        }

        $password = Input::bodyString($input, 'password', '');
        $this->auth->assertDeleteAccountFailAllowed($user['username']);

        $row = $this->users->findByUsername($user['username']);
        if ($row === null || (int) $row['id'] !== $user['id']) {
            PasswordHasher::dummyVerify($password !== '' ? $password : 'x');
            $this->auth->recordDeleteAccountFail($user['username']);
            throw new ValidationException([
                '_form' => 'Kullanıcı adı veya şifre hatalı.',
            ]);
        }

        if ($password === '' || !PasswordHasher::verify($password, (string) $row['password_hash'])) {
            $this->auth->recordDeleteAccountFail($user['username']);
            throw new ValidationException([
                '_form' => 'Kullanıcı adı veya şifre hatalı.',
            ]);
        }

        $userId = $user['id'];
        $pdo = Database::connection();

        $list = $pdo->prepare(
            'SELECT id, cover_image_path, video_path FROM recipes WHERE user_id = :uid'
        );
        $list->execute(['uid' => $userId]);
        /** @var list<array{id:int|string,cover_image_path:?string,video_path:?string}> $recipes */
        $recipes = $list->fetchAll(PDO::FETCH_ASSOC);

        $media = [];
        foreach ($recipes as $recipe) {
            $cover = $recipe['cover_image_path'] ?? null;
            $video = $recipe['video_path'] ?? null;
            if (is_string($cover) && $cover !== '') {
                $media[] = ['cover' => $cover, 'video' => null];
            }
            if (is_string($video) && $video !== '') {
                $media[] = ['cover' => null, 'video' => $video];
            }
        }

        $pdo->beginTransaction();
        try {
            foreach ($recipes as $recipe) {
                $this->deleteRecipeDb($pdo, (int) $recipe['id']);
            }

            $this->sessions->deleteAllForUser($userId);

            $delUser = $pdo->prepare('DELETE FROM users WHERE id = :id AND username <> \'system\'');
            $delUser->execute(['id' => $userId]);
            if ($delUser->rowCount() < 1) {
                throw new ForbiddenException();
            }

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        self::clearAuthState();

        foreach ($media as $m) {
            if (is_string($m['cover']) && $m['cover'] !== '') {
                UploadPath::deleteIfExists($m['cover']);
                CoverUploader::deleteThumbsForCover($m['cover']);
            }
            if (is_string($m['video']) && $m['video'] !== '') {
                UploadPath::deleteIfExists($m['video']);
            }
        }

        return ['deleted' => true];
    }

    private function deleteRecipeDb(PDO $pdo, int $recipeId): void
    {
        $commentIdsStmt = $pdo->prepare('SELECT id FROM comments WHERE recipe_id = :rid');
        $commentIdsStmt->execute(['rid' => $recipeId]);
        $commentIds = array_map(
            static fn (array $r): int => (int) $r['id'],
            $commentIdsStmt->fetchAll(PDO::FETCH_ASSOC),
        );

        if ($commentIds !== []) {
            $placeholders = implode(',', array_fill(0, count($commentIds), '?'));
            $pdo->prepare(
                "DELETE FROM reports WHERE target_type = 'comment' AND target_id IN ({$placeholders})"
            )->execute($commentIds);
        }

        $pdo->prepare(
            "DELETE FROM reports WHERE target_type = 'recipe' AND target_id = :id"
        )->execute(['id' => $recipeId]);

        $pdo->prepare('DELETE FROM recipes WHERE id = :id')->execute(['id' => $recipeId]);
    }

    private static function clearAuthState(): void
    {
        // Çerezi temizle (oturum satırı zaten silindi)
        $session = new AuthSession();
        $session->destroy();
    }
}
