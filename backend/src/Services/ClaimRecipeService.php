<?php

declare(strict_types=1);

namespace App\Services;

use App\Database;
use App\Support\Input;

/** Legacy (user_id NULL) tarifi geçerli edit_token ile oturumdaki kullanıcıya bağlar. */
final class ClaimRecipeService
{
    public function __construct(
        private readonly AuthSession $session = new AuthSession(),
        private readonly EditTokenAuth $editToken = new EditTokenAuth(),
    ) {
    }

    /**
     * @param array<string, mixed> $input
     * @return array{slug: string, claimed: true}
     */
    public function handle(string $slug, array $input): array
    {
        $user = $this->session->requireUser();
        $this->session->requireCsrf();

        $token = EditTokenAuth::readTokenFromRequest();
        if ($token === '' && array_key_exists('edit_token', $input)) {
            $token = Input::asString($input['edit_token'], 'edit_token');
        }

        $recipe = $this->editToken->requireRecipe($slug, $token !== '' ? $token : null);

        if ($recipe['user_id'] !== null) {
            throw new ValidationException([
                '_form' => 'Bu tarif zaten bir hesaba bağlı.',
            ]);
        }

        $dead = password_hash(bin2hex(random_bytes(32)), PASSWORD_DEFAULT);
        if ($dead === false) {
            throw new \RuntimeException('password_hash failed');
        }

        $stmt = Database::connection()->prepare(
            'UPDATE recipes
             SET user_id = :uid, edit_token_hash = :hash
             WHERE id = :id AND user_id IS NULL'
        );
        $stmt->execute([
            'uid' => $user['id'],
            'hash' => $dead,
            'id' => (int) $recipe['id'],
        ]);

        if ($stmt->rowCount() < 1) {
            throw new ValidationException([
                '_form' => 'Bu tarif zaten bir hesaba bağlı.',
            ]);
        }

        return ['slug' => (string) $recipe['slug'], 'claimed' => true];
    }
}
