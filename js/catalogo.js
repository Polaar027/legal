// js/catalogo.js — lógica da página do aluno: buscar acervo e pedir livros
const mensagem = document.getElementById('mensagem');
const grade = document.getElementById('grade-livros');
const vazioAcervo = document.getElementById('vazio-acervo');
const bannerOffline = document.getElementById('banner-offline');
const campoBusca = document.getElementById('campo-busca');
const campoCategoria = document.getElementById('campo-categoria');
const btnBuscar = document.getElementById('btn-buscar');
const nomeAluno = document.getElementById('nome-aluno');

const abaAcervo = document.getElementById('aba-acervo');
const abaPedidos = document.getElementById('aba-meus-pedidos');
const secaoAcervo = document.getElementById('secao-acervo');
const secaoPedidos = document.getElementById('secao-meus-pedidos');
const listaPedidos = document.getElementById('lista-meus-pedidos');
const vazioPedidos = document.getElementById('vazio-pedidos');

let todosLivros = [];

const ROTULO_STATUS = {
  pendente: 'Pedido enviado',
  emprestado: 'Com você',
  devolvido: 'Devolvido',
  recusado: 'Não aprovado',
};

init();

async function init() {
  const status = await exigirSessao('aluno');
  if (!status) return;
  nomeAluno.textContent = status.aluno.nome;

  document.getElementById('btn-sair').addEventListener('click', sair);
  abaAcervo.addEventListener('click', () => alternarAba('acervo'));
  abaPedidos.addEventListener('click', () => alternarAba('pedidos'));
  btnBuscar.addEventListener('click', carregarAcervo);
  campoBusca.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') carregarAcervo(); });
  campoCategoria.addEventListener('change', carregarAcervo);

  await carregarAcervo();
}

function alternarAba(qual) {
  const ehAcervo = qual === 'acervo';
  abaAcervo.classList.toggle('ativo', ehAcervo);
  abaPedidos.classList.toggle('ativo', !ehAcervo);
  secaoAcervo.hidden = !ehAcervo;
  secaoPedidos.hidden = ehAcervo;
  if (!ehAcervo) carregarMeusPedidos();
}

async function carregarAcervo() {
  esconderMensagem(mensagem);
  bannerOffline.hidden = true;
  const busca = campoBusca.value.trim();
  const categoria = campoCategoria.value;
  const parametros = new URLSearchParams();
  if (busca) parametros.set('busca', busca);
  if (categoria) parametros.set('categoria', categoria);

  try {
    const dados = await chamarApi(`livros.php?${parametros.toString()}`);
    todosLivros = dados.livros;
    if (!busca && !categoria) await BancoLocal.salvarLivros(todosLivros); // atualiza cache offline
    preencherCategorias(todosLivros);
    renderizarLivros(todosLivros);
  } catch (erro) {
    // Sem conexão? tenta mostrar o que ficou salvo localmente
    try {
      todosLivros = await BancoLocal.obterLivros();
      if (todosLivros.length) {
        bannerOffline.hidden = false;
        preencherCategorias(todosLivros);
        renderizarLivros(filtrarLocal(todosLivros, busca, categoria));
      } else {
        mostrarMensagem(mensagem, 'Não foi possível carregar o acervo. Verifique sua conexão.', 'erro');
      }
    } catch {
      mostrarMensagem(mensagem, 'Não foi possível carregar o acervo. Verifique sua conexão.', 'erro');
    }
  }
}

function filtrarLocal(livros, busca, categoria) {
  return livros.filter((l) => {
    const combinaBusca = !busca || [l.titulo, l.autor, l.numero_chamada]
      .some((campo) => campo.toLowerCase().includes(busca.toLowerCase()));
    const combinaCategoria = !categoria || l.categoria === categoria;
    return combinaBusca && combinaCategoria;
  });
}

function preencherCategorias(livros) {
  const atual = campoCategoria.value;
  const categorias = [...new Set(livros.map((l) => l.categoria))].sort();
  campoCategoria.innerHTML = '<option value="">Todas as categorias</option>' +
    categorias.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  campoCategoria.value = atual;
}

function renderizarLivros(livros) {
  grade.innerHTML = '';
  vazioAcervo.hidden = livros.length > 0;

  livros.forEach((livro) => {
    const disponivel = Number(livro.copias_disponiveis) > 0;
    const artigo = document.createElement('article');
    artigo.className = 'ficha';
    artigo.innerHTML = `
      <span class="num-chamada">${escapeHtml(livro.numero_chamada)}</span>
      <h3>${escapeHtml(livro.titulo)}</h3>
      <p class="autor">${escapeHtml(livro.autor)}</p>
      <span class="categoria">${escapeHtml(livro.categoria)}</span>
      <div class="rodape-ficha">
        <span class="carimbo ${disponivel ? 'disponivel' : 'emprestado'}">
          ${disponivel ? `Disponível (${livro.copias_disponiveis})` : 'Emprestado'}
        </span>
        <button type="button" class="botao pequeno" data-id="${livro.id}" ${disponivel ? '' : 'disabled'}>
          Pedir emprestado
        </button>
      </div>
    `;
    const botao = artigo.querySelector('button');
    botao.addEventListener('click', () => pedirEmprestimo(livro.id, botao));
    grade.appendChild(artigo);
  });
}

async function pedirEmprestimo(livroId, botao) {
  botao.disabled = true;
  esconderMensagem(mensagem);
  try {
    await chamarApi('emprestimos.php', {
      method: 'POST',
      body: JSON.stringify({ livro_id: livroId }),
    });
    mostrarMensagem(mensagem, 'Pedido enviado! Aguarde a aprovação do bibliotecário.', 'sucesso');
    await carregarAcervo();
  } catch (erro) {
    mostrarMensagem(mensagem, erro.message, 'erro');
    botao.disabled = false;
  }
}

async function carregarMeusPedidos() {
  listaPedidos.innerHTML = '';
  try {
    const dados = await chamarApi('emprestimos.php?meus=1');
    vazioPedidos.hidden = dados.emprestimos.length > 0;
    dados.emprestimos.forEach((p) => {
      const linha = document.createElement('article');
      linha.className = 'ficha';
      linha.innerHTML = `
        <span class="num-chamada">${escapeHtml(p.numero_chamada)}</span>
        <h3>${escapeHtml(p.titulo)}</h3>
        <p class="autor">${escapeHtml(p.autor)}</p>
        <div class="rodape-ficha">
          <span class="carimbo ${p.status === 'emprestado' ? 'emprestado' : p.status === 'pendente' ? 'pendente' : 'disponivel'}">
            ${ROTULO_STATUS[p.status] || p.status}
          </span>
          ${p.data_devolucao_prevista ? `<span style="font-size:0.8rem;color:var(--ink-soft);">Devolver até ${formatarData(p.data_devolucao_prevista)}</span>` : ''}
        </div>
      `;
      listaPedidos.appendChild(linha);
    });
  } catch (erro) {
    mostrarMensagem(mensagem, erro.message, 'erro');
  }
}

function formatarData(iso) {
  const [ano, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${ano}`;
}
