<?php

declare(strict_types=1);

namespace App\Services;

use App\Database;
use App\Repositories\SessionRepository;
use App\Repositories\UserRepository;

/** Admin / CLI: kullanıcıyı kapat (is_disabled=1) ve oturumları sil. */
final class DisableUserService
{
    public function __construct(
        private readonly UserRepository $users = new UserRepository(),
        private readonly SessionRepository $sessions = new SessionRepository(),
        private readonly AdminAuth $admin = new AdminAuth(),
    ) {
    }

    /**
     * @return array{id:int,username:string,disabled:true}
     */
    public function disableById(int $userId, bool $requireAdmin = true): array
    {
        if ($requireAdmin) {
            $this->admin->require();
        }

        $user = $this->users->findById($userId);
        if ($user === null) {
            throw new NotFoundException('Kullanıcı bulunamadı.');
        }
        if ((string) $user['username'] === 'system') {
            throw new ValidationException(['_form' => 'system kullanıcısı kapatılamaz / zaten kapalı.']);
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'UPDATE users SET is_disabled = 1 WHERE id = :id AND username <> \'system\''
        );
        $stmt->execute(['id' => $userId]);

        $this->sessions->deleteAllForUser($userId);

        return [
            'id' => $userId,
            'username' => (string) $user['username'],
            'disabled' => true,
        ];
    }

    /**
     * @return array{id:int,username:string,disabled:true}
     */
    public function disableByUsername(string $username, bool $requireAdmin = true): array
    {
        $username = strtolower(trim($username));
        $row = $this->users->findByUsername($username);
        if ($row === null) {
            throw new NotFoundException('Kullanıcı bulunamadı.');
        }

        return $this->disableById((int) $row['id'], $requireAdmin);
    }
}
