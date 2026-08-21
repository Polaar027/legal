<?php
// api/auth.php — login/logout do bibliotecário e login do aluno (por matrícula)
require __DIR__ . '/config.php';

$metodo = $_SERVER['REQUEST_METHOD'];
$acao = $_GET['acao'] ?? '';

if ($metodo === 'POST' && $acao === 'login-admin') {
    $dados = ler_corpo_json();
    $usuario = trim($dados['usuario'] ?? '');
    $senha = $dados['senha'] ?? '';

    if ($usuario === '' || $senha === '') {
        responder(['erro' => 'Informe usuário e senha.'], 400);
    }

    $stmt = $pdo->prepare('SELECT * FROM admins WHERE usuario = ?');
    $stmt->execute([$usuario]);
    $admin = $stmt->fetch();

    if (!$admin || !password_verify($senha, $admin['senha_hash'])) {
        responder(['erro' => 'Usuário ou senha incorretos.'], 401);
    }

    session_regenerate_id(true);
    unset($_SESSION['aluno_id'], $_SESSION['aluno_nome']);
    $_SESSION['admin_logado'] = true;
    $_SESSION['admin_usuario'] = $admin['usuario'];
    responder(['sucesso' => true, 'usuario' => $admin['usuario']]);
}

if ($metodo === 'POST' && $acao === 'login-aluno') {
    $dados = ler_corpo_json();
    $nome = trim($dados['nome'] ?? '');
    $matricula = trim($dados['matricula'] ?? '');
    $turma = trim($dados['turma'] ?? '');

    if ($nome === '' || $matricula === '') {
        responder(['erro' => 'Informe nome e matrícula.'], 400);
    }

    // Cria o aluno se ainda não existir (cadastro automático no primeiro acesso)
    $stmt = $pdo->prepare('SELECT * FROM usuarios WHERE matricula = ?');
    $stmt->execute([$matricula]);
    $aluno = $stmt->fetch();

    if (!$aluno) {
        $stmt = $pdo->prepare('INSERT INTO usuarios (nome, matricula, turma) VALUES (?, ?, ?)');
        $stmt->execute([$nome, $matricula, $turma ?: null]);
        $aluno = ['id' => $pdo->lastInsertId(), 'nome' => $nome, 'matricula' => $matricula, 'turma' => $turma];
    }

    session_regenerate_id(true);
    unset($_SESSION['admin_logado'], $_SESSION['admin_usuario']);
    $_SESSION['aluno_id'] = $aluno['id'];
    $_SESSION['aluno_nome'] = $aluno['nome'];
    responder(['sucesso' => true, 'aluno' => $aluno]);
}

if ($metodo === 'POST' && $acao === 'logout') {
    session_destroy();
    responder(['sucesso' => true]);
}

if ($metodo === 'GET' && $acao === 'status') {
    responder([
        'admin' => !empty($_SESSION['admin_logado']),
        'aluno' => !empty($_SESSION['aluno_id']) ? [
            'id' => $_SESSION['aluno_id'],
            'nome' => $_SESSION['aluno_nome'],
        ] : null,
    ]);
}

responder(['erro' => 'Ação inválida.'], 404);
