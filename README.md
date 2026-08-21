# Biblioteca Escolar — PWA

Sistema de biblioteca escolar: alunos consultam o acervo e pedem livros
emprestados; o bibliotecário cadastra livros e aprova/recusa/registra
devoluções. Funciona como PWA — depois do primeiro acesso, o catálogo
abre mesmo offline (o pedido de empréstimo em si precisa de internet).

## Estrutura

```
library-pwa/
├── index.html          → tela de login (aluno ou bibliotecário)
├── catalogo.html        → catálogo do aluno (buscar, pedir, ver "meus pedidos")
├── admin.html            → painel do bibliotecário (pedidos, cadastro, acervo)
├── manifest.json + sw.js → configuração do PWA (instalável, funciona offline)
├── css/style.css
├── js/                   → app.js (compartilhado), db.js (cache offline),
│                            catalogo.js, admin.js
├── api/                  → backend PHP (config.php, auth.php, livros.php, emprestimos.php)
├── sql/schema.sql        → schema do banco + 3 livros de exemplo
└── icons/                → ícones do PWA
```

## Como rodar localmente (XAMPP / Laragon / MAMP)

1. **Banco de dados**: importe `sql/schema.sql` no phpMyAdmin, ou pelo terminal:
   ```
   mysql --default-character-set=utf8mb4 -u root -p < sql/schema.sql
   ```
   ⚠️ Use sempre `--default-character-set=utf8mb4` ao importar — sem isso os
   acentos (ção, é, í...) ficam corrompidos no banco.

2. **Backend**: confira `api/config.php` — por padrão usa `localhost` / `root`
   / senha vazia (padrão do XAMPP). Você também pode configurar por variáveis
   de ambiente: `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS` e `APP_ORIGIN`.

3. **Coloque a pasta `library-pwa`** dentro de `htdocs` (XAMPP) ou `www`
   (Laragon) e acesse `http://localhost/library-pwa/`.

4. **Login padrão do bibliotecário**: usuário `admin`, senha `biblioteca123`.
   Troque essa senha depois (gere um novo hash com
   `php -r "echo password_hash('SUA_SENHA_NOVA', PASSWORD_DEFAULT);"` e
   atualize a tabela `admins`).

Alunos não precisam de cadastro prévio: no primeiro login (nome + matrícula),
a conta é criada automaticamente.

## Publicando de verdade (hospedagem da escola / Jovem Aprendiz, portfólio etc.)

Qualquer hospedagem com PHP 8+ e MySQL/MariaDB serve (Hostinger, InfinityFree,
000webhost, um servidor da própria escola...). Suba a pasta inteira via FTP,
importe o `schema.sql` no painel de banco de dados do provedor e ajuste
`api/config.php` com as credenciais que o provedor te der.

Para o PWA funcionar de verdade fora do `localhost` (instalar no celular,
funcionar offline), o site precisa estar em **HTTPS** — a maioria das
hospedagens já oferece isso de graça (Let's Encrypt).

## Migração de versões antigas

Se você já tinha importado o banco antes destas melhorias, rode também:

```
mysql --default-character-set=utf8mb4 -u root -p biblioteca_escolar < sql/migrations/2026-08-21-melhorias-producao.sql
```

Isso adiciona o arquivamento de livros e índices usados nos relatórios de atraso.

## Como funciona o fluxo de empréstimo

1. Aluno busca um livro no catálogo e clica em "Pedir emprestado" → cria um
   pedido com status `pendente` e já reserva a cópia (some da contagem de
   disponíveis, pra ninguém pedir a mesma cópia duas vezes).
2. Bibliotecário vê o pedido na aba **Pedidos pendentes** e aprova ou recusa.
   - Aprovar → status `emprestado`, prazo de devolução de 14 dias.
   - Recusar → a cópia volta a ficar disponível pra outros alunos.
3. Quando o aluno devolve o livro fisicamente, o bibliotecário clica em
   **Registrar devolução** → status `devolvido`, cópia liberada de novo.

## Ideias pra evoluir depois

- Trocar o login de aluno (nome + matrícula) por senha, se quiser mais segurança.
- Transformar a aba de atrasados em notificação automática por e-mail/WhatsApp.
- Upload de capa do livro (hoje o design é só texto, no estilo fichário mesmo).
- Exportar relatório de empréstimos em CSV/PDF pro bibliotecário.
