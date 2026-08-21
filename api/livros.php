<?php
// api/livros.php — listar acervo e (admin) cadastrar/editar/remover livros
require __DIR__ . '/config.php';

$metodo = $_SERVER['REQUEST_METHOD'];

if ($metodo === 'GET') {
    $busca = trim($_GET['busca'] ?? '');
    $categoria = trim($_GET['categoria'] ?? '');

    $sql = 'SELECT * FROM livros WHERE ativo = 1';
    $params = [];

    if ($busca !== '') {
        $sql .= ' AND (titulo LIKE ? OR autor LIKE ? OR numero_chamada LIKE ?)';
        $like = "%{$busca}%";
        array_push($params, $like, $like, $like);
    }
    if ($categoria !== '') {
        $sql .= ' AND categoria = ?';
        $params[] = $categoria;
    }
    $sql .= ' ORDER BY titulo ASC';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    responder(['livros' => $stmt->fetchAll()]);
}

if ($metodo === 'POST') {
    exigir_admin();
    $d = ler_corpo_json();

    $titulo = trim($d['titulo'] ?? '');
    $autor = trim($d['autor'] ?? '');
    $categoria = trim($d['categoria'] ?? '') ?: 'Geral';
    $numero_chamada = trim($d['numero_chamada'] ?? '');
    $isbn = trim($d['isbn'] ?? '') ?: null;
    $copias = max(1, (int)($d['copias_total'] ?? 1));

    if ($titulo === '' || $autor === '' || $numero_chamada === '') {
        responder(['erro' => 'Preencha título, autor e número de chamada.'], 400);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO livros (titulo, autor, categoria, numero_chamada, isbn, copias_total, copias_disponiveis)
         VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([$titulo, $autor, $categoria, $numero_chamada, $isbn, $copias, $copias]);

    responder(['sucesso' => true, 'id' => $pdo->lastInsertId()], 201);
}

if ($metodo === 'PUT') {
    exigir_admin();
    $d = ler_corpo_json();
    $id = (int)($d['id'] ?? 0);
    if ($id <= 0) responder(['erro' => 'ID do livro inválido.'], 400);

    $stmt = $pdo->prepare('SELECT copias_total, copias_disponiveis FROM livros WHERE id = ? AND ativo = 1');
    $stmt->execute([$id]);
    $atual = $stmt->fetch();
    if (!$atual) responder(['erro' => 'Livro não encontrado.'], 404);

    $camposTexto = ['titulo', 'autor', 'categoria', 'numero_chamada', 'isbn'];
    $sets = [];
    $params = [];
    foreach ($camposTexto as $campo) {
        if (isset($d[$campo])) {
            $valor = trim((string)$d[$campo]);
            if ($campo !== 'isbn' && $valor === '') {
                responder(['erro' => 'Título, autor, categoria e número de chamada não podem ficar vazios.'], 400);
            }
            $sets[] = "{$campo} = ?";
            $params[] = $valor === '' && $campo === 'isbn' ? null : $valor;
        }
    }
    if (isset($d['copias_total'])) {
        $novoTotal = max(1, (int)$d['copias_total']);
        $emprestadas = (int)$atual['copias_total'] - (int)$atual['copias_disponiveis'];
        if ($novoTotal < $emprestadas) {
            responder(['erro' => 'O total de cópias não pode ser menor que as cópias já emprestadas/reservadas.'], 409);
        }
        $sets[] = 'copias_total = ?';
        $params[] = $novoTotal;
        $sets[] = 'copias_disponiveis = ?';
        $params[] = $novoTotal - $emprestadas;
    }
    if (!$sets) responder(['erro' => 'Nada para atualizar.'], 400);
    $params[] = $id;

    $stmt = $pdo->prepare('UPDATE livros SET ' . implode(', ', $sets) . ' WHERE id = ?');
    $stmt->execute($params);
    responder(['sucesso' => true]);
}

if ($metodo === 'DELETE') {
    exigir_admin();
    $id = (int)($_GET['id'] ?? 0);
    if ($id <= 0) responder(['erro' => 'ID do livro inválido.'], 400);

    $stmt = $pdo->prepare("SELECT COUNT(*) AS total FROM emprestimos WHERE livro_id = ? AND status IN ('pendente','emprestado')");
    $stmt->execute([$id]);
    if ((int)$stmt->fetch()['total'] > 0) {
        responder(['erro' => 'Não é possível arquivar um livro com pedido pendente ou empréstimo ativo.'], 409);
    }

    $stmt = $pdo->prepare('UPDATE livros SET ativo = 0 WHERE id = ?');
    $stmt->execute([$id]);
    responder(['sucesso' => true]);
}

responder(['erro' => 'Método não suportado.'], 405);
