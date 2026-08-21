<?php
// api/emprestimos.php — aluno pede livro emprestado; admin aprova/recusa/registra devolução
require __DIR__ . '/config.php';

$metodo = $_SERVER['REQUEST_METHOD'];

if ($metodo === 'GET') {
    if (!empty($_GET['meus'])) {
        // Pedidos do próprio aluno logado
        if (empty($_SESSION['aluno_id'])) {
            responder(['erro' => 'Faça login como aluno primeiro.'], 401);
        }
        $stmt = $pdo->prepare(
            'SELECT e.*, l.titulo, l.autor, l.numero_chamada
             FROM emprestimos e JOIN livros l ON l.id = e.livro_id
             WHERE e.usuario_id = ? ORDER BY e.data_pedido DESC'
        );
        $stmt->execute([$_SESSION['aluno_id']]);
        responder(['emprestimos' => $stmt->fetchAll()]);
    }

    // Visão geral — só o bibliotecário pode ver todos os pedidos
    exigir_admin();
    $status = trim($_GET['status'] ?? '');
    $atrasados = !empty($_GET['atrasados']);
    $sql = 'SELECT e.*, l.titulo, l.autor, l.numero_chamada, u.nome AS aluno_nome, u.matricula, u.turma
            FROM emprestimos e
            JOIN livros l ON l.id = e.livro_id
            JOIN usuarios u ON u.id = e.usuario_id';
    $params = [];
    $condicoes = [];
    if ($status !== '') {
        $condicoes[] = 'e.status = ?';
        $params[] = $status;
    }
    if ($atrasados) {
        $condicoes[] = "e.status = 'emprestado' AND e.data_devolucao_prevista < CURDATE()";
    }
    if ($condicoes) {
        $sql .= ' WHERE ' . implode(' AND ', $condicoes);
    }
    $sql .= ' ORDER BY e.data_pedido DESC';
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    responder(['emprestimos' => $stmt->fetchAll()]);
}

if ($metodo === 'POST') {
    if (empty($_SESSION['aluno_id'])) {
        responder(['erro' => 'Faça login como aluno para pedir um livro.'], 401);
    }
    $d = ler_corpo_json();
    $livro_id = (int)($d['livro_id'] ?? 0);
    if ($livro_id <= 0) responder(['erro' => 'Livro inválido.'], 400);

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare('SELECT copias_disponiveis FROM livros WHERE id = ? FOR UPDATE');
        $stmt->execute([$livro_id]);
        $livro = $stmt->fetch();

        if (!$livro) {
            $pdo->rollBack();
            responder(['erro' => 'Livro não encontrado.'], 404);
        }
        if ($livro['copias_disponiveis'] < 1) {
            $pdo->rollBack();
            responder(['erro' => 'Não há cópias disponíveis desse livro agora.'], 409);
        }

        // Impede pedir o mesmo livro duas vezes enquanto já tem um pedido em aberto
        $stmt = $pdo->prepare(
            "SELECT id FROM emprestimos WHERE livro_id = ? AND usuario_id = ? AND status IN ('pendente','emprestado')"
        );
        $stmt->execute([$livro_id, $_SESSION['aluno_id']]);
        if ($stmt->fetch()) {
            $pdo->rollBack();
            responder(['erro' => 'Você já tem um pedido em aberto para esse livro.'], 409);
        }

        $pdo->prepare('UPDATE livros SET copias_disponiveis = copias_disponiveis - 1 WHERE id = ?')
            ->execute([$livro_id]);

        $stmt = $pdo->prepare('INSERT INTO emprestimos (livro_id, usuario_id, status) VALUES (?, ?, ?)');
        $stmt->execute([$livro_id, $_SESSION['aluno_id'], 'pendente']);
        $novoId = $pdo->lastInsertId();

        $pdo->commit();
        responder(['sucesso' => true, 'id' => $novoId], 201);
    } catch (Exception $e) {
        $pdo->rollBack();
        responder(['erro' => 'Não foi possível registrar o pedido.'], 500);
    }
}

if ($metodo === 'PUT') {
    exigir_admin();
    $d = ler_corpo_json();
    $id = (int)($d['id'] ?? 0);
    $nova_acao = $d['acao'] ?? ''; // 'aprovar' | 'recusar' | 'devolver'
    if ($id <= 0) responder(['erro' => 'ID inválido.'], 400);

    $stmt = $pdo->prepare('SELECT * FROM emprestimos WHERE id = ?');
    $stmt->execute([$id]);
    $emp = $stmt->fetch();
    if (!$emp) responder(['erro' => 'Pedido não encontrado.'], 404);

    if ($nova_acao === 'aprovar' && $emp['status'] === 'pendente') {
        $prazo = date('Y-m-d', strtotime('+14 days'));
        $pdo->prepare(
            "UPDATE emprestimos SET status = 'emprestado', data_emprestimo = NOW(), data_devolucao_prevista = ? WHERE id = ?"
        )->execute([$prazo, $id]);
        responder(['sucesso' => true, 'status' => 'emprestado', 'devolucao_prevista' => $prazo]);
    }

    if ($nova_acao === 'recusar' && $emp['status'] === 'pendente') {
        $pdo->prepare("UPDATE emprestimos SET status = 'recusado' WHERE id = ?")->execute([$id]);
        $pdo->prepare('UPDATE livros SET copias_disponiveis = copias_disponiveis + 1 WHERE id = ?')
            ->execute([$emp['livro_id']]);
        responder(['sucesso' => true, 'status' => 'recusado']);
    }

    if ($nova_acao === 'devolver' && $emp['status'] === 'emprestado') {
        $pdo->prepare("UPDATE emprestimos SET status = 'devolvido', data_devolucao_real = NOW() WHERE id = ?")
            ->execute([$id]);
        $pdo->prepare('UPDATE livros SET copias_disponiveis = copias_disponiveis + 1 WHERE id = ?')
            ->execute([$emp['livro_id']]);
        responder(['sucesso' => true, 'status' => 'devolvido']);
    }

    responder(['erro' => 'Ação inválida para o status atual do pedido.'], 409);
}

responder(['erro' => 'Método não suportado.'], 405);
