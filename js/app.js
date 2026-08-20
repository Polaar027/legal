// js/app.js — funções compartilhadas por todas as páginas
const API = 'api';

/** Faz uma chamada à API PHP e devolve o JSON, incluindo o cookie de sessão */
async function chamarApi(caminho, opcoes = {}) {
  const resposta = await fetch(`${API}/${caminho}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...opcoes,
  });
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) {
    throw new Error(dados.erro || `Erro ${resposta.status}`);
  }
  return dados;
}

/** Verifica quem está logado (aluno ou admin) e redireciona se necessário */
async function exigirSessao(tipo) {
  try {
    const status = await chamarApi('auth.php?acao=status');
    if (tipo === 'admin' && !status.admin) {
      window.location.href = 'index.html';
      return null;
    }
    if (tipo === 'aluno' && !status.aluno) {
      window.location.href = 'index.html';
      return null;
    }
    return status;
  } catch {
    window.location.href = 'index.html';
    return null;
  }
}

async function sair() {
  try { await chamarApi('auth.php?acao=logout', { method: 'POST' }); } catch {}
  window.location.href = 'index.html';
}

function mostrarMensagem(elemento, texto, tipo = 'info') {
  elemento.textContent = texto;
  elemento.className = `mensagem ${tipo}`;
  elemento.hidden = false;
}

function esconderMensagem(elemento) {
  elemento.hidden = true;
}

function escapeHtml(texto) {
  const div = document.createElement('div');
  div.textContent = texto ?? '';
  return div.innerHTML;
}

// Registra o service worker (funcionalidade offline do PWA)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((erro) => {
      console.warn('Falha ao registrar o service worker:', erro);
    });
  });
}
