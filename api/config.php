<?php
// api/config.php — conexão com o banco e configurações compartilhadas
// Em produção, prefira variáveis de ambiente em vez de credenciais fixas.

$DB_HOST = getenv('DB_HOST') ?: 'localhost';
$DB_NAME = getenv('DB_NAME') ?: 'biblioteca_escolar';
$DB_USER = getenv('DB_USER') ?: 'root';
$DB_PASS = getenv('DB_PASS') ?: '';
$APP_ORIGIN = getenv('APP_ORIGIN') ?: '';

$isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => $isHttps,
    'httponly' => true,
    'samesite' => 'Lax',
]);

date_default_timezone_set('America/Sao_Paulo');

try {
    $pdo = new PDO(
        "mysql:host={$DB_HOST};dbname={$DB_NAME};charset=utf8mb4",
        $DB_USER,
        $DB_PASS,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]
    );
} catch (PDOException $e) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode(['erro' => 'Falha na conexão com o banco de dados. Verifique api/config.php.']);
    exit;
}

// Cabeçalhos padrão pra API (JSON + CORS opcional para produção)
header('Content-Type: application/json; charset=utf-8');
if ($APP_ORIGIN !== '') {
    header("Access-Control-Allow-Origin: {$APP_ORIGIN}");
    header('Vary: Origin');
} else {
    header('Access-Control-Allow-Origin: *');
}
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

session_start();

/** Lê o corpo JSON da requisição como array associativo */
function ler_corpo_json(): array {
    $dados = json_decode(file_get_contents('php://input'), true);
    return is_array($dados) ? $dados : [];
}

/** Responde em JSON e encerra o script */
function responder(array $dados, int $status = 200): void {
    http_response_code($status);
    echo json_encode($dados, JSON_UNESCAPED_UNICODE);
    exit;
}

/** Exige que o admin esteja logado (usado nas rotas de gestão) */
function exigir_admin(): void {
    if (empty($_SESSION['admin_logado'])) {
        responder(['erro' => 'Acesso restrito ao bibliotecário. Faça login.'], 401);
    }
}
