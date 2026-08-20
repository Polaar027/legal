// js/admin.js — lógica do painel do bibliotecário
const mensagem = document.getElementById('mensagem');
const nomeAdmin = document.getElementById('nome-admin');

const abas = {
  pedidos: document.getElementById('aba-pedidos'),
  cadastro: document.getElementById('aba-cadastro'),
  acervo: document.getElementById('aba-acervo'),
};
const secoes = {
  pedidos: document.getElementById('secao-pedidos'),
  cadastro: document.getElementById('secao-cadastro'),
  acervo: document.getElementById('secao-acervo-admin'),
};

const corpoPedidos = document.getElementById('corpo-pedidos');
const vazioPedidos = document.getElementById('vazio-pedidos');
const corpoAtivos = document.getElementById('corpo-ativos');
const vazioAtivos = document.getElementById('vazio-ativos');
const formLivro = document.getElementById('form-livro');
const gradeAcervoAdmin = document.getElementById('grade-acervo-admin');
const campoBuscaAdmin = document.getElementById('campo-busca-admin');
const btnBuscarAdmin = document.getElementById('btn-buscar-admin');

init();

async function init() {
  const status = await exigirSessao('admin');
  if (!status) return;
  nomeAdmin.textContent = status.admin ? 'Bibliotecário' : '';

  document.getElementById('btn-sair').addEventListener('click', sair);
  Object.entries(abas).forEach(([chave, botao]) => {
    botao.addEventListener('click', () => alternarAba(chave));
  });
  formLivro.addEventListener('submit', cadastrarLivro);
  btnBuscarAdmin.addEventListener('click', carregarAcervoAdmin);
  campoBuscaAdmin.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') carregarAcervoAdmin(); });

  await carregarPedidos();
}

function alternarAba(qual) {
  Object.entries(abas).forEach(([chave, botao]) => botao.classList.toggle('ativo', chave === qual));
  Object.entries(secoes).forEach(([chave, secao]) => { secao.hidden = chave !== qual; });
  esconderMensagem(mensagem);
  if (qual === 'pedidos') carregarPedidos();
  if (qual === 'acervo') carregarAcervoAdmin();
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
  lista.forEach((p) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${escapeHtml(p.titulo)}<br><span style="color:var(--ink-soft);font-size:0.8rem;">${escapeHtml(p.numero_chamada)}</span></td>
      <td>${escapeHtml(p.aluno_nome)}<br><span style="color:var(--ink-soft);font-size:0.8rem;">Mat. ${escapeHtml(p.matricula)}</span></td>
      <td>${escapeHtml(p.turma || '—')}</td>
      <td>${formatarDataHora(p.data_pedido)}</td>
      <td class="acoes">
        <button class="botao pequeno" data-acao="aprovar" data-id="${p.id}">Aprovar</button>
        <button class="botao pequeno perigo" data-acao="recusar" data-id="${p.id}">Recusar</button>
      </td>
    `;
    corpoPedidos.appendChild(tr);
  });
  corpoPedidos.querySelectorAll('button').forEach((botao) => {
    botao.addEventListener('click', () => atualizarEmprestimo(botao.dataset.id, botao.dataset.acao));
  });
}

function renderizarAtivos(lista) {
  corpoAtivos.innerHTML = '';
  vazioAtivos.hidden = lista.length > 0;
  lista.forEach((p) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${escapeHtml(p.titulo)}<br><span style="color:var(--ink-soft);font-size:0.8rem;">${escapeHtml(p.numero_chamada)}</span></td>
      <td>${escapeHtml(p.aluno_nome)}<br><span style="color:var(--ink-soft);font-size:0.8rem;">Mat. ${escapeHtml(p.matricula)}</span></td>
      <td>${formatarData(p.data_devolucao_prevista)}</td>
      <td class="acoes"><button class="botao pequeno" data-acao="devolver" data-id="${p.id}">Registrar devolução</button></td>
    `;
    corpoAtivos.appendChild(tr);
  });
  corpoAtivos.querySelectorAll('button').forEach((botao) => {
    botao.addEventListener('click', () => atualizarEmprestimo(botao.dataset.id, botao.dataset.acao));
  });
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
    await carregarPedidos();
  } catch (erro) {
    mostrarMensagem(mensagem, erro.message, 'erro');
  }
}

async function cadastrarLivro(ev) {
  ev.preventDefault();
  esconderMensagem(mensagem);
  const dados = Object.fromEntries(new FormData(formLivro));
  try {
    await chamarApi('livros.php', { method: 'POST', body: JSON.stringify(dados) });
    mostrarMensagem(mensagem, `"${dados.titulo}" foi cadastrado no acervo.`, 'sucesso');
    formLivro.reset();
    document.getElementById('livro-copias').value = 1;
  } catch (erro) {
    mostrarMensagem(mensagem, erro.message, 'erro');
  }
}

async function carregarAcervoAdmin() {
  const busca = campoBuscaAdmin.value.trim();
  const parametros = busca ? `?busca=${encodeURIComponent(busca)}` : '';
  try {
    const dados = await chamarApi(`livros.php${parametros}`);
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
          <button type="button" class="botao pequeno perigo" data-id="${livro.id}">Remover</button>
        </div>
      `;
      artigo.querySelector('button').addEventListener('click', () => removerLivro(livro.id, livro.titulo));
      gradeAcervoAdmin.appendChild(artigo);
    });
  } catch (erro) {
    mostrarMensagem(mensagem, erro.message, 'erro');
  }
}

async function removerLivro(id, titulo) {
  if (!confirm(`Remover "${titulo}" do acervo? Essa ação não pode ser desfeita.`)) return;
  try {
    await chamarApi(`livros.php?id=${id}`, { method: 'DELETE' });
    mostrarMensagem(mensagem, 'Livro removido.', 'sucesso');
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
