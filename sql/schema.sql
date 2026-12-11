-- Biblioteca Escolar — schema do banco de dados
-- Importe este arquivo no phpMyAdmin ou via: mysql --default-character-set=utf8mb4 -u root -p < schema.sql
-- IMPORTANTE: sempre use --default-character-set=utf8mb4 ao importar, senão os
-- acentos (ção, é, í...) ficam corrompidos no banco.

SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS biblioteca_escolar
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE biblioteca_escolar;

-- Livros do acervo
CREATE TABLE IF NOT EXISTS livros (
  id INT AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(255) NOT NULL,
  autor VARCHAR(255) NOT NULL,
  categoria VARCHAR(100) NOT NULL DEFAULT 'Geral',
  numero_chamada VARCHAR(50) NOT NULL,      -- ex: 823.912 ROW
  isbn VARCHAR(20) DEFAULT NULL,
  copias_total INT NOT NULL DEFAULT 1,
  copias_disponiveis INT NOT NULL DEFAULT 1,
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_titulo (titulo),
  INDEX idx_categoria (categoria),
  INDEX idx_ativo (ativo),
  CHECK (copias_total >= 1),
  CHECK (copias_disponiveis >= 0),
  CHECK (copias_disponiveis <= copias_total)
) ENGINE=InnoDB;

-- Alunos / usuários que pegam livros emprestados
CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  matricula VARCHAR(30) NOT NULL UNIQUE,   -- número de matrícula do aluno
  turma VARCHAR(30) DEFAULT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Empréstimos (pedidos de retirada)
CREATE TABLE IF NOT EXISTS emprestimos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  livro_id INT NOT NULL,
  usuario_id INT NOT NULL,
  status ENUM('pendente','emprestado','devolvido','recusado') NOT NULL DEFAULT 'pendente',
  data_pedido TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  data_emprestimo DATETIME DEFAULT NULL,
  data_devolucao_prevista DATE DEFAULT NULL,
  data_devolucao_real DATETIME DEFAULT NULL,
  FOREIGN KEY (livro_id) REFERENCES livros(id) ON DELETE CASCADE,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  INDEX idx_status (status),
  INDEX idx_usuario (usuario_id),
  INDEX idx_livro (livro_id),
  INDEX idx_status_devolucao (status, data_devolucao_prevista)
) ENGINE=InnoDB;

-- Login simples do bibliotecário/admin (troque a senha antes de usar em produção!)
CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario VARCHAR(60) NOT NULL UNIQUE,
  senha_hash VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

-- Senha padrão: "biblioteca123" (ALTERE depois de configurar!)
-- Hash gerado com password_hash('biblioteca123', PASSWORD_DEFAULT)
INSERT INTO admins (usuario, senha_hash) VALUES
  ('admin', '$2y$10$j0tcwiLpQNb9.3TZO544DO0jjZAhhIb9A3Q.rQeLCrhqci2z.ZkHK')
ON DUPLICATE KEY UPDATE usuario = usuario;

-- Alguns livros de exemplo (pode apagar depois)
INSERT INTO livros (titulo, autor, categoria, numero_chamada, isbn, copias_total, copias_disponiveis) VALUES
  ('Dom Casmurro', 'Machado de Assis', 'Literatura Brasileira', '869.3 ASS', '9788525406958', 3, 3),
  ('O Pequeno Príncipe', 'Antoine de Saint-Exupéry', 'Infantojuvenil', '843 SAI', '9788574068953', 2, 2),
  ('1984', 'George Orwell', 'Ficção Científica', '823 ORW', '9788535914849', 2, 2);
