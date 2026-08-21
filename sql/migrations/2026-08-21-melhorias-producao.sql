-- Migração para instalações já existentes do Biblioteca Escolar.
-- Rode uma única vez após atualizar o código, caso seu banco tenha sido criado antes destas melhorias.

ALTER TABLE livros
  ADD COLUMN ativo TINYINT(1) NOT NULL DEFAULT 1 AFTER copias_disponiveis,
  ADD INDEX idx_ativo (ativo);

ALTER TABLE emprestimos
  ADD INDEX idx_usuario (usuario_id),
  ADD INDEX idx_livro (livro_id),
  ADD INDEX idx_status_devolucao (status, data_devolucao_prevista);
