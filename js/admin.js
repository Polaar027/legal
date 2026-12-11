// js/admin.js — lógica do painel do bibliotecário
const mensagem = document.getElementById('mensagem');
const nomeAdmin = document.getElementById('nome-admin');

const abas = {
  pedidos: document.getElementById('aba-pedidos'),
  atrasos: document.getElementById('aba-atrasos'),
  cadastro: document.getElementById('aba-cadastro'),
  acervo: document.getElementById('aba-acervo'),
};
const secoes = {
  pedidos: document.getElementById('secao-pedidos'),
  atrasos: document.getElementById('secao-atrasos'),
  cadastro: document.getElementById('secao-cadastro'),
  acervo: document.getElementById('secao-acervo-admin'),
};

const corpoPedidos = document.getElementById('corpo-pedidos');
const vazioPedidos = document.getElementById('vazio-pedidos');
const corpoAtivos = document.getElementById('corpo-ativos');
const vazioAtivos = document.getElementById('vazio-ativos');
const corpoAtrasos = document.getElementById('corpo-atrasos');
const vazioAtrasos = document.getElementById('vazio-atrasos');
const formLivro = document.getElementById('form-livro');
const tituloFormLivro = document.getElementById('titulo-form-livro');
const descricaoFormLivro = document.getElementById('descricao-form-livro');
const btnSalvarLivro = document.getElementById('btn-salvar-livro');
const btnCancelarEdicao = document.getElementById('btn-cancelar-edicao');
const gradeAcervoAdmin = document.getElementById('grade-acervo-admin');
const campoBuscaAdmin = document.getElementById('campo-busca-admin');
const btnBuscarAdmin = document.getElementById('btn-buscar-admin');

let livrosAdmin = [];

init();

async function init() {
  const status = await exigirSessao('admin');
  if (!status) return;
  nomeAdmin.textContent = status.admin ? 'Bibliotecário' : '';

  document.getElementById('btn-sair').addEventListener('click', sair);
  Object.entries(abas).forEach(([chave, botao]) => {
    botao.addEventListener('click', () => alternarAba(chave));
  });
  formLivro.addEventListener('submit', salvarLivro);
  btnCancelarEdicao.addEventListener('click', prepararCadastroNovo);
  btnBuscarAdmin.addEventListener('click', carregarAcervoAdmin);
  campoBuscaAdmin.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') carregarAcervoAdmin(); });

  await carregarPedidos();
}

function alternarAba(qual) {
  Object.entries(abas).forEach(([chave, botao]) => botao.classList.toggle('ativo', chave === qual));
  Object.entries(secoes).forEach(([chave, secao]) => { secao.hidden = chave !== qual; });
  esconderMensagem(mensagem);
  if (qual === 'pedidos') carregarPedidos();
  if (qual === 'atrasos') carregarAtrasos();
  if (qual === 'acervo') carregarAcervoAdmin();
  if (qual === 'cadastro' && !document.getElementById('livro-id').value) prepararCadastroNovo();
}

async function carregarPedidos() {
  try {
    const [pendentesRes, ativosRes] = await Promise.all([
      chamarApi('emprestimos.php?status=pendente'),
      chamarApi('emprestimos.php?status=emprestado'),
    ]);
    renderizarPendentes(pendentesRes.emprestimos);
    renderizarAtivos(ativosRes.emprestimos);
  } catch (erro) {
    mostrarMensagem(mensagem, erro.message, 'erro');
  }
}

function renderizarPendentes(lista) {
  corpoPedidos.innerHTML = '';
  vazioPedidos.hidden = lista.length > 0;
  lista.forEach((p) => corpoPedidos.appendChild(linhaPedido(p, true)));
}

function renderizarAtivos(lista) {
  corpoAtivos.innerHTML = '';
  vazioAtivos.hidden = lista.length > 0;
  lista.forEach((p) => corpoAtivos.appendChild(linhaEmprestimo(p)));
}

async function carregarAtrasos() {
  corpoAtrasos.innerHTML = '';
  try {
    const dados = await chamarApi('emprestimos.php?atrasados=1');
    vazioAtrasos.hidden = dados.emprestimos.length > 0;
    dados.emprestimos.forEach((p) => corpoAtrasos.appendChild(linhaAtraso(p)));
  } catch (erro) {
    mostrarMensagem(mensagem, erro.message, 'erro');
  }
}

function linhaPedido(p) {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td>${escapeHtml(p.titulo)}<br><span class="texto-suave">${escapeHtml(p.numero_chamada)}</span></td>
    <td>${escapeHtml(p.aluno_nome)}<br><span class="texto-suave">Mat. ${escapeHtml(p.matricula)}</span></td>
    <td>${escapeHtml(p.turma || '—')}</td>
    <td>${formatarDataHora(p.data_pedido)}</td>
    <td class="acoes">
      <button class="botao pequeno" data-acao="aprovar" data-id="${p.id}">Aprovar</button>
      <button class="botao pequeno perigo" data-acao="recusar" data-id="${p.id}">Recusar</button>
    </td>
  `;
  tr.querySelectorAll('button').forEach((botao) => {
    botao.addEventListener('click', () => atualizarEmprestimo(botao.dataset.id, botao.dataset.acao));
  });
  return tr;
}

function linhaEmprestimo(p) {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td>${escapeHtml(p.titulo)}<br><span class="texto-suave">${escapeHtml(p.numero_chamada)}</span></td>
    <td>${escapeHtml(p.aluno_nome)}<br><span class="texto-suave">Mat. ${escapeHtml(p.matricula)}</span></td>
    <td>${formatarData(p.data_devolucao_prevista)}</td>
    <td class="acoes"><button class="botao pequeno" data-acao="devolver" data-id="${p.id}">Registrar devolução</button></td>
  `;
  tr.querySelector('button').addEventListener('click', () => atualizarEmprestimo(p.id, 'devolver'));
  return tr;
}

function linhaAtraso(p) {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td>${escapeHtml(p.titulo)}<br><span class="texto-suave">${escapeHtml(p.numero_chamada)}</span></td>
    <td>${escapeHtml(p.aluno_nome)}<br><span class="texto-suave">Mat. ${escapeHtml(p.matricula)}</span></td>
    <td>${escapeHtml(p.turma || '—')}</td>
    <td>${formatarData(p.data_devolucao_prevista)}</td>
    <td><span class="carimbo emprestado">${diasAtraso(p.data_devolucao_prevista)} dia(s)</span></td>
    <td class="acoes"><button class="botao pequeno" data-acao="devolver" data-id="${p.id}">Registrar devolução</button></td>
  `;
  tr.querySelector('button').addEventListener('click', () => atualizarEmprestimo(p.id, 'devolver'));
  return tr;
}

async function atualizarEmprestimo(id, acao) {
  esconderMensagem(mensagem);
  try {
    await chamarApi('emprestimos.php', {
      method: 'PUT',
      body: JSON.stringify({ id: Number(id), acao }),
    });
    const rotulos = { aprovar: 'Pedido aprovado.', recusar: 'Pedido recusado.', devolver: 'Devolução registrada.' };
    mostrarMensagem(mensagem, rotulos[acao] || 'Atualizado.', 'sucesso');
    await Promise.all([carregarPedidos(), carregarAtrasos()]);
  } catch (erro) {
    mostrarMensagem(mensagem, erro.message, 'erro');
  }
}

async function salvarLivro(ev) {
  ev.preventDefault();
  esconderMensagem(mensagem);
  const dados = Object.fromEntries(new FormData(formLivro));
  const editando = Boolean(dados.id);
  try {
    await chamarApi('livros.php', {
      method: editando ? 'PUT' : 'POST',
      body: JSON.stringify({ ...dados, id: Number(dados.id || 0) }),
    });
    mostrarMensagem(mensagem, editando ? 'Livro atualizado no acervo.' : `"${dados.titulo}" foi cadastrado no acervo.`, 'sucesso');
    prepararCadastroNovo();
    if (editando) {
      alternarAba('acervo');
    }
  } catch (erro) {
    mostrarMensagem(mensagem, erro.message, 'erro');
  }
}

async function carregarAcervoAdmin() {
  const busca = campoBuscaAdmin.value.trim();
  const parametros = busca ? `?busca=${encodeURIComponent(busca)}` : '';
  try {
    const dados = await chamarApi(`livros.php${parametros}`);
    livrosAdmin = dados.livros;
    gradeAcervoAdmin.innerHTML = '';
    dados.livros.forEach((livro) => {
      const artigo = document.createElement('article');
      artigo.className = 'ficha';
      artigo.innerHTML = `
        <span class="num-chamada">${escapeHtml(livro.numero_chamada)}</span>
        <h3>${escapeHtml(livro.titulo)}</h3>
        <p class="autor">${escapeHtml(livro.autor)}</p>
        <span class="categoria">${escapeHtml(livro.categoria)}</span>
        <div class="rodape-ficha">
          <span class="carimbo ${livro.copias_disponiveis > 0 ? 'disponivel' : 'emprestado'}">
            ${livro.copias_disponiveis}/${livro.copias_total} disponíveis
          </span>
          <div class="acoes">
            <button type="button" class="botao pequeno" data-acao="editar" data-id="${livro.id}">Editar</button>
            <button type="button" class="botao pequeno perigo" data-acao="remover" data-id="${livro.id}">Arquivar</button>
          </div>
        </div>
      `;
      artigo.querySelector('[data-acao="editar"]').addEventListener('click', () => editarLivro(livro.id));
      artigo.querySelector('[data-acao="remover"]').addEventListener('click', () => removerLivro(livro.id, livro.titulo));
      gradeAcervoAdmin.appendChild(artigo);
    });
  } catch (erro) {
    mostrarMensagem(mensagem, erro.message, 'erro');
  }
}

function editarLivro(id) {
  const livro = livrosAdmin.find((l) => Number(l.id) === Number(id));
  if (!livro) return;
  formLivro.elements.id.value = livro.id;
  formLivro.elements.titulo.value = livro.titulo;
  formLivro.elements.autor.value = livro.autor;
  formLivro.elements.categoria.value = livro.categoria;
  formLivro.elements.numero_chamada.value = livro.numero_chamada;
  formLivro.elements.isbn.value = livro.isbn || '';
  formLivro.elements.copias_total.value = livro.copias_total;
  tituloFormLivro.textContent = 'Editar livro';
  descricaoFormLivro.textContent = 'Atualize os dados do título selecionado';
  btnSalvarLivro.textContent = 'Salvar alterações';
  btnCancelarEdicao.hidden = false;
  alternarAba('cadastro');
}

function prepararCadastroNovo() {
  formLivro.reset();
  formLivro.elements.id.value = '';
  document.getElementById('livro-copias').value = 1;
  tituloFormLivro.textContent = 'Cadastrar livro';
  descricaoFormLivro.textContent = 'Adicione um novo título ao acervo';
  btnSalvarLivro.textContent = 'Carimbar novo livro';
  btnCancelarEdicao.hidden = true;
}

async function removerLivro(id, titulo) {
  if (!confirm(`Arquivar "${titulo}" do acervo? Ele não aparecerá mais nas buscas.`)) return;
  try {
    await chamarApi(`livros.php?id=${id}`, { method: 'DELETE' });
    mostrarMensagem(mensagem, 'Livro arquivado.', 'sucesso');
    await carregarAcervoAdmin();
  } catch (erro) {
    mostrarMensagem(mensagem, erro.message, 'erro');
  }
}

function formatarData(iso) {
  if (!iso) return '—';
  const [ano, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${ano}`;
}

function formatarDataHora(sql) {
  if (!sql) return '—';
  const [data, hora] = sql.split(' ');
  const [ano, mes, dia] = data.split('-');
  return `${dia}/${mes}/${ano} ${hora ? hora.slice(0, 5) : ''}`;
}

function diasAtraso(iso) {
  if (!iso) return 0;
  const hoje = new Date();
  const vencimento = new Date(`${iso}T00:00:00`);
  hoje.setHours(0, 0, 0, 0);
  return Math.max(0, Math.floor((hoje - vencimento) / 86400000));
}
